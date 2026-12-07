package br.upe.catalogosdelivery.checkoutmock.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Schema(description = "Carrinho do cliente, nos mesmos campos do Checkout")
public record CarrinhoResponseDTO(
        @Schema(description = "Id do carrinho") UUID idCarrinho,
        @Schema(description = "Conta do cliente (sub do token)") UUID idUsuario,
        @Schema(description = "Restaurante do carrinho", example = "10") Long idRestaurante,
        @Schema(description = "Criação, em UTC") Instant dataCriacao,
        @Schema(description = "Última alteração, em UTC") Instant dataAtualizacao,
        @Schema(description = "Cupom aplicado; nulo sem cupom", example = "PRIMEIRA") String codigoCupom,
        @Schema(description = "Desconto do cupom em centavos", example = "777") Long descontoCentavos,
        List<ItemCarrinhoResponseDTO> itens,
        @Schema(description = "Soma dos itens em centavos", example = "5180") Long subtotal,
        @Schema(description = "Subtotal menos o desconto, em centavos (sem a taxa de entrega)", example = "4403") Long total
) {
}
