import type { Restaurante } from '../services/restaurantes';

/**
 * Sacola do cliente, montada no front antes do login. Tudo aqui é puro: o `SacolaProvider` guarda o
 * resultado no `sessionStorage` e o Checkout só recebe a sacola ao aplicar o cupom ou ao finalizar.
 * Valores monetários em centavos.
 */

/** Limite do Checkout simulado por produto (`400` acima disso). */
export const QUANTIDADE_MAXIMA_POR_ITEM = 99;

/** Chave no `sessionStorage`: a sacola sobrevive ao redirecionamento do login e ao recarregar. */
export const CHAVE_SACOLA = 'catalogo.sacola';

export interface ItemSacola {
  idProduto: number;
  nome: string;
  /** Preço no momento em que o item entrou na sacola; o Checkout confere o atual ao fechar. */
  precoCentavos: number;
  quantidade: number;
}

/** O que a sacola precisa do restaurante para mostrar o resumo sem consultar o back. */
export interface RestauranteSacola {
  id: number;
  nome: string;
  taxaEntregaCentavos: number;
  pedidoMinimoCentavos: number | null;
}

/** Uma sacola é sempre de um restaurante só. Sem itens, não há sacola (`null`). */
export interface Sacola {
  restaurante: RestauranteSacola;
  itens: ItemSacola[];
  /** Código do cupom já aceito pelo Checkout; `null` sem cupom. */
  cupom: string | null;
}

/** Os campos do restaurante que a sacola guarda. */
export function restauranteDaSacola(restaurante: Restaurante): RestauranteSacola {
  return {
    id: restaurante.restauranteId,
    nome: restaurante.restauranteNome,
    taxaEntregaCentavos: restaurante.taxaEntrega,
    pedidoMinimoCentavos: restaurante.pedidoMinimo,
  };
}

export interface ProdutoSacola {
  id: number;
  nome: string;
  preco: number;
}

/** Armazenamento mínimo usado (o `sessionStorage` do navegador nos testes é trocado por um falso). */
export type ArmazenamentoSacola = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** A sacola tem itens de outro restaurante? Nesse caso, adicionar pede para começar uma nova. */
export function ehDeOutroRestaurante(sacola: Sacola | null, restauranteId: number): boolean {
  return sacola !== null && sacola.restaurante.id !== restauranteId;
}

/**
 * Soma `quantidade` ao produto (até {@link QUANTIDADE_MAXIMA_POR_ITEM}). Com uma sacola de outro
 * restaurante, começa uma nova: quem chama pergunta antes ({@link ehDeOutroRestaurante}).
 * Os dados do restaurante são renovados, porque a taxa e o mínimo podem ter mudado.
 */
export function adicionarItem(
  sacola: Sacola | null,
  restaurante: RestauranteSacola,
  produto: ProdutoSacola,
  quantidade = 1,
): Sacola {
  const base =
    sacola && !ehDeOutroRestaurante(sacola, restaurante.id)
      ? sacola
      : { restaurante, itens: [], cupom: null };
  const existente = base.itens.find((item) => item.idProduto === produto.id);
  const itens = existente
    ? base.itens.map((item) =>
        item === existente
          ? { ...item, quantidade: limitarQuantidade(item.quantidade + quantidade) }
          : item,
      )
    : [
        ...base.itens,
        {
          idProduto: produto.id,
          nome: produto.nome,
          precoCentavos: produto.preco,
          quantidade: limitarQuantidade(quantidade),
        },
      ];
  return { ...base, restaurante, itens };
}

/** Troca a quantidade de um produto; zero ou menos remove. Sem itens, a sacola deixa de existir. */
export function alterarQuantidade(
  sacola: Sacola | null,
  idProduto: number,
  quantidade: number,
): Sacola | null {
  if (!sacola) return null;
  const itens =
    quantidade <= 0
      ? sacola.itens.filter((item) => item.idProduto !== idProduto)
      : sacola.itens.map((item) =>
          item.idProduto === idProduto
            ? { ...item, quantidade: limitarQuantidade(quantidade) }
            : item,
        );
  return itens.length === 0 ? null : { ...sacola, itens };
}

export function removerItem(sacola: Sacola | null, idProduto: number): Sacola | null {
  return alterarQuantidade(sacola, idProduto, 0);
}

/** Guarda o cupom aceito pelo Checkout (`null` remove). */
export function definirCupom(sacola: Sacola | null, cupom: string | null): Sacola | null {
  return sacola ? { ...sacola, cupom: cupom ? normalizarCupom(cupom) : null } : null;
}

