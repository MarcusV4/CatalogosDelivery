import { describe, expect, it } from 'vitest';
import { dataDoPedido, ehIdDePedido, rotuloDoMetodo, rotuloDoStatusDoPedido } from './pedido';

describe('pedido', () => {
  it('aceita só UUID como id de pedido', () => {
    expect(ehIdDePedido('6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01')).toBe(true);
    expect(ehIdDePedido('6F1C2A9E-1B2D-4C3E-8F4A-5B6C7D8E9F01')).toBe(true);
    expect(ehIdDePedido('12')).toBe(false);
    expect(ehIdDePedido(undefined)).toBe(false);
  });

  it('traduz o status do Checkout', () => {
    expect(rotuloDoStatusDoPedido('pendente_pagamento')).toBe('Aguardando pagamento');
    expect(rotuloDoStatusDoPedido('pago')).toBe('Pago');
    expect(rotuloDoStatusDoPedido('em_preparo')).toBe('Em preparo');
    expect(rotuloDoStatusDoPedido('')).toBe('Sem status');
  });

  it('traduz o método de pagamento', () => {
    expect(rotuloDoMetodo('pix')).toBe('Pix');
    expect(rotuloDoMetodo('cartao_credito')).toBe('Cartão de crédito');
    expect(rotuloDoMetodo('boleto')).toBe('boleto');
  });

  it('formata a data do pedido em America/Recife e ignora data inválida', () => {
    expect(dataDoPedido('2026-12-07T20:10:25.123456Z')).toBe('07/12/2026 17:10');
    expect(dataDoPedido('ontem')).toBeNull();
    expect(dataDoPedido(undefined)).toBeNull();
  });
});
