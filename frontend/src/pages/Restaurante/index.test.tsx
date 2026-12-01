// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Restaurante } from '../../services/restaurantes';
import { PaginaRestaurante } from './index';

const RESTAURANTES = 'http://localhost:8004';
const CARDAPIO = 'http://localhost:8005';

const CANTINA: Restaurante = {
  restauranteId: 1,
  restauranteNome: 'Cantina da Praça',
  restauranteDesc: 'Massas',
  logradouro: 'Rua A',
  numero: '10',
  complemento: null,
  bairro: 'Centro',
  cidade: 'Recife',
  estado: 'PE',
  cep: '50000-000',
  restauranteTelefone: '81999990000',
  urlImagem: null,
  ownerUserId: '6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01',
  statusRestaurante: 'ABERTO',
  categoriaRestaurante: 'PIZZARIA',
  taxaEntrega: 500,
  pedidoMinimo: null,
  tempoEstimadoMin: 30,
  tempoEstimadoMax: 50,
  abertoAgora: true,
};

function resposta(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('PaginaRestaurante: serviços fora do ar', () => {
  const fetchFalso = vi.fn<typeof fetch>();
  let respostas: Record<string, () => Response>;

  beforeEach(() => {
    vi.stubEnv('VITE_API_RESTAURANTES_URL', RESTAURANTES);
    vi.stubEnv('VITE_API_CARDAPIO_URL', CARDAPIO);
    vi.stubGlobal('fetch', fetchFalso);
    respostas = {
      [`${RESTAURANTES}/api/restaurantes/1`]: () => resposta(CANTINA),
      [`${RESTAURANTES}/api/restaurantes/1/horarios`]: () => resposta([]),
      [`${CARDAPIO}/api/restaurantes/1/cardapio`]: () => resposta([]),
    };
    fetchFalso.mockImplementation(async (url) => {
      const responder = respostas[String(url)];
      if (!responder) throw new TypeError('Failed to fetch');
      return responder();
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchFalso.mockReset();
  });

  function abrirPagina() {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={cliente}>
        <MemoryRouter initialEntries={['/restaurante/1']}>
          <Routes>
            <Route path="/restaurante/:id" element={<PaginaRestaurante />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it.each([null, 'https://example.test/logo.png'])(
    'usa o emoji decorativo no cabeçalho quando a foto falta ou falha (%s)',
    async (urlImagem) => {
      respostas[`${RESTAURANTES}/api/restaurantes/1`] = () => resposta({ ...CANTINA, urlImagem });
      abrirPagina();
      await screen.findByRole('heading', { name: 'Cantina da Praça' });
      if (urlImagem) {
        const imagem = screen.getByRole('img', { name: 'Logo de Cantina da Praça' });
        expect(imagem.getAttribute('src')).toBe(urlImagem);
        fireEvent.error(imagem);
      }
      expect(screen.queryByRole('img', { name: 'Logo de Cantina da Praça' })).toBeNull();
      expect(screen.getByText('🍕').getAttribute('aria-hidden')).toBe('true');
    },
  );

  it('Restaurantes sem resposta: fala da página, para não parecer o status da loja', async () => {
    respostas[`${RESTAURANTES}/api/restaurantes/1`] = () => {
      throw new TypeError('Failed to fetch');
    };
    abrirPagina();

    expect(await screen.findByText('Não foi possível carregar o restaurante.')).toBeTruthy();
    expect(
      screen.getByText(
        'A página do restaurante está indisponível no momento. Tente novamente em instantes.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('Cardápio com 503: só o cardápio mostra o erro, sem o texto técnico do back', async () => {
    respostas[`${CARDAPIO}/api/restaurantes/1/cardapio`] = () =>
      resposta({ erro: true, mensagem: 'O serviço de Cardápio caiu.' }, 503);
    abrirPagina();

    expect(await screen.findByText('Não foi possível carregar o cardápio.')).toBeTruthy();
    expect(
      screen.getByText('O cardápio está indisponível no momento. Tente novamente em instantes.'),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Cantina da Praça' })).toBeTruthy();
    expect(screen.queryByText(/serviço de Cardápio/)).toBeNull();
  });

  it('404 continua sendo "não encontrado", e não indisponibilidade', async () => {
    respostas[`${RESTAURANTES}/api/restaurantes/1`] = () =>
      resposta({ erro: true, mensagem: 'Restaurante 1 não encontrado.' }, 404);
    abrirPagina();

    expect(await screen.findByText('Restaurante não encontrado')).toBeTruthy();
    expect(screen.queryByText(/indisponível no momento/)).toBeNull();
  });
});
