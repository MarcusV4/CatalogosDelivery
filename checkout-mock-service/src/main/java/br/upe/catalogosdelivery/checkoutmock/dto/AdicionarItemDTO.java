package br.upe.catalogosdelivery.checkoutmock.dto;

import br.upe.catalogosdelivery.checkoutmock.entities.Carrinho;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@Schema(description = "Item a adicionar ao carrinho (mesmo corpo do Checkout)")
public record AdicionarItemDTO(
        @Schema(description = "Id do produto no Cardápio", example = "101")
        @NotNull(message = "O ID do produto é obrigatório.") @Positive(message = "O ID do produto deve ser positivo.")
        Long idProduto,
        @Schema(description = "Quantidade, de 1 a 99", example = "2")
        @NotNull(message = "A quantidade é obrigatória.") @Positive(message = "A quantidade deve ser maior que zero.")
        @Max(value = Carrinho.QUANTIDADE_MAXIMA_POR_ITEM, message = "A quantidade deve ser no máximo {value}.")
        Integer quantidade
) {
}
