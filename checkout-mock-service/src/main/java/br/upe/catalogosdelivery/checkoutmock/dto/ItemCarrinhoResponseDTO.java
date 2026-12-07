package br.upe.catalogosdelivery.checkoutmock.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Item do carrinho, com o preço do Cardápio no momento em que foi adicionado")
public record ItemCarrinhoResponseDTO(
        @Schema(description = "Id do item no carrinho", example = "1") Long idItem,
        @Schema(description = "Id do produto no Cardápio", example = "101") Long idProduto,
        @Schema(description = "Nome do produto", example = "Pizza Margherita") String nomeProduto,
        @Schema(description = "Preço unitário em centavos", example = "2590") Long precoUnitarioCentavos,
        @Schema(description = "Quantidade", example = "2") Integer quantidade
) {
}
