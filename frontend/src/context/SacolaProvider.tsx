import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Produto } from '../services/cardapio';
import type { Restaurante } from '../services/restaurantes';
import {
  adicionarItem,
  alterarQuantidade as alterarQuantidadeNaSacola,
  definirCupom as definirCupomNaSacola,
  ehDeOutroRestaurante,
  lerSacola,
  removerItem,
  restauranteDaSacola,
  salvarSacola,
  totalDeItens,
  type ArmazenamentoSacola,
  type Sacola,
} from '../utils/sacola';
import { EVENTO_SAIR } from './autenticacaoContexto';
import { ContextoSacola } from './sacolaContexto';

interface SacolaProviderProps {
  children: ReactNode;
  /** Padrão: `sessionStorage`, que sobrevive ao redirecionamento do login e ao recarregar a aba. */
  armazenamento?: ArmazenamentoSacola;
  /** Padrão: `window.confirm`, como na exclusão de produto do painel. */
  confirmar?: (mensagem: string) => boolean;
}

/**
 * Sacola do cliente, só no front até ele finalizar: o Checkout recebe os itens ao aplicar o cupom
 * e ao fechar o pedido. Uma sacola por restaurante, como no protótipo.
 */
export function SacolaProvider({
  children,
  armazenamento = window.sessionStorage,
  confirmar = (mensagem) => window.confirm(mensagem),
}: SacolaProviderProps) {
  const [sacola, setSacola] = useState<Sacola | null>(() => lerSacola(armazenamento));

  useEffect(() => {
    salvarSacola(armazenamento, sacola);
  }, [armazenamento, sacola]);

  // A sacola não é de nenhuma conta: ao sair, ela é esvaziada para a próxima conta da aba não
  // herdar os itens. Entrar não esvazia, para quem montou a sacola sem login poder finalizar.
  useEffect(() => {
    const aoSair = () => setSacola(null);
    window.addEventListener(EVENTO_SAIR, aoSair);
    return () => window.removeEventListener(EVENTO_SAIR, aoSair);
  }, []);

  const adicionar = useCallback(
    (restaurante: Restaurante, produto: Produto) => {
      if (
        ehDeOutroRestaurante(sacola, restaurante.restauranteId) &&
        !confirmar(
          `Sua sacola tem itens de ${sacola?.restaurante.nome}. ` +
            `Esvaziar a sacola e começar uma nova com ${restaurante.restauranteNome}?`,
        )
      ) {
        return false;
      }
      setSacola((atual) => adicionarItem(atual, restauranteDaSacola(restaurante), produto));
      return true;
    },
    [sacola, confirmar],
  );

  const alterarQuantidade = useCallback((idProduto: number, quantidade: number) => {
    setSacola((atual) => alterarQuantidadeNaSacola(atual, idProduto, quantidade));
  }, []);

  const remover = useCallback((idProduto: number) => {
    setSacola((atual) => removerItem(atual, idProduto));
  }, []);

  const definirCupom = useCallback((cupom: string | null) => {
    setSacola((atual) => definirCupomNaSacola(atual, cupom));
  }, []);

  const esvaziar = useCallback(() => setSacola(null), []);

  const valor = useMemo(
    () => ({
      sacola,
      totalDeItens: totalDeItens(sacola),
      adicionar,
      alterarQuantidade,
      remover,
      definirCupom,
      esvaziar,
    }),
    [sacola, adicionar, alterarQuantidade, remover, definirCupom, esvaziar],
  );

  return <ContextoSacola.Provider value={valor}>{children}</ContextoSacola.Provider>;
}
