import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sacola } from '../utils/sacola';
import {
  buscarCarrinho,
  buscarPedido,
  chavesCheckout,
  finalizarPedido,
  sincronizarCarrinho,
  type CarrinhoCheckout,
} from './checkout';
import { ApiError } from './http';
import { definirSessaoAtual, limparSessaoAtual } from './oauth';

const CARRINHO = 'https://carrinho.test';
const PEDIDOS = 'https://pedidos.test';

function rotaDe(url: string, metodo = 'GET') {
  const origem = new URL(url).pathname.startsWith('/pedidos') ? PEDIDOS : CARRINHO;
  return `${metodo} ${url.replace(origem, '')}`;
}

const SACOLA: Sacola = {
  restaurante: { id: 1, nome: 'Cantina', taxaEntregaCentavos: 599, pedidoMinimoCentavos: null },
  itens: [
    { idProduto: 101, nome: 'Pizza', precoCentavos: 2590, quantidade: 2 },
    { idProduto: 102, nome: 'Suco', precoCentavos: 800, quantidade: 1 },
  ],
  cupom: 'PRIMEIRA',
};

function carrinho(parcial: Partial<CarrinhoCheckout> = {}): CarrinhoCheckout {
  return {
    idCarrinho: 'c1',
    idUsuario: 'u1',
    idRestaurante: 1,
    dataCriacao: '2026-12-07T20:00:00Z',
    dataAtualizacao: '2026-12-07T20:00:00Z',
    codigoCupom: null,
    descontoCentavos: 0,
    itens: [],
    subtotal: 0,
    total: 0,
    ...parcial,
  };
}

