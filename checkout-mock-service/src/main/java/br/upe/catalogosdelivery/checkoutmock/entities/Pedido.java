package br.upe.catalogosdelivery.checkoutmock.entities;

import br.upe.catalogosdelivery.checkoutmock.entities.Enums.CupomSimulado;
import br.upe.catalogosdelivery.checkoutmock.entities.Enums.MetodoPagamento;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Pedido criado pelo checkout. O mock não cobra: o pedido fica {@value #PENDENTE_PAGAMENTO}, como no
 * Checkout real quando o Financeiro não responde.
 *
 * @param subtotalCentavos soma dos itens pelos preços atuais do Cardápio
 * @param totalCentavos    subtotal - desconto + taxa de entrega, como no protótipo
 */
public record Pedido(
        UUID id,
        UUID clienteId,
        long restauranteId,
        List<ItemPedido> itens,
        long subtotalCentavos,
        long descontoCentavos,
        long taxaEntregaCentavos,
        long totalCentavos,
        CupomSimulado cupom,
        MetodoPagamento metodo,
        String status,
        Instant criadoEm
) {

    public static final String PENDENTE_PAGAMENTO = "pendente_pagamento";
}
