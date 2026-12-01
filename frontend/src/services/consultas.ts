import { MutationCache, QueryCache, QueryClient, type QueryKey } from '@tanstack/react-query';
import {
  gravacaoSemConfirmacao,
  mensagemDoErro,
  mensagemDoErroAoSalvar,
} from '../utils/mensagensErro';
import { ApiError } from './http';

/** `meta: { silenciarErro: true }` desliga o toast automático quando a tela trata o erro. */
export type MetaConsulta = Record<string, unknown> & { silenciarErro?: boolean };

type MetaMutacao = MetaConsulta & { revalidarAoReabrir?: readonly QueryKey[] };

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: MetaConsulta;
    mutationMeta: MetaMutacao;
  }
}

/** Dados ficam "frescos" por 30 s: voltar a uma tela não refaz a chamada na hora. */
const TEMPO_DADOS_FRESCOS_MS = 30_000;
/** Até 2 novas tentativas para falhas de rede e 5xx; erros 4xx não se resolvem repetindo. */
const MAXIMO_DE_NOVAS_TENTATIVAS = 2;

export function deveTentarDeNovo(falhas: number, erro: unknown): boolean {
  if (erro instanceof ApiError && erro.ehErroDoCliente) {
    return false;
  }
  return falhas < MAXIMO_DE_NOVAS_TENTATIVAS;
}

/** QueryClient da aplicação: erros de consultas e mutações vão para o toast via `notificarErro`. */
export function criarQueryClient(notificarErro: (mensagem: string) => void): QueryClient {
  const avisar = (mensagem: string, meta: MetaConsulta | undefined) => {
    if (!meta?.silenciarErro) {
      notificarErro(mensagem);
    }
  };

  const cliente = new QueryClient({
    queryCache: new QueryCache({
      onError: (erro, consulta) => avisar(mensagemDoErro(erro), consulta.meta),
    }),
    mutationCache: new MutationCache({
      onError: (erro, _variaveis, _resultado, mutacao) => {
        if (gravacaoSemConfirmacao(erro)) {
          // A gravação pode ter sido salva. Revalide só as consultas afetadas ao reabrir.
          for (const queryKey of mutacao.meta?.revalidarAoReabrir ?? []) {
            void cliente.invalidateQueries({ queryKey, exact: true, refetchType: 'none' });
          }
        }
        avisar(mensagemDoErroAoSalvar(erro), mutacao.meta);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: TEMPO_DADOS_FRESCOS_MS,
        retry: deveTentarDeNovo,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });
  return cliente;
}
