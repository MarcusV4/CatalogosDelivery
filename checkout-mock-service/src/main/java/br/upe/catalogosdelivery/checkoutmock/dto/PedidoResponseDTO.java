package br.upe.catalogosdelivery.checkoutmock.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Pedido de {@code GET /pedidos/{id}}. Os cinco primeiros campos são os do Checkout (em snake_case,
 * como lá); os demais são extras do mock, para o front mostrar o resumo do pedido.
 */
@Schema(description = "Pedido do cliente")
public record PedidoResponseDTO(
        UUID id,
        @JsonProperty("cliente_id") String clienteId,
        @JsonProperty("restaurante_id") String restauranteId,
        @Schema(description = "Total em centavos, com a taxa de entrega", example = "5002")
        @JsonProperty("valor_total_centavos") Long valorTotalCentavos,
        @Schema(example = "pendente_pagamento") String status,
        @Schema(description = "Extra do mock: itens do pedido") List<ItemCarrinhoResponseDTO> itens,
        @Schema(description = "Extra do mock", example = "5180") @JsonProperty("subtotal_centavos") Long subtotalCentavos,
        @Schema(description = "Extra do mock", example = "777") @JsonProperty("desconto_centavos") Long descontoCentavos,
        @Schema(description = "Extra do mock", example = "599") @JsonProperty("taxa_entrega_centavos") Long taxaEntregaCentavos,
        @Schema(description = "Extra do mock", example = "PRIMEIRA") @JsonProperty("codigo_cupom") String codigoCupom,
        @Schema(description = "Extra do mock", example = "pix") String metodo,
        @Schema(description = "Extra do mock: criação, em UTC") @JsonProperty("criado_em") Instant criadoEm
) {
}