/** Como o Checkout simulado: sem espaços nas pontas e em maiúsculas. */
export function normalizarCupom(codigo: string): string {
  return codigo.trim().toUpperCase();
}

/** Quantidade do produto na sacola, se ela for do restaurante informado. */
export function quantidadeDoProduto(
  sacola: Sacola | null,
  restauranteId: number,
  idProduto: number,
): number {
  if (!sacola || ehDeOutroRestaurante(sacola, restauranteId)) return 0;
  return sacola.itens.find((item) => item.idProduto === idProduto)?.quantidade ?? 0;
}

/** Unidades na sacola (o contador da Navbar). */
export function totalDeItens(sacola: Sacola | null): number {
  return sacola?.itens.reduce((soma, item) => soma + item.quantidade, 0) ?? 0;
}

/** Nome do link da sacola na Navbar ("Sacola, 3 itens"): o número também é lido pelo leitor de tela. */
export function rotuloDaSacola(itens: number): string {
  if (itens === 0) return 'Sacola';
  return `Sacola, ${itens} ${itens === 1 ? 'item' : 'itens'}`;
}

export function subtotalCentavos(sacola: Sacola | null): number {
  return sacola?.itens.reduce((soma, item) => soma + item.precoCentavos * item.quantidade, 0) ?? 0;
}

/**
 * Quanto falta para o pedido mínimo (0 se já chegou ou se não há mínimo). Como no Checkout, o
 * mínimo vale para o subtotal dos itens, antes do desconto e sem a taxa de entrega.
 */
export function faltaParaOMinimo(subtotal: number, pedidoMinimo: number | null): number {
  return pedidoMinimo === null ? 0 : Math.max(0, pedidoMinimo - subtotal);
}

/** Total do pedido, como no protótipo e no Checkout simulado: subtotal − desconto + taxa. */
export function totalDoPedido(subtotal: number, desconto: number, taxaEntrega: number): number {
  return Math.max(0, subtotal - desconto) + taxaEntrega;
}

/** Lê a sacola guardada; dado ausente, corrompido ou de outro formato vira `null`. */
export function lerSacola(armazenamento: ArmazenamentoSacola): Sacola | null {
  let valor: unknown;
  try {
    const texto = armazenamento.getItem(CHAVE_SACOLA);
    if (!texto) return null;
    valor = JSON.parse(texto);
  } catch {
    return null;
  }
  return ehSacola(valor) ? valor : null;
}

/** Grava a sacola (ou apaga, com `null`). Falhas do armazenamento (cota, modo privado) são ignoradas. */
export function salvarSacola(armazenamento: ArmazenamentoSacola, sacola: Sacola | null): void {
  try {
    if (sacola) armazenamento.setItem(CHAVE_SACOLA, JSON.stringify(sacola));
    else armazenamento.removeItem(CHAVE_SACOLA);
  } catch {
    // Sem armazenamento, a sacola continua na memória até a página recarregar.
  }
}

function limitarQuantidade(quantidade: number): number {
  return Math.min(Math.max(Math.trunc(quantidade), 1), QUANTIDADE_MAXIMA_POR_ITEM);
}

function ehCentavos(valor: unknown): valor is number {
  return Number.isSafeInteger(valor) && (valor as number) >= 0;
}

function ehIdPositivo(valor: unknown): valor is number {
  return Number.isSafeInteger(valor) && (valor as number) > 0;
}

function ehItem(valor: unknown): valor is ItemSacola {
  if (typeof valor !== 'object' || valor === null) return false;
  const item = valor as Partial<ItemSacola>;
  return (
    ehIdPositivo(item.idProduto) &&
    typeof item.nome === 'string' &&
    ehCentavos(item.precoCentavos) &&
    ehIdPositivo(item.quantidade) &&
    item.quantidade <= QUANTIDADE_MAXIMA_POR_ITEM
  );
}

function ehSacola(valor: unknown): valor is Sacola {
  if (typeof valor !== 'object' || valor === null) return false;
  const { restaurante, itens, cupom } = valor as Partial<Sacola>;
  return (
    typeof restaurante === 'object' &&
    restaurante !== null &&
    ehIdPositivo(restaurante.id) &&
    typeof restaurante.nome === 'string' &&
    ehCentavos(restaurante.taxaEntregaCentavos) &&
    (restaurante.pedidoMinimoCentavos === null || ehCentavos(restaurante.pedidoMinimoCentavos)) &&
    Array.isArray(itens) &&
    itens.length > 0 &&
    itens.every(ehItem) &&
    (cupom === null || typeof cupom === 'string')
  );
}
