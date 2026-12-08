/** APIs acessadas pelo frontend: as do Catálogo, o Perfis e o Checkout (hoje, a simulação). */
export type Servico = 'restaurantes' | 'cardapio' | 'busca' | 'perfis' | 'carrinho' | 'pedidos';

export const NOMES_DOS_SERVICOS: Record<Servico, string> = {
  restaurantes: 'Restaurantes',
  cardapio: 'Cardápio',
  busca: 'Busca',
  perfis: 'Perfis',
  carrinho: 'Carrinho',
  pedidos: 'Pedidos',
};

const VARIAVEIS_DOS_SERVICOS: Record<Servico, keyof ImportMetaEnv> = {
  restaurantes: 'VITE_API_RESTAURANTES_URL',
  cardapio: 'VITE_API_CARDAPIO_URL',
  busca: 'VITE_API_BUSCA_URL',
  perfis: 'VITE_API_PERFIS_URL',
  carrinho: 'VITE_API_CARRINHO_URL',
  pedidos: 'VITE_API_PEDIDOS_URL',
};

/** Origem (ex.: `http://localhost:8004`) do serviço, lida das variáveis `VITE_API_*` gravadas no build. */
export function origemDoServico(servico: Servico): string {
  const variavel = VARIAVEIS_DOS_SERVICOS[servico];
  const origem = import.meta.env[variavel]?.trim();
  if (!origem) {
    throw new Error(`Variável ${variavel} não configurada. Veja frontend/.env.example.`);
  }
  return origem.replace(/\/+$/, '');
}
