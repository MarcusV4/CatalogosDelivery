// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemBusca, RestauranteBusca } from '../../services/busca';
import {
  AVISO_DADOS_DO_RESTAURANTE,
  AVISO_SERVICOS_INICIANDO,
  MENSAGEM_BUSCA_INDISPONIVEL,
  MENSAGEM_FILTROS_DO_RESTAURANTE,
} from '../../utils/mensagensBusca';
import { Home } from './index';

const BUSCA = 'http://localhost:8006';
const ACAO = 'Buscar sem esses filtros';
const OUTROS_FILTROS = 'nome=pizza&precoMax=3000&disponivel=true&ordem=menor-preco';
const COM_FILTROS_DO_RESTAURANTE = `/?tipo=pratos&${OUTROS_FILTROS}&categoria=PIZZARIA&abertoAgora=true&entregaGratis=true&pagina=2`;

/** Com o serviço de Restaurantes fora do ar, os itens vêm sem os dados do restaurante. */
const PIZZA: ItemBusca = {
  id: 1,
  nome: 'Pizza Margherita',
  descricao: null,
  preco: 2590,
  disponivel: true,
  categoria: 'PIZZA',
  urlImagem: null,
  restauranteId: 1,
  restauranteNome: null,
  restauranteStatus: null,
  restauranteAbertoAgora: null,
};

