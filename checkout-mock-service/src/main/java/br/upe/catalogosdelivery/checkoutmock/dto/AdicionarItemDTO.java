package br.upe.catalogosdelivery.checkoutmock.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@Schema(description = "Item a adicionar ao carrinho (mesmo corpo do Checkout)")
public record AdicionarItemDTO(
        @Schema(description = "Id do produto no Cardápio", example = "101")
        @NotNull(message = "O ID do produto é obrigatório.") @Positive(message = "O ID do produto deve ser positivo.")
        Long idProduto,
        @Schema(description = "Quantidade, maior que zero", example = "2")
        @NotNull(message = "A quantidade é obrigatória.") @Positive(message = "A quantidade deve ser maior que zero.")
        Integer quantidade
) {
}
