// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContextoAutenticacao } from '../../context/autenticacaoContexto';
import type { PedidoCheckout } from '../../services/checkout';
import { definirSessaoAtual, limparSessaoAtual, type SessaoOAuth } from '../../services/oauth';
import { PaginaPedido } from './index';

const RESTAURANTES = 'http://localhost:8004';
const CHECKOUT = 'http://localhost:8007';
const ID = '6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01';

const PEDIDO: PedidoCheckout = {
  id: ID,
  cliente_id: 'u1',
  restaurante_id: '1',
  valor_total_centavos: 5682,
  status: 'pendente_pagamento',
  itens: [
    { idItem: 1, idProduto: 101, nomeProduto: 'Pizza', precoUnitarioCentavos: 2590, quantidade: 2 },
  ],
  subtotal_centavos: 5180,
  desconto_centavos: 777,
  taxa_entrega_centavos: 500,
  codigo_cupom: 'PRIMEIRA',
  metodo: 'pix',
  criado_em: '2026-12-07T20:10:25.123Z',
};

const SESSAO: SessaoOAuth = {
  accessToken: 'token-cliente',
  refreshToken: 'refresh',
  tipo: 'CLIENTE',
  usuarioId: 'u1',
  expiraEm: Date.now() + 60_000,
};

function json(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function Login() {
  const estado = useLocation().state as { returnTo?: string } | null;
  return <h1>Login para {estado?.returnTo}</h1>;
}

describe('PaginaPedido', () => {
  const fetchFalso = vi.fn<typeof fetch>();
  let respostaDoPedido: () => Response;

  beforeEach(() => {
    vi.stubEnv('VITE_API_RESTAURANTES_URL', RESTAURANTES);
    vi.stubEnv('VITE_API_CHECKOUT_URL', CHECKOUT);
    vi.stubGlobal('fetch', fetchFalso);
    respostaDoPedido = () => json(PEDIDO);
    fetchFalso.mockImplementation(async (url) => {
      const endereco = String(url);
      if (endereco === `${CHECKOUT}/pedidos/${ID}`) return respostaDoPedido();
      if (endereco === `${RESTAURANTES}/api/restaurantes/1`) {
        return json({ restauranteId: 1, restauranteNome: 'Cantina da Praça' });
      }
      throw new TypeError('Failed to fetch');
    });
  });

  afterEach(() => {
    cleanup();
    limparSessaoAtual();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchFalso.mockReset();
  });

  function abrir(caminho = `/pedido/${ID}`, sessao: SessaoOAuth | null = SESSAO) {
    if (sessao) definirSessaoAtual(sessao);
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <ContextoAutenticacao.Provider
        value={{
          sessao,
          erro: null,
          entrar: vi.fn(),
          concluirCallback: vi.fn(),
          sair: vi.fn(),
          limparErro: vi.fn(),
        }}
      >
        <QueryClientProvider client={cliente}>
          <MemoryRouter initialEntries={[caminho]}>
            <Routes>
              <Route path="/pedido/:id" element={<PaginaPedido />} />
              <Route path="/login" element={<Login />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ContextoAutenticacao.Provider>,
    );
    return userEvent.setup();
  }

  function valorDe(rotulo: string): string {
    const termo = screen.getByText(rotulo, { selector: 'dt' });
    return (termo.nextElementSibling?.textContent ?? '').replace(/\u00a0/g, ' ');
  }

  it('mostra o status, os itens e o total do pedido', async () => {
    abrir();

    expect(await screen.findByRole('heading', { name: 'Pedido recebido' })).toBeTruthy();
    expect(screen.getByText('Aguardando pagamento')).toBeTruthy();
    expect(screen.getByText('Pedido 6f1c2a9e · 07/12/2026 17:10')).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Cantina da Praça' })).toBeTruthy();
    expect(screen.getByText('2× Pizza')).toBeTruthy();
    expect(valorDe('Subtotal')).toBe('R$ 51,80');
    expect(valorDe('Desconto (PRIMEIRA)')).toBe('− R$ 7,77');
    expect(valorDe('Taxa de entrega')).toBe('R$ 5,00');
    expect(valorDe('Total')).toBe('R$ 56,82');
    expect(valorDe('Pagamento')).toBe('Pix');
    const chamada = fetchFalso.mock.calls.find(([url]) => String(url).startsWith(CHECKOUT));
    expect((chamada?.[1]?.headers as Record<string, string>).Authorization).toBe(
      'Bearer token-cliente',
    );
  });

  it('mostra só os campos do contrato do Checkout real', async () => {
    respostaDoPedido = () =>
      json({
        id: ID,
        cliente_id: 'u1',
        restaurante_id: 'x',
        valor_total_centavos: 1000,
        status: 'pago',
      });
    abrir();

    expect(await screen.findByText('Pago')).toBeTruthy();
    expect(valorDe('Total')).toBe('R$ 10,00');
    expect(screen.queryByText('Subtotal')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Itens' })).toBeNull();
  });

  it('pede login e volta para o pedido', async () => {
    const usuario = abrir(`/pedido/${ID}`, null);

    await usuario.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByRole('heading', { name: `Login para /pedido/${ID}` })).toBeTruthy();
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('id inválido vira "não encontrado" sem chamar o Checkout', () => {
    abrir('/pedido/123');

    expect(screen.getByRole('heading', { name: 'Pedido não encontrado' })).toBeTruthy();
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('404 do Checkout vira "não encontrado"', async () => {
    respostaDoPedido = () => json({ erro: true, mensagem: 'Pedido não encontrado.' }, 404);
    abrir();

    expect(await screen.findByRole('heading', { name: 'Pedido não encontrado' })).toBeTruthy();
  });

  it('403 mostra a explicação do Checkout, sem "Tentar de novo"', async () => {
    respostaDoPedido = () =>
      json({ erro: true, mensagem: 'Você não tem permissão para consultar este pedido.' }, 403);
    abrir();

    expect(
      await screen.findByText('Você não tem permissão para consultar este pedido.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it('Checkout fora do ar mostra a indisponibilidade e tenta de novo', async () => {
    respostaDoPedido = () => {
      throw new TypeError('Failed to fetch');
    };
    const usuario = abrir();

    expect(
      await screen.findByText(
        'O pedido está indisponível no momento. Tente novamente em instantes.',
      ),
    ).toBeTruthy();

    respostaDoPedido = () => json(PEDIDO);
    await usuario.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('heading', { name: 'Pedido recebido' })).toBeTruthy();
  });
});
