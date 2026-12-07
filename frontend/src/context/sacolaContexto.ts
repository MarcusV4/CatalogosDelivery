import { createContext } from 'react';
import type { Produto } from '../services/cardapio';
import type { Restaurante } from '../services/restaurantes';
import type { Sacola } from '../utils/sacola';

export interface ValorSacola {
  sacola: Sacola | null;
  /** Unidades na sacola, para o contador da Navbar. */
  totalDeItens: number;
  /**
   * Adiciona uma unidade. Se a sacola for de outro restaurante, pergunta antes de esvaziá-la;
   * devolve `false` quando a pessoa desiste.
   */
  adicionar: (restaurante: Restaurante, produto: Produto) => boolean;
  alterarQuantidade: (idProduto: number, quantidade: number) => void;
  remover: (idProduto: number) => void;
  definirCupom: (cupom: string | null) => void;
  esvaziar: () => void;
}

export const ContextoSacola = createContext<ValorSacola | null>(null);
