import { describe, expect, it } from 'vitest';
import { ApiError, STATUS_SEM_RESPOSTA } from '../services/http';
import {
  ALTERACAO_NAO_CONFIRMADA,
  ERRO_INESPERADO,
  gravacaoSemConfirmacao,
  mensagemAoCarregar,
  mensagemDeIndisponibilidade,
  mensagemDoErro,
  mensagemDoErroAoSalvar,
} from './mensagensErro';

const CARDAPIO_INDISPONIVEL =
  'O cardápio está indisponível no momento. Tente novamente em instantes.';

/** Erros com os textos técnicos que o `http.ts` e o back produzem e que não podem aparecer. */
const INDISPONIVEIS: [string, ApiError][] = [
  [
    'status 0 (rede)',
    new ApiError(STATUS_SEM_RESPOSTA, 'Não foi possível conectar ao serviço de Cardápio.'),
  ],
  [
    'timeout',
    new ApiError(STATUS_SEM_RESPOSTA, 'O serviço de Cardápio demorou demais para responder.'),
  ],
  ['500', new ApiError(500, 'Erro interno no servidor.')],
  ['502', new ApiError(502, 'O serviço de Restaurantes retornou um erro inesperado (400).')],
  ['503', new ApiError(503, 'O serviço de Restaurantes está indisponível no momento.')],
];
const JSON_INVALIDO = new ApiError(200, 'Resposta inesperada do serviço de Cardápio.');
const PROIBIDO = new ApiError(403, 'Usuário não é proprietário do restaurante.');
const DESCONHECIDO = new TypeError('detalhe interno');

describe('mensagemDeIndisponibilidade', () => {
  it('monta o título e a descrição no padrão de todas as telas', () => {
    expect(mensagemDeIndisponibilidade('A busca')).toEqual({
      titulo: 'A busca está indisponível no momento.',
      descricao: 'Tente novamente em instantes.',
    });
  });
});

describe('mensagemAoCarregar', () => {
  it.each(INDISPONIVEIS)('%s: indisponível, sem detalhe técnico', (_caso, erro) => {
    expect(mensagemAoCarregar(erro, 'O cardápio')).toBe(CARDAPIO_INDISPONIVEL);
  });

  it.each([
    ['4xx', PROIBIDO],
    ['JSON inválido', JSON_INVALIDO],
    ['erro desconhecido', DESCONHECIDO],
  ])('%s: mensagem genérica', (_caso, erro) => {
    expect(mensagemAoCarregar(erro, 'O cardápio')).toBe(ERRO_INESPERADO);
  });
});

describe('mensagemDoErro', () => {
  it('usa a mensagem do ApiError e esconde detalhes de outros erros', () => {
    expect(mensagemDoErro(new ApiError(404, 'Restaurante não encontrado.'))).toBe(
      'Restaurante não encontrado.',
    );
    expect(mensagemDoErro(new Error('stack interna'))).toBe(
      'Ocorreu um erro inesperado. Tente novamente.',
    );
  });

  it.each(INDISPONIVEIS)('%s: indisponível, sem detalhe técnico', (_caso, erro) => {
    expect(mensagemDoErro(erro, 'O cardápio')).toBe(CARDAPIO_INDISPONIVEL);
  });

  it('sem dizer o que falhou (toast), fala só em "O serviço"', () => {
    expect(mensagemDoErro(new ApiError(503, 'O serviço de Cardápio caiu.'))).toBe(
      'O serviço está indisponível no momento. Tente novamente em instantes.',
    );
  });

  it('mantém a explicação do back nos 4xx', () => {
    expect(mensagemDoErro(PROIBIDO)).toBe('Usuário não é proprietário do restaurante.');
  });

  it.each([
    ['JSON inválido', JSON_INVALIDO],
    ['erro desconhecido', DESCONHECIDO],
  ])('%s: mensagem genérica', (_caso, erro) => {
    expect(mensagemDoErro(erro)).toBe(ERRO_INESPERADO);
  });
});

describe('mensagemDoErroAoSalvar', () => {
  it.each([...INDISPONIVEIS, ['JSON inválido', JSON_INVALIDO] as [string, ApiError]])(
    '%s: pede para conferir, porque pode ter sido salvo',
    (_caso, erro) => {
      expect(gravacaoSemConfirmacao(erro)).toBe(true);
      expect(mensagemDoErroAoSalvar(erro)).toBe(ALTERACAO_NAO_CONFIRMADA);
    },
  );

  it('4xx: nada foi salvo, e a explicação do back continua', () => {
    expect(gravacaoSemConfirmacao(PROIBIDO)).toBe(false);
    expect(mensagemDoErroAoSalvar(PROIBIDO)).toBe('Usuário não é proprietário do restaurante.');
  });

  it('erro desconhecido: mensagem genérica', () => {
    expect(gravacaoSemConfirmacao(DESCONHECIDO)).toBe(false);
    expect(mensagemDoErroAoSalvar(DESCONHECIDO)).toBe(ERRO_INESPERADO);
  });
});
