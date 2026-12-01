import { describe, expect, it } from 'vitest';
import type { ItemBusca } from '../services/busca';
import { ApiError, STATUS_SEM_RESPOSTA } from '../services/http';
import { FILTROS_INICIAIS, type FiltrosBusca } from './filtrosBusca';
import {
  MENSAGEM_BUSCA_INDISPONIVEL,
  MENSAGEM_ERRO_BUSCA,
  MENSAGEM_ERRO_INESPERADO_NA_BUSCA,
  faltamDadosDoRestaurante,
  mensagemDeErroDaBusca,
  mensagemDeVazio,
  podeBuscarSemFiltrosDoRestaurante,
} from './mensagensBusca';

describe('mensagemDeErroDaBusca', () => {
  it.each([STATUS_SEM_RESPOSTA, 500, 502, 503])(
    'status %i: Busca indisponível, sem detalhe técnico',
    (status) => {
      const erro = new ApiError(status, 'O serviço de Restaurantes está indisponível (detalhe).');
      expect(mensagemDeErroDaBusca(erro)).toEqual(MENSAGEM_BUSCA_INDISPONIVEL);
    },
  );

  it.each([
    ['erro desconhecido', new TypeError('falhou')],
    ['JSON inválido', new ApiError(200, 'Resposta inesperada do serviço de Busca.')],
  ])('%s vira erro inesperado, e não indisponibilidade', (_caso, erro) => {
    expect(mensagemDeErroDaBusca(erro)).toEqual(MENSAGEM_ERRO_INESPERADO_NA_BUSCA);
  });

  it('4xx vira erro genérico da busca', () => {
    expect(mensagemDeErroDaBusca(new ApiError(400, "Valor inválido para 'abertoAgora'."))).toEqual(
      MENSAGEM_ERRO_BUSCA,
    );
  });
});

describe('podeBuscarSemFiltrosDoRestaurante', () => {
  const COM_CATEGORIA: FiltrosBusca = {
    ...FILTROS_INICIAIS,
    aba: 'pratos',
    categoria: 'PIZZARIA',
  };
  const ERRO_503 = new ApiError(503, 'Qualquer texto: a regra não depende dele.');

  it('503 em Pratos com filtro do restaurante: oferece', () => {
    expect(podeBuscarSemFiltrosDoRestaurante(ERRO_503, COM_CATEGORIA)).toBe(true);
  });

  it.each<[string, unknown, FiltrosBusca]>([
    ['sem filtro do restaurante', ERRO_503, { ...COM_CATEGORIA, categoria: null, nome: 'pizza' }],
    ['aba Restaurantes', ERRO_503, { ...COM_CATEGORIA, aba: 'restaurantes' }],
    ['Busca sem resposta', new ApiError(STATUS_SEM_RESPOSTA, 'x'), COM_CATEGORIA],
    ['502', new ApiError(502, 'x'), COM_CATEGORIA],
    ['400', new ApiError(400, 'x'), COM_CATEGORIA],
    ['erro desconhecido', new TypeError('x'), COM_CATEGORIA],
    ['sem erro', null, COM_CATEGORIA],
  ])('%s: não oferece', (_caso, erro, filtros) => {
    expect(podeBuscarSemFiltrosDoRestaurante(erro, filtros)).toBe(false);
  });
});

describe('mensagemDeVazio', () => {
  it('sugere mudar os filtros quando há filtros', () => {
    expect(mensagemDeVazio('prato', true).titulo).toBe(
      'Nenhum prato encontrado com esses filtros.',
    );
  });

  it('não fala de filtros quando não há nenhum', () => {
    expect(mensagemDeVazio('restaurante', false).titulo).toBe(
      'Nenhum restaurante disponível no momento.',
    );
  });
});

describe('faltamDadosDoRestaurante', () => {
  const item = (restauranteNome: string | null): ItemBusca => ({
    id: 1,
    nome: 'Pizza',
    descricao: null,
    preco: 2590,
    disponivel: true,
    categoria: 'PIZZA',
    urlImagem: null,
    restauranteId: 1,
    restauranteNome,
    restauranteStatus: restauranteNome ? 'ABERTO' : null,
    restauranteAbertoAgora: restauranteNome ? true : null,
  });

  it('detecta itens sem o nome do restaurante', () => {
    expect(faltamDadosDoRestaurante([item('Pizzaria'), item(null)])).toBe(true);
    expect(faltamDadosDoRestaurante([item('Pizzaria')])).toBe(false);
    expect(faltamDadosDoRestaurante([])).toBe(false);
  });
});
