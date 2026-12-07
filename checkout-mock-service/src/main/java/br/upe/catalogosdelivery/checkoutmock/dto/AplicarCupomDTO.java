package br.upe.catalogosdelivery.checkoutmock.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

@Schema(description = "Cupom a aplicar no carrinho")
public record AplicarCupomDTO(
        @Schema(description = "Código do cupom (PRIMEIRA ou ZEPPEL10 no mock)", example = "PRIMEIRA")
        @NotBlank(message = "O código do cupom é obrigatório.")
        String codigo
) {
}
