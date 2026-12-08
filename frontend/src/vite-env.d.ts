/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_PERFIS_URL?: string;
  readonly VITE_API_RESTAURANTES_URL?: string;
  readonly VITE_API_CARDAPIO_URL?: string;
  readonly VITE_API_BUSCA_URL?: string;
  /** Checkout (Equipe 3); hoje aponta para a simulação `checkout-mock-service`. */
  readonly VITE_API_CARRINHO_URL?: string;
  readonly VITE_API_PEDIDOS_URL?: string;
  /** Emissor (issuer) do Authorization Server. */
  readonly VITE_API_IDENTIDADE_URL?: string;
  readonly VITE_IDENTIDADE_CLIENT_ID?: string;
  readonly VITE_IDENTIDADE_REDIRECT_URI?: string;
  readonly VITE_IDENTIDADE_SCOPES?: string;
  /** Tela de cadastro de conta LOJA da Identidade; sem ela, o link "Criar conta de loja" some. */
  readonly VITE_IDENTIDADE_CADASTRO_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
