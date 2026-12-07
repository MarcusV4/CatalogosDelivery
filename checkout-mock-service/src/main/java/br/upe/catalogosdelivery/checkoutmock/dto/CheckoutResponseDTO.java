package br.upe.catalogosdelivery.checkoutmock.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.UUID;

@Schema(description = "Pedido criado pelo checkout")
public record CheckoutResponseDTO(
        @Schema(description = "Id do pedido") UUID pedidoId,
        @Schema(description = "Status do pedido; no mock, sempre pendente_pagamento", example = "pendente_pagamento")
        String status,
        @Schema(description = "Total em centavos: subtotal - desconto + taxa de entrega", example = "5002")
        Long valorTotalCentavos
) {
}
