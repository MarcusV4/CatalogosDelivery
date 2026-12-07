// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SacolaProvider } from '../../context/SacolaProvider';
import type { Produto } from '../../services/cardapio';
import type { Restaurante } from '../../services/restaurantes';
import { lerSacola } from '../../utils/sacola';
import { DURACAO_AVISO_SACOLA_MS } from './components/AvisoSacola';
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
        <SacolaProvider>
          <MemoryRouter initialEntries={['/restaurante/1']}>
            <Routes>
              <Route path="/restaurante/:id" element={<PaginaRestaurante />} />
            </Routes>
          </MemoryRouter>
        </SacolaProvider>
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

describe('PaginaRestaurante: sacola', () => {
  const fetchFalso = vi.fn<typeof fetch>();
  const PIZZA: Produto = {
    id: 101,
    nome: 'Pizza Margherita',
    descricao: null,
    preco: 2590,
    disponivel: true,
    categoria: 'PIZZA',
    restauranteId: 1,
    urlImagem: null,
    adicionais: [],
  };
  const SUCO: Produto = { ...PIZZA, id: 102, nome: 'Suco', categoria: 'BEBIDA', disponivel: false };

  function abrir(restaurante: Restaurante = CANTINA) {
    fetchFalso.mockImplementation(async (url) => {
      const rotas: Record<string, unknown> = {
        [`${RESTAURANTES}/api/restaurantes/1`]: restaurante,
        [`${RESTAURANTES}/api/restaurantes/1/horarios`]: [],
        [`${CARDAPIO}/api/restaurantes/1/cardapio`]: [PIZZA, SUCO],
      };
      return resposta(rotas[String(url)]);
    });
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={cliente}>
        <SacolaProvider>
          <MemoryRouter initialEntries={['/restaurante/1']}>
            <Routes>
              <Route path="/restaurante/:id" element={<PaginaRestaurante />} />
              <Route path="/sacola" element={<p>Página da sacola</p>} />
            </Routes>
          </MemoryRouter>
        </SacolaProvider>
      </QueryClientProvider>,
    );
    return userEvent.setup();
  }

  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubEnv('VITE_API_RESTAURANTES_URL', RESTAURANTES);
    vi.stubEnv('VITE_API_CARDAPIO_URL', CARDAPIO);
    vi.stubGlobal('fetch', fetchFalso);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchFalso.mockReset();
  });

  it('adiciona o item e troca o botão pela quantidade', async () => {
    const usuario = abrir();

    await usuario.click(
      await screen.findByRole('button', { name: 'Adicionar Pizza Margherita à sacola' }),
    );
    await usuario.click(screen.getByRole('button', { name: 'Aumentar Pizza Margherita' }));

    expect(
      screen.getByRole('group', { name: 'Quantidade de Pizza Margherita' }).textContent,
    ).toContain('2');
    expect(lerSacola(window.sessionStorage)).toMatchObject({
      restaurante: { id: 1, nome: 'Cantina da Praça', taxaEntregaCentavos: 500 },
      itens: [{ idProduto: 101, quantidade: 2, precoCentavos: 2590 }],
    });

    await usuario.click(screen.getByRole('button', { name: 'Diminuir Pizza Margherita' }));
    await usuario.click(screen.getByRole('button', { name: 'Tirar Pizza Margherita da sacola' }));

    expect(
      screen.getByRole('button', { name: 'Adicionar Pizza Margherita à sacola' }),
    ).toBeTruthy();
    expect(lerSacola(window.sessionStorage)).toBeNull();
  });

  it('mostra o aviso ao adicionar e leva à sacola', async () => {
    const usuario = abrir();

    await usuario.click(
      await screen.findByRole('button', { name: 'Adicionar Pizza Margherita à sacola' }),
    );

    expect(screen.getByRole('status').textContent).toContain(
      'Pizza Margherita adicionado à sacola',
    );
    await usuario.click(screen.getByRole('link', { name: 'Ver sacola' }));
    expect(screen.getByText('Página da sacola')).toBeTruthy();
  });

  it('fecha o aviso pelo botão', async () => {
    const usuario = abrir();

    await usuario.click(
      await screen.findByRole('button', { name: 'Adicionar Pizza Margherita à sacola' }),
    );
    await usuario.click(screen.getByRole('button', { name: 'Fechar aviso da sacola' }));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('esconde o aviso sozinho depois de alguns segundos', async () => {
    abrir();
    const botao = await screen.findByRole('button', {
      name: 'Adicionar Pizza Margherita à sacola',
    });
    vi.useFakeTimers();
    try {
      fireEvent.click(botao);
      expect(screen.getByRole('status')).toBeTruthy();

      act(() => vi.advanceTimersByTime(DURACAO_AVISO_SACOLA_MS));

      expect(screen.queryByRole('status')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('bloqueia o item indisponível', async () => {
    abrir();

    const botao = await screen.findByRole('button', { name: 'Adicionar Suco à sacola' });

    expect(botao.hasAttribute('disabled')).toBe(true);
  });

  it('bloqueia tudo com o restaurante fechado e explica o motivo', async () => {
    abrir({ ...CANTINA, abertoAgora: false, statusRestaurante: 'FECHADO' });

    const botao = await screen.findByRole('button', {
      name: 'Adicionar Pizza Margherita à sacola',
    });

    expect(botao.hasAttribute('disabled')).toBe(true);
    const aviso = document.getElementById(botao.getAttribute('aria-describedby') ?? '');
    expect(aviso?.textContent).toContain('não está aceitando pedidos agora');
  });
});
