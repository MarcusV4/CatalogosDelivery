package br.upe.catalogosdelivery.checkoutmock.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Campos de {@code GET /api/restaurantes/{id}} (Restaurantes) usados no pedido. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record RestauranteDTO(Long restauranteId, String restauranteNome, Long taxaEntrega) {
}
