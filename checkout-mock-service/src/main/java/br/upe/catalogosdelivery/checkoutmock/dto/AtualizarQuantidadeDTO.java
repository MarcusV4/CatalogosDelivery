package br.upe.catalogosdelivery.checkoutmock.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@Schema(description = "Nova quantidade de um item do carrinho")
public record AtualizarQuantidadeDTO(
        @Schema(description = "Quantidade, maior que zero", example = "3")
        @NotNull(message = "A quantidade é obrigatória.") @Positive(message = "A quantidade deve ser maior que zero.")
        Integer quantidade
) {
}
