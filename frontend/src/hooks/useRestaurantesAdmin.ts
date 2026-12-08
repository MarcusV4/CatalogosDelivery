import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chavesBusca } from '../services/busca';
import { gravacaoSemConfirmacao } from '../utils/mensagensErro';
import { useNotificacao } from './useNotificacao';
import {
  atualizarRestaurante,
  atualizarStatusRestaurante,
  chavesRestaurantes,
  criarRestaurante,
  excluirRestaurante,
  listarRestaurantesDoUsuario,
  type DadosRestaurante,
  type Restaurante,
  type StatusRestaurante,
} from '../services/restaurantes';

/** Consultas e gravações usadas pelo painel de gerenciamento de restaurantes. */
export function useRestaurantesAdmin(usuarioId: string) {
  const cliente = useQueryClient();
  const { notificar } = useNotificacao();
  const chave = chavesRestaurantes.doUsuario(usuarioId);
  const restaurantes = useQuery({
    queryKey: chave,
    queryFn: ({ signal }) => listarRestaurantesDoUsuario(usuarioId, signal),
    meta: { silenciarErro: true },
    refetchOnReconnect: (consulta) => !consulta.state.isInvalidated,
  });

  const metaGravacao = { silenciarErro: true, revalidarAoReabrir: [chave] };

  const atualizarListaLocal = (atualizar: (atuais: Restaurante[]) => Restaurante[]) => {
    const estavaInvalidada = cliente.getQueryState(chave)?.isInvalidated;
    cliente.setQueryData<Restaurante[]>(chave, (atuais) => atualizar(atuais ?? []));
    if (estavaInvalidada) {
      // Uma atualização local não confirma outras gravações que podem ter sido salvas.
      void cliente.invalidateQueries({ queryKey: chave, exact: true, refetchType: 'none' });
    }
  };

  const revalidarDetalheAoReabrir = (erro: unknown, { id }: { id: number }) => {
    if (gravacaoSemConfirmacao(erro)) {
      void cliente.invalidateQueries({
        queryKey: chavesRestaurantes.detalhe(id),
        exact: true,
        refetchType: 'none',
      });
    }
  };

  const criar = useMutation({
    mutationFn: (dados: DadosRestaurante) => criarRestaurante(dados),
    meta: metaGravacao,
    onSuccess: (restaurante) => {
      atualizarListaLocal((atuais) => [...atuais, restaurante]);
      notificar('Restaurante cadastrado.', 'sucesso');
    },
  });
  const atualizar = useMutation({
    mutationFn: ({ id, dados }: { id: number; dados: DadosRestaurante }) =>
      atualizarRestaurante(id, dados),
    meta: metaGravacao,
    onError: revalidarDetalheAoReabrir,
    onSuccess: async (restaurante) => {
      atualizarListaLocal((atuais) =>
        atuais.map((item) =>
          item.restauranteId === restaurante.restauranteId ? restaurante : item,
        ),
      );
      await cliente.invalidateQueries({
        queryKey: chavesRestaurantes.detalhe(restaurante.restauranteId),
      });
      notificar('Restaurante atualizado.', 'sucesso');
    },
  });
  const status = useMutation({
    mutationFn: ({ id, valor }: { id: number; valor: StatusRestaurante }) =>
      atualizarStatusRestaurante(id, valor),
    meta: metaGravacao,
    onError: revalidarDetalheAoReabrir,
    onSuccess: async (restaurante) => {
      // Atualiza o status no painel assim que a gravação é confirmada.
      atualizarListaLocal((atuais) =>
        atuais.some((item) => item.restauranteId === restaurante.restauranteId)
          ? atuais.map((item) =>
              item.restauranteId === restaurante.restauranteId ? restaurante : item,
            )
          : [...atuais, restaurante],
      );
      // A página pública do restaurante também mostra o status. `exact` preserva a consulta
      // de horários (chave filha), para não descartar edições de horário ainda não salvas.
      await cliente.invalidateQueries({
        queryKey: chavesRestaurantes.detalhe(restaurante.restauranteId),
        exact: true,
      });
      notificar('Status do restaurante atualizado.', 'sucesso');
    },
  });

  const excluir = useMutation({
    mutationFn: excluirRestaurante,
    meta: metaGravacao,
    onError: (erro, id) => {
      if (!gravacaoSemConfirmacao(erro)) return;
      void cliente.invalidateQueries({
        queryKey: chavesRestaurantes.detalhe(id),
        exact: true,
        refetchType: 'none',
      });
      void cliente.invalidateQueries({ queryKey: chavesBusca.todos, refetchType: 'none' });
    },
    onSuccess: async (_, id) => {
      // Remove o cartão de imediato e reconcilia a lista com o servidor em seguida.
      atualizarListaLocal((atuais) => atuais.filter((item) => item.restauranteId !== id));
      await Promise.all([
        cliente.invalidateQueries({ queryKey: chave, exact: true }),
        cliente.invalidateQueries({ queryKey: chavesRestaurantes.detalhe(id), exact: true }),
        cliente.invalidateQueries({ queryKey: chavesBusca.todos }),
      ]);
      notificar('Restaurante excluído.', 'sucesso');
    },
  });

  return { restaurantes, criar, atualizar, status, excluir };
}
