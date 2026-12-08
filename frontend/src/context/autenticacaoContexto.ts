import { createContext } from 'react';
import type { SessaoOAuth } from '../services/oauth';

export interface AutenticacaoContexto {
  sessao: SessaoOAuth | null;
  erro: string | null;
  entrar: (returnTo?: string) => Promise<void>;
  concluirCallback: (search: string) => Promise<string>;
  sair: () => Promise<void>;
  limparErro: () => void;
}

export const ContextoAutenticacao = createContext<AutenticacaoContexto | null>(null);

/**
 * Disparado no `window` quando a pessoa clica em "Sair". A sacola escuta para não passar os
 * itens de uma conta para a próxima que entrar na mesma aba. A sessão expirada não dispara:
 * nesse caso a sacola continua, para a pessoa entrar de novo e finalizar.
 */
export const EVENTO_SAIR = 'auth:logout';
