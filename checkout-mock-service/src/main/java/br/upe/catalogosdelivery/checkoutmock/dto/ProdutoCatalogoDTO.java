package br.upe.catalogosdelivery.checkoutmock.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Campos de {@code GET /api/produtos/{id}} (Cardápio) usados pelo carrinho, como no Checkout real. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ProdutoCatalogoDTO(Long id, String nome, Long preco, Boolean disponivel, Long restauranteId) {
}
