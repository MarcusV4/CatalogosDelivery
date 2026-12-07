package br.upe.catalogosdelivery.common.web;

/**
 * Rotas da API de um serviço, onde valem o CORS e a autenticação. O padrão é {@value #PADRAO};
 * um serviço com outro prefixo define {@code catalogo.api.rotas} (lista separada por vírgula),
 * como o mock do Checkout, que segue as rotas da Equipe 3 ({@code /carrinhos/**} e {@code /pedidos/**}).
 */
public final class RotasDaApi {

    public static final String PROPRIEDADE = "catalogo.api.rotas";
    public static final String PADRAO = "/api/**";

    /** Expressão para {@code @Value}: o Spring converte a lista separada por vírgula em {@code String[]}. */
    public static final String VALOR = "${" + PROPRIEDADE + ":" + PADRAO + "}";

    private RotasDaApi() {
    }
}
