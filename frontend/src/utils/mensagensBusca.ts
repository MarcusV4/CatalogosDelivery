import type { ItemBusca } from '../services/busca';
import { ApiError } from '../services/http';
import { ERRO_INESPERADO, mensagemDeIndisponibilidade, type Mensagem } from './mensagensErro';

export const MENSAGEM_BUSCA_INDISPONIVEL = mensagemDeIndisponibilidade('A busca');

export const MENSAGEM_ERRO_BUSCA: Mensagem = {
  titulo: 'Não foi possível fazer a busca.',
  descricao: 'Confira os filtros ou tente de novo.',
};

export const MENSAGEM_ERRO_INESPERADO_NA_BUSCA: Mensagem = {
  titulo: MENSAGEM_ERRO_BUSCA.titulo,
  descricao: ERRO_INESPERADO,
};

export const AVISO_DADOS_DO_RESTAURANTE =
  'Alguns dados dos restaurantes não puderam ser carregados agora.';

/**
 * Mensagem amigável, sem detalhes técnicos. Busca fora do ar (sem resposta) e 5xx (inclusive
 * 503 quando Restaurantes ou Cardápio caem) contam como indisponibilidade; 4xx sugere conferir
 * os filtros; o resto (erro desconhecido, resposta ilegível) é inesperado.
 */
export function mensagemDeErroDaBusca(erro: unknown): Mensagem {
  if (erro instanceof ApiError && erro.ehIndisponivel) {
    return MENSAGEM_BUSCA_INDISPONIVEL;
  }
  return erro instanceof ApiError && erro.ehErroDoCliente
    ? MENSAGEM_ERRO_BUSCA
    : MENSAGEM_ERRO_INESPERADO_NA_BUSCA;
}

/** Lista vazia: com filtros, sugere mudar ou limpar; sem filtros, não há o que mostrar. */
export function mensagemDeVazio(singular: string, comFiltros: boolean): Mensagem {
  return comFiltros
    ? {
        titulo: `Nenhum ${singular} encontrado com esses filtros.`,
        descricao: 'Tente outro nome ou categoria, ou limpe os filtros.',
      }
    : {
        titulo: `Nenhum ${singular} disponível no momento.`,
        descricao: 'Volte mais tarde para ver as novidades.',
      };
}

/** A Busca devolve os itens sem os dados do restaurante quando o serviço de Restaurantes cai. */
export function faltamDadosDoRestaurante(itens: readonly ItemBusca[]): boolean {
  return itens.some((item) => item.restauranteNome === null);
}
