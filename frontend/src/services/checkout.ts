import type { Sacola } from '../utils/sacola';
import { ApiError, requisitar } from './http';

/**
 * Rotas do contrato do Checkout (Equipe 3). Hoje quem responde é a simulação
 * `checkout-mock-service`, com uma URL para Carrinho e outra para Pedidos.
 * Todas exigem o token de uma conta `CLIENTE`. Valores em centavos.
 */

/** O front não pede dados de cartão: o pagamento é do Financeiro (Equipe 5). */
export const METODO_DE_PAGAMENTO = 'pix';

/** Status do pedido enquanto o Financeiro não confirma o pagamento. */
export const PEDIDO_PENDENTE_PAGAMENTO = 'pendente_pagamento';

/** Item do carrinho e do pedido, com o preço que o Checkout considerou. */
export interface ItemCheckout {
  idItem: number;
  idProduto: number;
  nomeProduto: string;
  precoUnitarioCentavos: number;
  quantidade: number;
}

/** Resposta das rotas `/carrinhos`. O `total` do carrinho não tem a taxa de entrega. */
export interface CarrinhoCheckout {
  idCarrinho: string;
  idUsuario: string;
  idRestaurante: number;
  dataCriacao: string;
  dataAtualizacao: string;
  codigoCupom: string | null;
  descontoCentavos: number;
  itens: ItemCheckout[];
  subtotal: number;
  total: number;
}

/** Resposta de `POST /pedidos/checkout`. */
export interface PedidoCriado {
  pedidoId: string;
  status: string;
  /** Subtotal − desconto + taxa de entrega. */
  valorTotalCentavos: number;
}

/**
 * Resposta de `GET /pedidos/{id}`, em snake_case como no Checkout. Os cinco primeiros campos são
 * os do contrato; os demais são extras da simulação, opcionais para o front continuar funcionando
 * com o Checkout real.
 */
export interface PedidoCheckout {
  id: string;
  cliente_id: string;
  restaurante_id: string;
  valor_total_centavos: number;
  status: string;
  itens?: ItemCheckout[];
  subtotal_centavos?: number;
  desconto_centavos?: number;
  taxa_entrega_centavos?: number;
  codigo_cupom?: string | null;
  metodo?: string;
  criado_em?: string;
}

export const chavesCheckout = {
  todos: ['checkout'] as const,
  pedido: (id: string) => [...chavesCheckout.todos, 'pedido', id] as const,
  /** Carrinho sincronizado para mostrar o desconto do cupom de uma sacola. */
  carrinho: (usuarioId: string, sacola: Sacola) =>
    [...chavesCheckout.todos, 'carrinho', usuarioId, assinaturaDaSacola(sacola)] as const,
};

const AUTENTICADO = { exigirAutenticacao: true } as const;

/** Carrinho do cliente; `null` quando ele ainda não tem um (404). */
export async function buscarCarrinho(signal?: AbortSignal): Promise<CarrinhoCheckout | null> {
  try {
    return await requisitar<CarrinhoCheckout>('carrinho', '/carrinhos', { ...AUTENTICADO, signal });
  } catch (erro) {
    if (erro instanceof ApiError && erro.ehNaoEncontrado) return null;
    throw erro;
  }
}

/** Cria o carrinho do restaurante; `409` se o cliente já tem um (o mock substitui um vazio). */
export function criarCarrinho(idRestaurante: number, signal?: AbortSignal) {
  return requisitar<CarrinhoCheckout>('carrinho', `/carrinhos?idRestaurante=${idRestaurante}`, {
    ...AUTENTICADO,
    metodo: 'POST',
    signal,
  });
}

/** Apaga o carrinho do cliente (itens e cupom). `204`, mesmo se ele não tiver um. */
export function excluirCarrinho(signal?: AbortSignal) {
  return requisitar<undefined>('carrinho', '/carrinhos', {
    ...AUTENTICADO,
    metodo: 'DELETE',
    signal,
  });
}

export function esvaziarCarrinho(signal?: AbortSignal) {
  return requisitar<CarrinhoCheckout>('carrinho', '/carrinhos/itens', {
    ...AUTENTICADO,
    metodo: 'DELETE',
    signal,
  });
}

/** O Checkout consulta o produto no Cardápio e guarda o nome e o preço atuais. */
export function adicionarAoCarrinho(idProduto: number, quantidade: number, signal?: AbortSignal) {
  return requisitar<CarrinhoCheckout>('carrinho', '/carrinhos/itens', {
    ...AUTENTICADO,
    metodo: 'POST',
    corpo: { idProduto, quantidade },
    signal,
  });
}

