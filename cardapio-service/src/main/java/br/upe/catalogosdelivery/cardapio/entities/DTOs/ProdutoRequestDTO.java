package br.upe.catalogosdelivery.cardapio.entities.DTOs;

import br.upe.catalogosdelivery.cardapio.entities.Enums.CategoriaProduto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

@Schema(description = "Dados completos de um produto")
public record ProdutoRequestDTO(
        @NotBlank
        @Size(max = ProdutoRequestDTO.TAMANHO_MAXIMO_NOME, message = ProdutoRequestDTO.MENSAGEM_NOME_LONGO)
        @Schema(description = "Nome do produto", example = "Pizza", maxLength = ProdutoRequestDTO.TAMANHO_MAXIMO_NOME)
        String nome,
        @Size(max = ProdutoRequestDTO.TAMANHO_MAXIMO_DESCRICAO, message = ProdutoRequestDTO.MENSAGEM_DESCRICAO_LONGA)
        @Schema(description = "Descrição do produto", maxLength = ProdutoRequestDTO.TAMANHO_MAXIMO_DESCRICAO)
        String descricao,
        @NotNull @PositiveOrZero
        @Schema(description = "Preço em centavos", example = "2590", minimum = "0") Long preco,
        @NotNull @Schema(description = "Disponibilidade do produto") Boolean disponivel,
        @Schema(description = "URL da imagem do produto") String urlImagem,
        @NotNull @Schema(description = "Categoria fixa do produto") CategoriaProduto categoria
) {
    /** Limites dos textos; o painel usa os mesmos valores nos campos. */
    public static final int TAMANHO_MAXIMO_NOME = 120;
    public static final String MENSAGEM_NOME_LONGO = "O nome do produto deve ter no máximo {max} caracteres.";
    public static final int TAMANHO_MAXIMO_DESCRICAO = 200;
    public static final String MENSAGEM_DESCRICAO_LONGA = "A descrição deve ter no máximo {max} caracteres.";
}
