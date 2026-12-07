package br.upe.catalogosdelivery.checkoutmock.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

/**
 * Corpo de {@code POST /pedidos/checkout}, igual ao do Checkout. O mock não processa pagamento:
 * os dados do cartão são aceitos pelo contrato, mas não são lidos nem guardados.
 */
@Schema(description = "Fechamento do pedido a partir do carrinho")
public record CheckoutRequestDTO(
        @Schema(description = "Forma de pagamento: pix ou cartao_credito", example = "pix")
        @NotBlank(message = "Informe o método de pagamento (pix ou cartao_credito).")
        String metodo,
        @Schema(description = "Dados do cartão, obrigatórios com cartao_credito; o mock não os usa")
        Cartao cartao
) {

    public record Cartao(String numero, String titular, String validade, String cvv) {
    }
}
