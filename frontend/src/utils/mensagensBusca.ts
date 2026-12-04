import type { ItemBusca } from '../services/busca';
import { ApiError, STATUS_SERVICO_INDISPONIVEL } from '../services/http';
import { temFiltrosDoRestaurante, type FiltrosBusca } from './filtrosBusca';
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

/** "Podem estar": o mesmo 503 também acontece com o Cardápio fora do ar. */
export const MENSAGEM_FILTROS_DO_RESTAURANTE: Mensagem = {
  titulo: 'Alguns filtros podem estar indisponíveis no momento.',
  descricao:
    'Categoria, "Abertos agora" e "Entrega grátis" dependem dos dados dos restaurantes. ' +
    'Tente de novo ou busque sem esses filtros.',
};

/**
 * Enquanto a busca tenta de novo: no Render gratuito, os serviços parados levam minutos para
 * acordar. Sem prazo: no pior caso (toda chamada no timeout de 10 s), as tentativas passam de 4 min.
 */
export const AVISO_SERVICOS_INICIANDO = 'Os serviços estão iniciando. Estamos tentando de novo…';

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

/**
 * Em Pratos, a Busca responde 503 se não consegue aplicar os filtros do restaurante; sem eles,
 * a mesma busca pode funcionar. Sem resposta (status 0), quem caiu foi a própria Busca.
 */
export function podeBuscarSemFiltrosDoRestaurante(erro: unknown, filtros: FiltrosBusca): boolean {
  return (
    filtros.aba === 'pratos' &&
    temFiltrosDoRestaurante(filtros) &&
    erro instanceof ApiError &&
    erro.status === STATUS_SERVICO_INDISPONIVEL
  );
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
