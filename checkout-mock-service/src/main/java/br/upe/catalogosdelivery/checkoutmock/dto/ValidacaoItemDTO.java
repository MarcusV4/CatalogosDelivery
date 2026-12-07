package br.upe.catalogosdelivery.checkoutmock.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Um item da resposta de {@code POST /api/produtos/validacao} (Cardápio). */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ValidacaoItemDTO(Long itemId, boolean existe, boolean disponivel, Long preco, Long restauranteId,
                               String nome) {
}