function removerCupom(signal?: AbortSignal) {
  return requisitar<CarrinhoCheckout>('carrinho', '/carrinhos/cupom', {
    ...AUTENTICADO,
    metodo: 'DELETE',
    signal,
  });
}

/** `400` com a mensagem do Checkout quando o cupom é inválido ou expirou. */
export function aplicarCupom(codigo: string, signal?: AbortSignal) {
  return requisitar<CarrinhoCheckout>('carrinho', '/carrinhos/cupom', {
    ...AUTENTICADO,
    metodo: 'PUT',
    corpo: { codigo },
    signal,
  });
}

/**
 * Reaproveita o carrinho do mesmo restaurante e sincroniza os itens e o cupom da sacola.
 * As sincronizações desta aba rodam em fila, para uma não misturar os itens de outra.
 */
export function sincronizarCarrinho(
  sacola: Sacola,
  signal?: AbortSignal,
): Promise<CarrinhoCheckout> {
  return emSequencia(() => copiarSacola(sacola, signal));
}

/** Fecha o pedido a partir do carrinho. O Checkout simulado apaga o carrinho depois. */
export function realizarCheckout(signal?: AbortSignal): Promise<PedidoCriado> {
  return requisitar<PedidoCriado>('pedidos', '/pedidos/checkout', {
    ...AUTENTICADO,
    metodo: 'POST',
    corpo: { metodo: METODO_DE_PAGAMENTO },
    signal,
  });
}

/** Sincroniza a sacola e fecha o pedido, sem outra sincronização no meio. */
export function finalizarPedido(sacola: Sacola): Promise<PedidoCriado> {
  return emSequencia(async () => {
    await copiarSacola(sacola);
    return realizarCheckout();
  });
}

/** Pedido do cliente: `404` se não existir (a simulação perde os pedidos ao reiniciar), `403` se for de outro. */
export function buscarPedido(id: string, signal?: AbortSignal): Promise<PedidoCheckout> {
  return requisitar<PedidoCheckout>('pedidos', `/pedidos/${encodeURIComponent(id)}`, {
    ...AUTENTICADO,
    signal,
  });
}

let fila: Promise<unknown> = Promise.resolve();

/** Roda `tarefa` depois da anterior, mesmo que ela tenha falhado. */
function emSequencia<T>(tarefa: () => Promise<T>): Promise<T> {
  const resultado = fila.then(tarefa, tarefa);
  fila = resultado.catch(() => undefined);
  return resultado;
}

async function copiarSacola(sacola: Sacola, signal?: AbortSignal): Promise<CarrinhoCheckout> {
  // Uma consulta cancelada enquanto esperava na fila não chega a chamar o Checkout.
  signal?.throwIfAborted();
  const atual = await buscarCarrinho(signal);
  let carrinho = await carrinhoVazioDoRestaurante(atual, sacola.restaurante.id, signal);
  if (carrinho.codigoCupom && carrinho.codigoCupom !== sacola.cupom) {
    carrinho = await removerCupom(signal);
  }
  for (const item of sacola.itens) {
    carrinho = await adicionarAoCarrinho(item.idProduto, item.quantidade, signal);
  }
  if (sacola.cupom) {
    carrinho = await aplicarCupom(sacola.cupom, signal);
  }
  return carrinho;
}

/**
 * Esvazia e reaproveita o carrinho do mesmo restaurante. O de outro restaurante é apagado antes de
 * criar o novo, porque o Checkout responde `409` à criação quando o cliente já tem carrinho.
 */
async function carrinhoVazioDoRestaurante(
  atual: CarrinhoCheckout | null,
  idRestaurante: number,
  signal?: AbortSignal,
): Promise<CarrinhoCheckout> {
  if (atual?.idRestaurante === idRestaurante) {
    return atual.itens.length > 0 ? esvaziarCarrinho(signal) : atual;
  }
  if (atual) await excluirCarrinho(signal);
  return criarCarrinho(idRestaurante, signal);
}

/** Restaurante, itens e cupom da sacola: muda quando o carrinho precisa ser sincronizado de novo. */
function assinaturaDaSacola(sacola: Sacola): string {
  const itens = sacola.itens.map((item) => `${item.idProduto}x${item.quantidade}`).join(',');
  return `${sacola.restaurante.id}|${itens}|${sacola.cupom ?? ''}`;
}
