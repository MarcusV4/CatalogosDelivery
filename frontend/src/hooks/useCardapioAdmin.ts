import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNotificacao } from './useNotificacao';
import {
  alterarDisponibilidadeProduto,
  atualizarProduto,
  chavesCardapio,
  criarProduto,
  excluirProduto,
  listarCardapio,
  listarCategorias,
  type ProdutoCadastro,
} from '../services/cardapio';

/** Consultas e gravações do painel; gravações atualizam o cardápio selecionado. */
export function useCardapioAdmin(restauranteId: number) {
  const cliente = useQueryClient();
  const { notificar } = useNotificacao();
  const chaveCardapio = chavesCardapio.doRestaurante(restauranteId);
  const cardapio = useQuery({
    queryKey: chaveCardapio,
    queryFn: ({ signal }) => listarCardapio(restauranteId, signal),
    meta: { silenciarErro: true },
    refetchOnReconnect: (consulta) => !consulta.state.isInvalidated,
  });
  const categorias = useQuery({
    queryKey: chavesCardapio.categorias,
    queryFn: ({ signal }) => listarCategorias(signal),
    meta: { silenciarErro: true },
  });
  const atualizarLista = () =>
    cliente.invalidateQueries({ queryKey: chaveCardapio });

  const metaGravacao = { silenciarErro: true, revalidarAoReabrir: [chaveCardapio] };

  const criar = useMutation({
    mutationFn: (produto: ProdutoCadastro) => criarProduto(restauranteId, produto),
    meta: metaGravacao,
    onSuccess: async () => {
      await atualizarLista();
      notificar('Item cadastrado.', 'sucesso');
    },
  });
  const atualizar = useMutation({
    mutationFn: ({ id, produto }: { id: number; produto: ProdutoCadastro }) =>
      atualizarProduto(id, produto),
    meta: metaGravacao,
    onSuccess: async () => {
      await atualizarLista();
      notificar('Item atualizado.', 'sucesso');
    },
  });
  const disponibilidade = useMutation({
    mutationFn: ({ id, disponivel }: { id: number; disponivel: boolean }) =>
      alterarDisponibilidadeProduto(id, disponivel),
    meta: metaGravacao,
    onSuccess: async () => {
      await atualizarLista();
      notificar('Disponibilidade atualizada.', 'sucesso');
    },
  });
  const excluir = useMutation({
    mutationFn: (id: number) => excluirProduto(id),
    meta: metaGravacao,
    onSuccess: async () => {
      await atualizarLista();
      notificar('Item excluído.', 'sucesso');
    },
  });

  return { cardapio, categorias, criar, atualizar, disponibilidade, excluir };
}