function resposta(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function semConteudo(): Response {
  return new Response(null, { status: 204 });
}

function erro(status: number, mensagem: string): Response {
  return resposta({ erro: true, mensagem }, status);
}

describe('serviço do Checkout', () => {
  const fetchFalso = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv('VITE_API_CARRINHO_URL', `${CARRINHO}/`);
    vi.stubEnv('VITE_API_PEDIDOS_URL', PEDIDOS);
    fetchFalso.mockImplementation(async (url, opcoes) => {
      throw new Error(`Requisição inesperada: ${rotaDe(String(url), opcoes?.method)}`);
    });
    vi.stubGlobal('fetch', fetchFalso);
    definirSessaoAtual({
      accessToken: 'token-cliente',
      refreshToken: 'refresh',
      tipo: 'CLIENTE',
      usuarioId: 'u1',
      expiraEm: Date.now() + 60_000,
    });
  });

  afterEach(() => {
    limparSessaoAtual();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchFalso.mockReset();
  });

  function chamadas() {
    return fetchFalso.mock.calls.map(([url, opcoes]) => ({
      rota: rotaDe(String(url), opcoes?.method),
      corpo: opcoes?.body ? JSON.parse(String(opcoes.body)) : undefined,
      autorizacao: (opcoes?.headers as Record<string, string> | undefined)?.Authorization,
    }));
  }

  it('consulta o carrinho com o token, também no GET', async () => {
    fetchFalso.mockResolvedValue(resposta(carrinho()));

    await expect(buscarCarrinho()).resolves.toEqual(carrinho());
    expect(chamadas()).toEqual([
      { rota: 'GET /carrinhos', corpo: undefined, autorizacao: 'Bearer token-cliente' },
    ]);
  });

  it('trata o 404 do carrinho como cliente sem carrinho', async () => {
    fetchFalso.mockResolvedValue(erro(404, 'Carrinho não encontrado.'));

    await expect(buscarCarrinho()).resolves.toBeNull();
  });

  it('repassa os outros erros da consulta do carrinho', async () => {
    fetchFalso.mockResolvedValue(erro(403, 'Só contas de cliente.'));

    await expect(buscarCarrinho()).rejects.toMatchObject({ status: 403 });
  });

  it('cria o carrinho, adiciona os itens e aplica o cupom quando o cliente não tem carrinho', async () => {
    const final = carrinho({ codigoCupom: 'PRIMEIRA', descontoCentavos: 897 });
    fetchFalso
      .mockResolvedValueOnce(erro(404, 'Carrinho não encontrado.'))
      .mockResolvedValueOnce(resposta(carrinho(), 201))
      .mockResolvedValueOnce(resposta(carrinho(), 201))
      .mockResolvedValueOnce(resposta(carrinho(), 201))
      .mockResolvedValueOnce(resposta(final));

    await expect(sincronizarCarrinho(SACOLA)).resolves.toEqual(final);
    expect(chamadas().map(({ rota, corpo }) => ({ rota, corpo }))).toEqual([
      { rota: 'GET /carrinhos', corpo: undefined },
      { rota: 'POST /carrinhos?idRestaurante=1', corpo: undefined },
      { rota: 'POST /carrinhos/itens', corpo: { idProduto: 101, quantidade: 2 } },
      { rota: 'POST /carrinhos/itens', corpo: { idProduto: 102, quantidade: 1 } },
      { rota: 'PUT /carrinhos/cupom', corpo: { codigo: 'PRIMEIRA' } },
    ]);
    expect(chamadas().every(({ autorizacao }) => autorizacao === 'Bearer token-cliente')).toBe(
      true,
    );
  });

  const ITEM_ANTIGO = {
    idItem: 1,
    idProduto: 9,
    nomeProduto: 'Antigo',
    precoUnitarioCentavos: 100,
    quantidade: 1,
  };
  const SACOLA_UM_ITEM: Sacola = { ...SACOLA, itens: SACOLA.itens.slice(0, 1), cupom: null };

  it('esvazia e reaproveita o carrinho do mesmo restaurante', async () => {
    fetchFalso
      .mockResolvedValueOnce(resposta(carrinho({ itens: [ITEM_ANTIGO] })))
      .mockResolvedValueOnce(resposta(carrinho()))
      .mockResolvedValueOnce(resposta(carrinho({ subtotal: 2590 }), 201));

    await expect(sincronizarCarrinho(SACOLA_UM_ITEM)).resolves.toMatchObject({ subtotal: 2590 });
    expect(chamadas().map(({ rota }) => rota)).toEqual([
      'GET /carrinhos',
      'DELETE /carrinhos/itens',
      'POST /carrinhos/itens',
    ]);
  });

  it.each([
    ['com itens', [ITEM_ANTIGO]],
    ['vazio', []],
  ])(
    'apaga o carrinho %s de outro restaurante antes de criar o novo',
    async (_descricao, itens) => {
      fetchFalso
        .mockResolvedValueOnce(resposta(carrinho({ idRestaurante: 2, itens })))
        .mockResolvedValueOnce(semConteudo())
        .mockResolvedValueOnce(resposta(carrinho(), 201))
        .mockResolvedValueOnce(resposta(carrinho({ subtotal: 2590 }), 201));

      await expect(sincronizarCarrinho(SACOLA_UM_ITEM)).resolves.toMatchObject({
        idRestaurante: 1,
        subtotal: 2590,
      });
      expect(chamadas().map(({ rota }) => rota)).toEqual([
        'GET /carrinhos',
        'DELETE /carrinhos',
        'POST /carrinhos?idRestaurante=1',
        'POST /carrinhos/itens',
      ]);
    },
  );

  it('não cria o carrinho novo quando o Checkout não apaga o anterior', async () => {
    fetchFalso
      .mockResolvedValueOnce(resposta(carrinho({ idRestaurante: 2 })))
      .mockResolvedValueOnce(erro(503, 'Serviço indisponível.'));

    await expect(sincronizarCarrinho(SACOLA)).rejects.toEqual(
      new ApiError(503, 'Serviço indisponível.'),
    );
    expect(chamadas().map(({ rota }) => rota)).toEqual(['GET /carrinhos', 'DELETE /carrinhos']);
  });

  it('preserva o erro do Checkout ao criar o carrinho', async () => {
    fetchFalso
      .mockResolvedValueOnce(erro(404, 'Carrinho não encontrado.'))
      .mockResolvedValueOnce(erro(409, 'Usuário já possui um carrinho!'));

    await expect(sincronizarCarrinho(SACOLA)).rejects.toEqual(
      new ApiError(409, 'Usuário já possui um carrinho!'),
    );
  });

  it('reaproveita um carrinho vazio do mesmo restaurante', async () => {
    fetchFalso.mockResolvedValueOnce(resposta(carrinho()));

    await expect(sincronizarCarrinho({ ...SACOLA, itens: [], cupom: null })).resolves.toEqual(
      carrinho(),
    );
    expect(chamadas().map(({ rota }) => rota)).toEqual(['GET /carrinhos']);
  });

  it('remove o cupom anterior ao reaproveitar um carrinho sem cupom na sacola', async () => {
    fetchFalso
      .mockResolvedValueOnce(resposta(carrinho({ codigoCupom: 'PRIMEIRA' })))
      .mockResolvedValueOnce(resposta(carrinho()))
      .mockResolvedValueOnce(resposta(carrinho({ subtotal: 2590 }), 201));

    const sacola: Sacola = { ...SACOLA, itens: SACOLA.itens.slice(0, 1), cupom: null };
    await expect(sincronizarCarrinho(sacola)).resolves.toMatchObject({
      codigoCupom: null,
      subtotal: 2590,
    });
    expect(chamadas().map(({ rota }) => rota)).toEqual([
      'GET /carrinhos',
      'DELETE /carrinhos/cupom',
      'POST /carrinhos/itens',
    ]);
  });

  it('remove o cupom anterior mesmo quando o novo cupom é recusado', async () => {
    fetchFalso
      .mockResolvedValueOnce(resposta(carrinho({ codigoCupom: 'ZEPPEL10' })))
      .mockResolvedValueOnce(resposta(carrinho()))
      .mockResolvedValueOnce(resposta(carrinho({ subtotal: 2590 }), 201))
      .mockResolvedValueOnce(erro(400, 'Cupom inválido ou expirado.'));

    const sacola: Sacola = { ...SACOLA, itens: SACOLA.itens.slice(0, 1) };
    await expect(sincronizarCarrinho(sacola)).rejects.toMatchObject({ status: 400 });
    expect(chamadas().map(({ rota }) => rota)).toEqual([
      'GET /carrinhos',
      'DELETE /carrinhos/cupom',
      'POST /carrinhos/itens',
      'PUT /carrinhos/cupom',
    ]);
  });

  it('finaliza duas vezes sem recriar o carrinho quando ele continua no mesmo restaurante', async () => {
    const pedido = { pedidoId: 'p1', status: 'pendente_pagamento', valorTotalCentavos: 2590 };
    fetchFalso
      .mockResolvedValueOnce(erro(404, 'Carrinho não encontrado.'))
      .mockResolvedValueOnce(resposta(carrinho(), 201))
      .mockResolvedValueOnce(resposta(carrinho({ subtotal: 2590 }), 201))
      .mockResolvedValueOnce(resposta(pedido, 201))
      .mockResolvedValueOnce(resposta(carrinho()))
      .mockResolvedValueOnce(resposta(carrinho({ subtotal: 2590 }), 201))
      .mockResolvedValueOnce(resposta({ ...pedido, pedidoId: 'p2' }, 201));

    const sacola: Sacola = { ...SACOLA, itens: SACOLA.itens.slice(0, 1), cupom: null };
    await expect(finalizarPedido(sacola)).resolves.toMatchObject({ pedidoId: 'p1' });
    await expect(finalizarPedido(sacola)).resolves.toMatchObject({ pedidoId: 'p2' });
    expect(chamadas().map(({ rota }) => rota)).toEqual([
      'GET /carrinhos',
      'POST /carrinhos?idRestaurante=1',
      'POST /carrinhos/itens',
      'POST /pedidos/checkout',
      'GET /carrinhos',
      'POST /carrinhos/itens',
      'POST /pedidos/checkout',
    ]);
  });

  it('para no primeiro erro, com a mensagem do Checkout', async () => {
    fetchFalso
      .mockResolvedValueOnce(erro(404, 'Carrinho não encontrado.'))
      .mockResolvedValueOnce(resposta(carrinho(), 201))
      .mockResolvedValueOnce(erro(400, 'O produto Pizza não está disponível.'));

    await expect(sincronizarCarrinho(SACOLA)).rejects.toEqual(
      new ApiError(400, 'O produto Pizza não está disponível.'),
    );
    expect(fetchFalso).toHaveBeenCalledTimes(3);
  });

  it('finaliza com Pix, sem dados de cartão, depois de sincronizar', async () => {
    fetchFalso
      .mockResolvedValueOnce(erro(404, 'Carrinho não encontrado.'))
      .mockResolvedValueOnce(resposta(carrinho(), 201))
      .mockResolvedValueOnce(resposta(carrinho(), 201))
      .mockResolvedValueOnce(resposta(carrinho(), 201))
      .mockResolvedValueOnce(resposta(carrinho()))
      .mockResolvedValueOnce(
        resposta({ pedidoId: 'p1', status: 'pendente_pagamento', valorTotalCentavos: 5682 }, 201),
      );

    await expect(finalizarPedido(SACOLA)).resolves.toEqual({
      pedidoId: 'p1',
      status: 'pendente_pagamento',
      valorTotalCentavos: 5682,
    });
    expect(chamadas().at(-1)).toEqual({
      rota: 'POST /pedidos/checkout',
      corpo: { metodo: 'pix' },
      autorizacao: 'Bearer token-cliente',
    });
  });

  it('consulta o pedido pelo id com o token', async () => {
    fetchFalso.mockResolvedValue(resposta({ id: 'p1', status: 'pendente_pagamento' }));

    await expect(buscarPedido('p1')).resolves.toMatchObject({ id: 'p1' });
    expect(chamadas()).toEqual([
      { rota: 'GET /pedidos/p1', corpo: undefined, autorizacao: 'Bearer token-cliente' },
    ]);
  });

  it('muda a chave do carrinho quando os itens ou o cupom mudam', () => {
    const chave = chavesCheckout.carrinho('u1', SACOLA);

    expect(chave).toEqual(['checkout', 'carrinho', 'u1', '1|101x2,102x1|PRIMEIRA']);
    expect(chavesCheckout.carrinho('u1', { ...SACOLA, cupom: null })).not.toEqual(chave);
    expect(chavesCheckout.pedido('p1')).toEqual(['checkout', 'pedido', 'p1']);
  });
});

