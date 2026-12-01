import { ApiError } from '../services/http';

export interface Mensagem {
  titulo: string;
  descricao: string;
}

export const ERRO_INESPERADO = 'Ocorreu um erro inesperado. Tente novamente.';
export const ALTERACAO_NAO_CONFIRMADA =
  'Não foi possível confirmar a alteração. Confira se ela foi salva antes de tentar de novo.';

/** Padrão de todas as telas, sem nome de serviço, status HTTP nem detalhe de rede. */
export function mensagemDeIndisponibilidade(oQue: string): Mensagem {
  return {
    titulo: `${oQue} está indisponível no momento.`,
    descricao: 'Tente novamente em instantes.',
  };
}

/**
 * Descrição para telas públicas que já têm título próprio. `oQue` é o que a pessoa tentou ver
 * ("O cardápio"), nunca o nome do serviço. Os outros erros viram uma mensagem genérica.
 */
export function mensagemAoCarregar(erro: unknown, oQue: string): string {
  if (erro instanceof ApiError && erro.ehIndisponivel) {
    const { titulo, descricao } = mensagemDeIndisponibilidade(oQue);
    return `${titulo} ${descricao}`;
  }
  return ERRO_INESPERADO;
}

/** Para painéis e toasts: mantém a explicação do back nos 4xx (validação, permissão, conflito). */
export function mensagemDoErro(erro: unknown, oQue = 'O serviço'): string {
  return erro instanceof ApiError && erro.ehErroDoCliente
    ? erro.message
    : mensagemAoCarregar(erro, oQue);
}

/**
 * Gravação sem confirmação: sem resposta, 5xx ou resposta ilegível. O back pode ter salvado
 * mesmo assim (ex.: timeout); só um 4xx garante que nada mudou.
 */
export function gravacaoSemConfirmacao(erro: unknown): boolean {
  return erro instanceof ApiError && !erro.ehErroDoCliente;
}

/** Como {@link mensagemDoErro}, mas pede para conferir antes de repetir uma gravação incerta. */
export function mensagemDoErroAoSalvar(erro: unknown): string {
  return gravacaoSemConfirmacao(erro) ? ALTERACAO_NAO_CONFIRMADA : mensagemDoErro(erro);
}
