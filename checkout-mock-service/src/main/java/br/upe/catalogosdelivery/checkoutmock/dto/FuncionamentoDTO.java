package br.upe.catalogosdelivery.checkoutmock.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Campos de {@code GET /api/restaurantes/{id}/funcionamento} (Restaurantes) usados no pedido. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record FuncionamentoDTO(boolean abertoAgora, Long pedidoMinimo) {
}