function resposta(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const indisponivel = () => resposta({ erro: true, mensagem: 'O serviço de X caiu.' }, 503);

function filtraPeloRestaurante(url: URL): boolean {
  return ['categoriaRestaurante', 'abertoAgora', 'entregaGratis'].some((nome) =>
    url.searchParams.has(nome),
  );
}

function Navegacao() {
  const navegar = useNavigate();
  return (
    <>
      <output aria-label="URL">{useLocation().search}</output>
      <button type="button" onClick={() => void navegar(-1)}>
        Voltar
      </button>
    </>
  );
}

describe('Home: 503 com filtros do restaurante', () => {
  const fetchFalso = vi.fn<typeof fetch>();
  let responder: (url: URL) => Response;

  beforeEach(() => {
    vi.stubEnv('VITE_API_BUSCA_URL', BUSCA);
    vi.stubGlobal('fetch', fetchFalso);
    fetchFalso.mockImplementation(async (url) => responder(new URL(String(url))));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchFalso.mockReset();
  });

  function abrirHome(
    rota: string,
    cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  ) {
    render(
      <QueryClientProvider client={cliente}>
        <MemoryRouter initialEntries={[rota]}>
          <Home />
          <Navegacao />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  const urlAtual = () => new URLSearchParams(screen.getByLabelText('URL').textContent ?? '');

  it('mostra as 19 categorias com emojis decorativos e mantém a seleção na URL', async () => {
    responder = () => resposta({ conteudo: [], pagina: 0, totalPaginas: 0, totalElementos: 0 });
    abrirHome('/');
    const categorias = within(screen.getByRole('group', { name: 'Categoria do restaurante' }));
    const botoes = categorias.getAllByRole('button');
    expect(botoes).toHaveLength(19);
    for (const botao of botoes) {
      const emoji = botao.querySelector('[aria-hidden="true"]')?.textContent ?? '';
      expect(emoji).toMatch(/\p{Extended_Pictographic}/u);
    }
    const pizzaria = categorias.getByRole('button', { name: 'Pizzaria', pressed: false });
    expect(within(pizzaria).getByText('🍕')).toBeTruthy();
    await userEvent.click(pizzaria);
    expect(pizzaria.getAttribute('aria-pressed')).toBe('true');
    expect(urlAtual().get('categoria')).toBe('PIZZARIA');
  });

  it.each([null, 'https://example.test/logo.png'])(
    'usa o emoji decorativo no cartão quando a foto falta ou falha (%s)',
    async (urlImagem) => {
      const restaurante: RestauranteBusca = {
        restauranteId: 1,
        restauranteNome: 'Cantina da Praça',
        restauranteDesc: null,
        cidade: null,
        estado: null,
        urlImagem,
        statusRestaurante: 'ABERTO',
        categoriaRestaurante: 'PIZZARIA',
        taxaEntrega: 0,
        pedidoMinimo: null,
        tempoEstimadoMin: null,
        tempoEstimadoMax: null,
        abertoAgora: true,
      };
      responder = () =>
        resposta({ conteudo: [restaurante], pagina: 0, totalPaginas: 1, totalElementos: 1 });
      abrirHome('/');
      const cartao = await screen.findByRole('link', { name: /Cantina da Praça/ });
      if (urlImagem) {
        const imagem = within(cartao).getByRole('presentation');
        expect(imagem.getAttribute('src')).toBe(urlImagem);
        fireEvent.error(imagem);
      }
      expect(cartao.querySelector('img')).toBeNull();
      const emoji = within(cartao).getByText('🍕');
      expect(emoji.getAttribute('aria-hidden')).toBe('true');
    },
  );

  it('Restaurantes fora do ar: busca sem esses filtros, mantém os outros e cuida do foco', async () => {
    const usuario = userEvent.setup();
    responder = (url) =>
      filtraPeloRestaurante(url)
        ? indisponivel()
        : resposta({
            conteudo: [PIZZA],
            pagina: 0,
            tamanho: 12,
            totalElementos: 1,
            totalPaginas: 1,
          });
    abrirHome(COM_FILTROS_DO_RESTAURANTE);

    expect(await screen.findByText(MENSAGEM_FILTROS_DO_RESTAURANTE.titulo)).toBeTruthy();
    expect(screen.getByText(MENSAGEM_FILTROS_DO_RESTAURANTE.descricao)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.queryByText(/serviço de X/)).toBeNull();

    await usuario.click(screen.getByRole('button', { name: ACAO }));

    expect(await screen.findByText('Pizza Margherita')).toBeTruthy();
    expect(screen.getByText(AVISO_DADOS_DO_RESTAURANTE)).toBeTruthy();
    expect(Object.fromEntries(urlAtual())).toEqual({
      tipo: 'pratos',
      ...Object.fromEntries(new URLSearchParams(OUTROS_FILTROS)),
    });
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pratos' }));

    await usuario.click(screen.getByRole('button', { name: 'Voltar' }));
    await waitFor(() => expect(urlAtual().get('categoria')).toBe('PIZZARIA'));
  });

  it('Cardápio fora do ar: a nova busca mostra a mensagem comum, sem repetir a oferta', async () => {
    const usuario = userEvent.setup();
    responder = indisponivel;
    abrirHome(COM_FILTROS_DO_RESTAURANTE);

    await usuario.click(await screen.findByRole('button', { name: ACAO }));

    expect(await screen.findByText(MENSAGEM_BUSCA_INDISPONIVEL.titulo)).toBeTruthy();
    expect(screen.queryByRole('button', { name: ACAO })).toBeNull();
  });

  it.each([
    ['sem filtro do restaurante', `/?tipo=pratos&${OUTROS_FILTROS}`, indisponivel],
    ['na aba Restaurantes', '/?categoria=PIZZARIA', indisponivel],
    [
      'com a própria Busca fora do ar',
      COM_FILTROS_DO_RESTAURANTE,
      () => {
        throw new TypeError('Failed to fetch');
      },
    ],
  ])('%s: só a mensagem comum', async (_caso, rota, falha) => {
    responder = falha;
    abrirHome(rota);

    expect(await screen.findByText(MENSAGEM_BUSCA_INDISPONIVEL.titulo)).toBeTruthy();
    expect(screen.queryByRole('button', { name: ACAO })).toBeNull();
  });

  it('serviço acordando: avisa que está iniciando enquanto tenta de novo e depois mostra os itens', async () => {
    let chamadas = 0;
    responder = () =>
      ++chamadas === 1
        ? indisponivel()
        : resposta({
            conteudo: [PIZZA],
            pagina: 0,
            tamanho: 12,
            totalElementos: 1,
            totalPaginas: 1,
          });
    // Uma nova tentativa, com espera curta, no lugar das 15 de produção (2 s a 10 s cada).
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    cliente.setQueryDefaults(['busca'], { retry: 1, retryDelay: 300 });
    abrirHome(`/?tipo=pratos&${OUTROS_FILTROS}`, cliente);

    expect(await screen.findByText(AVISO_SERVICOS_INICIANDO)).toBeTruthy();
    expect(await screen.findByText('Pizza Margherita')).toBeTruthy();
    expect(screen.queryByText(AVISO_SERVICOS_INICIANDO)).toBeNull();
    expect(screen.queryByText(MENSAGEM_BUSCA_INDISPONIVEL.titulo)).toBeNull();
    expect(chamadas).toBe(2);
  });

  it('com resultados na tela, avisa que está iniciando sem esconder a lista', async () => {
    let falhar = false;
    responder = () =>
      falhar
        ? indisponivel()
        : resposta({
            conteudo: [PIZZA],
            pagina: 0,
            tamanho: 12,
            totalElementos: 1,
            totalPaginas: 1,
          });
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    cliente.setQueryDefaults(['busca'], { retry: 1, retryDelay: 300 });
    abrirHome(`/?tipo=pratos&${OUTROS_FILTROS}`, cliente);
    expect(await screen.findByText('Pizza Margherita')).toBeTruthy();

    // A busca em cache é atualizada e a primeira chamada falha (serviço dormindo).
    falhar = true;
    act(() => {
      void cliente.invalidateQueries({ queryKey: ['busca'] });
    });

    expect(await screen.findByText(AVISO_SERVICOS_INICIANDO)).toBeTruthy();
    expect(screen.getByText('Pizza Margherita')).toBeTruthy();

    falhar = false; // a nova tentativa encontra o serviço acordado
    await waitFor(() => expect(screen.queryByText(AVISO_SERVICOS_INICIANDO)).toBeNull());
    expect(screen.getByText('Pizza Margherita')).toBeTruthy();
  });
});
