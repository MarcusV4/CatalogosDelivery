// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContextoAutenticacao } from '../../context/autenticacaoContexto';
import { SacolaProvider } from '../../context/SacolaProvider';
import { definirSessaoAtual, limparSessaoAtual, type SessaoOAuth } from '../../services/oauth';
import type { Restaurante } from '../../services/restaurantes';
import { CHAVE_SACOLA, lerSacola, type Sacola } from '../../utils/sacola';
import { PaginaSacola } from './index';

const RESTAURANTES = 'http://localhost:8004';
const CARRINHO = 'https://carrinho.test';
const PEDIDOS = 'https://pedidos.test';

const CANTINA = {
  restauranteId: 1,
  restauranteNome: 'Cantina da Praça',
  taxaEntrega: 599,
  pedidoMinimo: 2000,
  abertoAgora: true,
} as Restaurante;

const SACOLA: Sacola = {
  restaurante: {
    id: 1,
    nome: 'Cantina da Praça',
    taxaEntregaCentavos: 599,
    pedidoMinimoCentavos: 2000,
  },
  itens: [
    { idProduto: 101, nome: 'Pizza', precoCentavos: 2590, quantidade: 2 },
    { idProduto: 102, nome: 'Suco', precoCentavos: 800, quantidade: 1 },
  ],
  cupom: null,
};

const CUPONS: Record<string, number> = { PRIMEIRA: 15 };