describe('fila de sincronização do Checkout', () => {
  const fetchFalso = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv('VITE_API_CARRINHO_URL', CARRINHO);
    vi.stubEnv('VITE_API_PEDIDOS_URL', PEDIDOS);
    vi.stubGlobal('fetch', fetchFalso);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchFalso.mockReset();
  });

  it('não mistura duas sincronizações nem a finalização', async () => {
    const rotas: string[] = [];
    fetchFalso.mockImplementation(async (url, opcoes) => {
      const rota = rotaDe(String(url), opcoes?.method);
      rotas.push(rota);
      await new Promise((resolver) => setTimeout(resolver, 1));
      if (rota === 'GET /carrinhos') return erro(404, 'Carrinho não encontrado.');
      if (rota === 'POST /pedidos/checkout') {
        return resposta({ pedidoId: 'p1', status: 'pendente_pagamento', valorTotalCentavos: 1 });
      }
      return resposta(carrinho());
    });
    const umItem: Sacola = { ...SACOLA, itens: SACOLA.itens.slice(0, 1), cupom: null };

    await Promise.all([sincronizarCarrinho(umItem), finalizarPedido(umItem)]);

    expect(rotas).toEqual([
      'GET /carrinhos',
      'POST /carrinhos?idRestaurante=1',
      'POST /carrinhos/itens',
      'GET /carrinhos',
      'POST /carrinhos?idRestaurante=1',
      'POST /carrinhos/itens',
      'POST /pedidos/checkout',
    ]);
  });

  it('segue a fila depois de uma falha e pula a sincronização já cancelada', async () => {
    fetchFalso.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const cancelada = new AbortController();
    cancelada.abort();

    const falha = sincronizarCarrinho(SACOLA);
    const pulada = sincronizarCarrinho(SACOLA, cancelada.signal);

    await expect(falha).rejects.toMatchObject({ status: 0 });
    await expect(pulada).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });
});
