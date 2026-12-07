package br.upe.catalogosdelivery.checkoutmock.dto;

import java.util.List;

/** Corpo de {@code POST /api/produtos/validacao} (Cardápio). */
public record ValidacaoItensDTO(Long restauranteId, List<Item> itens) {

    public record Item(Long itemId, Integer quantidade) {
    }
}
