import { formatarDataHora } from './data';

/** O id do pedido no Checkout é um UUID. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROTULOS_DE_STATUS: Record<string, string> = {
  pendente_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  cancelado: 'Cancelado',
};

/** Id de pedido válido na rota; outro valor vira "não encontrado" sem chamar o Checkout. */
export function ehIdDePedido(valor: string | undefined): valor is string {
  return valor !== undefined && UUID.test(valor);
}

/** `pendente_pagamento` → "Aguardando pagamento"; um status desconhecido aparece legível. */
export function rotuloDoStatusDoPedido(status: string): string {
  const conhecido = ROTULOS_DE_STATUS[status];
  if (conhecido) return conhecido;
  const texto = status.replace(/_/g, ' ').trim();
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : 'Sem status';
}

/** `pix` → "Pix", `cartao_credito` → "Cartão de crédito". */
export function rotuloDoMetodo(metodo: string): string {
  if (metodo === 'pix') return 'Pix';
  if (metodo === 'cartao_credito') return 'Cartão de crédito';
  return metodo;
}

/** Data e hora do pedido em America/Recife; `null` se o Checkout não mandou uma data válida. */
export function dataDoPedido(criadoEm: string | undefined): string | null {
  if (!criadoEm) return null;
  try {
    return formatarDataHora(criadoEm);
  } catch {
    return null;
  }
}