function json(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function erro(status: number, mensagem: string): Response {
  return json({ erro: true, mensagem }, status);
}

/** Checkout falso com um carrinho em memória, nas mesmas rotas da simulação. */
function criarCheckoutFalso() {
  type Item = {
    idItem: number;
    idProduto: number;
    nomeProduto: string;
    precoUnitarioCentavos: number;
    quantidade: number;
  };
  let carrinho: { idRestaurante: number; itens: Item[]; cupom: string | null } | null = null;
  const precos: Record<number, number> = { 101: 2590, 102: 800 };
  const estado = {
    recusarTrocaDeRestaurante: false,
    falharCheckoutCom: null as Response | null,
    chamadas: [] as string[],
  };

  const resposta = () => {
    if (!carrinho) return erro(404, 'Carrinho não encontrado.');
    const subtotal = carrinho.itens.reduce((s, i) => s + i.precoUnitarioCentavos * i.quantidade, 0);
    const desconto = carrinho.cupom
      ? Math.round((subtotal * (CUPONS[carrinho.cupom] ?? 0)) / 100)
      : 0;
    return json({
      idCarrinho: 'c1',
      idUsuario: 'u1',
      idRestaurante: carrinho.idRestaurante,
      dataCriacao: '2026-12-07T20:00:00Z',
      dataAtualizacao: '2026-12-07T20:00:00Z',
      codigoCupom: carrinho.cupom,
      descontoCentavos: desconto,
      itens: carrinho.itens,
      subtotal,
      total: subtotal - desconto,
    });
  };

  const atender = (metodo: string, caminho: string, corpo: Record<string, unknown> | undefined) => {
    estado.chamadas.push(`${metodo} ${caminho}`);
    if (metodo === 'GET' && caminho === '/carrinhos') return resposta();
    if (metodo === 'DELETE' && caminho === '/carrinhos/itens') {
      if (carrinho) carrinho.itens = [];
      return resposta();
    }
    if (metodo === 'POST' && caminho.startsWith('/carrinhos?idRestaurante=')) {
      const idRestaurante = Number(caminho.split('=')[1]);
      if (carrinho && estado.recusarTrocaDeRestaurante) {
        return erro(409, 'Usuário já possui um carrinho!');
      }
      if (carrinho?.idRestaurante === idRestaurante || carrinho?.itens.length) {
        return erro(409, 'Já existe um carrinho.');
      }
      carrinho = { idRestaurante, itens: [], cupom: null };
      return resposta();
    }
    if (metodo === 'POST' && caminho === '/carrinhos/itens' && carrinho && corpo) {
      const idProduto = Number(corpo.idProduto);
      carrinho.itens.push({
        idItem: carrinho.itens.length + 1,
        idProduto,
        nomeProduto: idProduto === 101 ? 'Pizza' : 'Suco',
        precoUnitarioCentavos: precos[idProduto] ?? 0,
        quantidade: Number(corpo.quantidade),
      });
      return resposta();
    }
    if (metodo === 'DELETE' && caminho === '/carrinhos/cupom' && carrinho) {
      carrinho.cupom = null;
      return resposta();
    }
    if (metodo === 'PUT' && caminho === '/carrinhos/cupom' && carrinho && corpo) {
      if (!(String(corpo.codigo) in CUPONS)) return erro(400, 'Cupom inválido ou expirado.');
      carrinho.cupom = String(corpo.codigo);
      return resposta();
    }
    if (metodo === 'POST' && caminho === '/pedidos/checkout') {
      if (estado.falharCheckoutCom) return estado.falharCheckoutCom;
      carrinho = null;
      return json(
        {
          pedidoId: '6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01',
          status: 'pendente_pagamento',
          valorTotalCentavos: 6579,
        },
        201,
      );
    }
    return erro(500, 'rota inesperada');
  };

  return { atender, estado };
}

function sessao(tipo: string): SessaoOAuth {
  return {
    accessToken: `token-${tipo}`,
    refreshToken: 'refresh',
    tipo,
    usuarioId: 'u1',
    expiraEm: Date.now() + 60_000,
  };
}

function Login() {
  const estado = useLocation().state as { returnTo?: string } | null;
  return <h1>Login para {estado?.returnTo}</h1>;
}

function Pedido() {
  return <h1>Pedido {useParams().id}</h1>;
}

describe('PaginaSacola', () => {
  const fetchFalso = vi.fn<typeof fetch>();
  let checkout: ReturnType<typeof criarCheckoutFalso>;
  let restaurante: Restaurante;

  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubEnv('VITE_API_RESTAURANTES_URL', RESTAURANTES);
    vi.stubEnv('VITE_API_CARRINHO_URL', CARRINHO);
    vi.stubEnv('VITE_API_PEDIDOS_URL', PEDIDOS);
    vi.stubGlobal('fetch', fetchFalso);
    checkout = criarCheckoutFalso();
    restaurante = CANTINA;
    fetchFalso.mockImplementation(async (url, opcoes) => {
      const endereco = String(url);
      if (endereco === `${RESTAURANTES}/api/restaurantes/1`) return json(restaurante);
      const origem = new URL(endereco).pathname.startsWith('/carrinhos') ? CARRINHO : PEDIDOS;
      if (endereco.startsWith(`${origem}/`)) {
        const corpo = opcoes?.body ? JSON.parse(String(opcoes.body)) : undefined;
        return checkout.atender(opcoes?.method ?? 'GET', endereco.slice(origem.length), corpo);
      }
      throw new TypeError('Failed to fetch');
    });
  });

  afterEach(() => {
    cleanup();
    limparSessaoAtual();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchFalso.mockReset();
  });

  function abrir({
    sacola = SACOLA as Sacola | null,
    tipo,
  }: { sacola?: Sacola | null; tipo?: string } = {}) {
    if (sacola) window.sessionStorage.setItem(CHAVE_SACOLA, JSON.stringify(sacola));
    const sessaoAtual = tipo ? sessao(tipo) : null;
    if (sessaoAtual) definirSessaoAtual(sessaoAtual);
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <ContextoAutenticacao.Provider
        value={{
          sessao: sessaoAtual,
          erro: null,
          entrar: vi.fn(),
          concluirCallback: vi.fn(),
          sair: vi.fn(),
          limparErro: vi.fn(),
        }}
      >
        <QueryClientProvider client={cliente}>
          <SacolaProvider>
            <MemoryRouter initialEntries={['/sacola']}>
              <Routes>
                <Route path="/sacola" element={<PaginaSacola />} />
                <Route path="/login" element={<Login />} />
                <Route path="/pedido/:id" element={<Pedido />} />
                <Route path="/" element={<h1>Início</h1>} />
              </Routes>
            </MemoryRouter>
          </SacolaProvider>
        </QueryClientProvider>
      </ContextoAutenticacao.Provider>,
    );
    return userEvent.setup();
  }

  function valorDe(rotulo: string): string {
    const termo = screen.getByText(rotulo, { selector: 'dt' });
    // O Intl separa "R$" do valor com espaço não separável.
    return (termo.nextElementSibling?.textContent ?? '').replace(/\u00a0/g, ' ');
  }

  it('mostra a sacola vazia com o caminho para os restaurantes', () => {
    abrir({ sacola: null });

    expect(screen.getByRole('heading', { name: 'Sua sacola está vazia' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver restaurantes' }).getAttribute('href')).toBe('/');
  });

  it('mostra os itens, o subtotal, a taxa e o total sem login', async () => {
    abrir();

    expect(screen.getByRole('link', { name: 'Cantina da Praça' }).getAttribute('href')).toBe(
      '/restaurante/1',
    );
    expect(valorDe('Subtotal')).toBe('R$ 59,80');
    expect(valorDe('Taxa de entrega')).toBe('R$ 5,99');
    expect(valorDe('Total')).toBe('R$ 65,79');
    expect(screen.queryByLabelText('Código do cupom')).toBeNull();
    await waitFor(() => expect(fetchFalso).toHaveBeenCalled());
    expect(checkout.estado.chamadas).toEqual([]);
  });

  it('usa a taxa atual do restaurante e mostra quando ele está fechado', async () => {
    restaurante = { ...CANTINA, taxaEntrega: 650, abertoAgora: false };
    abrir();

    expect(await screen.findByText(/O restaurante está fechado agora/)).toBeTruthy();
    expect(valorDe('Taxa de entrega')).toBe('R$ 6,50');
  });

  it('avisa quanto falta para o pedido mínimo', async () => {
    const usuario = abrir();

    await usuario.click(screen.getByRole('button', { name: 'Remover Pizza' }));

    expect(
      screen.getByText(
        'O pedido mínimo deste restaurante é de R$ 20,00. Faltam R$ 12,00 em itens.',
      ),
    ).toBeTruthy();
  });

  it('altera a quantidade e esvazia a sacola com confirmação', async () => {
    const usuario = abrir();

    await usuario.click(screen.getByRole('button', { name: 'Aumentar Suco' }));
    expect(valorDe('Subtotal')).toBe('R$ 67,80');
    expect(lerSacola(window.sessionStorage)?.itens[1]?.quantidade).toBe(2);

    const confirmar = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    await usuario.click(screen.getByRole('button', { name: 'Esvaziar sacola' }));
    expect(screen.getByRole('heading', { name: 'Sacola' })).toBeTruthy();

    await usuario.click(screen.getByRole('button', { name: 'Esvaziar sacola' }));
    expect(confirmar).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { name: 'Sua sacola está vazia' })).toBeTruthy();
  });

  it('sem login, leva ao login e volta para a sacola', async () => {
    const usuario = abrir();

    await usuario.click(screen.getByRole('button', { name: 'Entrar para finalizar' }));

    expect(screen.getByRole('heading', { name: 'Login para /sacola' })).toBeTruthy();
  });

  it('com cupom guardado e sem login, explica que o desconto vem depois', () => {
    abrir({ sacola: { ...SACOLA, cupom: 'PRIMEIRA' } });

    expect(valorDe('Desconto (PRIMEIRA)')).toBe('Calculado ao entrar');
    expect(valorDe('Total')).toBe('R$ 65,79');
  });

  it('conta de loja não finaliza', () => {
    abrir({ tipo: 'LOJA' });

    expect(screen.getByText(/Só contas de cliente fazem pedidos/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Finalizar pedido' })).toBeNull();
  });

  it('aplica o cupom pelo Checkout e mostra o desconto calculado por ele', async () => {
    const usuario = abrir({ tipo: 'CLIENTE' });

    await usuario.type(screen.getByLabelText('Código do cupom'), ' primeira ');
    await usuario.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(await screen.findByText(/Cupom/, { selector: 'p' })).toBeTruthy();
    expect(screen.getByText('PRIMEIRA', { selector: 'strong' })).toBeTruthy();
    expect(valorDe('Desconto (PRIMEIRA)')).toBe('− R$ 8,97');
    expect(valorDe('Total')).toBe('R$ 56,82');
    expect(lerSacola(window.sessionStorage)?.cupom).toBe('PRIMEIRA');
    expect(checkout.estado.chamadas.at(-1)).toBe('PUT /carrinhos/cupom');
  });

  it('recalcula o desconto quando a sacola muda e permite remover o cupom', async () => {
    const usuario = abrir({ sacola: { ...SACOLA, cupom: 'PRIMEIRA' }, tipo: 'CLIENTE' });

    await waitFor(() => expect(valorDe('Desconto (PRIMEIRA)')).toBe('− R$ 8,97'));
    await usuario.click(screen.getByRole('button', { name: 'Remover Suco' }));
    await waitFor(() => expect(valorDe('Desconto (PRIMEIRA)')).toBe('− R$ 7,77'));

    await usuario.click(screen.getByRole('button', { name: 'Remover cupom' }));
    expect(screen.queryByText('Desconto (PRIMEIRA)')).toBeNull();
    expect(valorDe('Total')).toBe('R$ 57,79');
  });

  it('mostra o erro do cupom inválido sem guardá-lo', async () => {
    const usuario = abrir({ tipo: 'CLIENTE' });

    await usuario.type(screen.getByLabelText('Código do cupom'), 'NADA');
    await usuario.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Cupom inválido ou expirado.');
    expect(lerSacola(window.sessionStorage)?.cupom).toBeNull();

    await usuario.type(screen.getByLabelText('Código do cupom'), 'X');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('mostra o erro ao recalcular o desconto e tenta de novo', async () => {
    let falhar = true;
    const atender = checkout.atender;
    checkout.atender = (metodo, caminho, corpo) =>
      falhar && metodo === 'PUT'
        ? erro(400, 'Cupom inválido ou expirado.')
        : atender(metodo, caminho, corpo);
    const usuario = abrir({ sacola: { ...SACOLA, cupom: 'PRIMEIRA' }, tipo: 'CLIENTE' });

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Não foi possível calcular o desconto: Cupom inválido ou expirado.',
    );
    expect(valorDe('Desconto (PRIMEIRA)')).toBe('—');

    falhar = false;
    await usuario.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(valorDe('Desconto (PRIMEIRA)')).toBe('− R$ 8,97'));
  });

  it('finaliza com Pix, esvazia a sacola e abre o pedido', async () => {
    const usuario = abrir({ tipo: 'CLIENTE' });

    await usuario.click(screen.getByRole('button', { name: 'Finalizar pedido' }));

    expect(
      await screen.findByRole('heading', {
        name: 'Pedido 6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01',
      }),
    ).toBeTruthy();
    expect(window.sessionStorage.getItem(CHAVE_SACOLA)).toBeNull();
    const finalizacao = fetchFalso.mock.calls.find(([url]) =>
      String(url).endsWith('/pedidos/checkout'),
    );
    expect(JSON.parse(String(finalizacao?.[1]?.body))).toEqual({ metodo: 'pix' });
  });

  it('orienta o cliente quando o Checkout recusa a troca de restaurante', async () => {
    checkout.atender('POST', '/carrinhos?idRestaurante=2', undefined);
    checkout.estado.recusarTrocaDeRestaurante = true;
    const usuario = abrir({ tipo: 'CLIENTE' });

    await usuario.click(screen.getByRole('button', { name: 'Finalizar pedido' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Seu carrinho no Checkout é de outro restaurante. Finalize ou esvazie o pedido anterior, ou entre com outra conta.',
    );
    expect(lerSacola(window.sessionStorage)).toEqual(SACOLA);
    expect(checkout.estado.chamadas).not.toContain('POST /pedidos/checkout');
  });

  it.each([
    [erro(409, 'O restaurante está fechado agora.'), 'O restaurante está fechado agora.'],
    [
      erro(409, 'O pedido mínimo deste restaurante é de R$ 20,00.'),
      'O pedido mínimo deste restaurante é de R$ 20,00.',
    ],
    [
      erro(503, 'Cardápio fora do ar.'),
      'O fechamento do pedido está indisponível no momento. Tente novamente em instantes.',
    ],
  ])('mostra o erro do Checkout ao finalizar (%#)', async (respostaDoCheckout, mensagem) => {
    checkout.estado.falharCheckoutCom = respostaDoCheckout;
    const usuario = abrir({ tipo: 'CLIENTE' });

    await usuario.click(screen.getByRole('button', { name: 'Finalizar pedido' }));

    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toBe(mensagem);
    expect(lerSacola(window.sessionStorage)).not.toBeNull();
    expect(
      within(alerta.parentElement as HTMLElement).getByRole('button', { name: 'Finalizar pedido' }),
    ).toBeTruthy();
  });
});
