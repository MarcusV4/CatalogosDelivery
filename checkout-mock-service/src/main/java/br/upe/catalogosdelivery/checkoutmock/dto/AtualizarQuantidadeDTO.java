package br.upe.catalogosdelivery.checkoutmock.dto;

import br.upe.catalogosdelivery.checkoutmock.entities.Carrinho;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@Schema(description = "Nova quantidade de um item do carrinho")
public record AtualizarQuantidadeDTO(
        @Schema(description = "Quantidade, de 1 a 99", example = "3")
        @NotNull(message = "A quantidade é obrigatória.") @Positive(message = "A quantidade deve ser maior que zero.")
        @Max(value = Carrinho.QUANTIDADE_MAXIMA_POR_ITEM, message = "A quantidade deve ser no máximo {value}.")
        Integer quantidade
) {
}
