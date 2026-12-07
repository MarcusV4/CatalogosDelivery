package br.upe.catalogosdelivery.common.logs;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Converte o nome dos nossos serviços no id enviado em {@value LogRequisicoesFilter#CABECALHO_ORIGEM}
 * e de volta. O id só tem ASCII: o cliente HTTP envia o cabeçalho em UTF-8 e o Tomcat o lê como
 * ISO-8859-1, então "Cardápio" chegaria como "CardÃ¡pio".
 */
public final class IdentificadorServico {

    private static final Map<String, String> NOMES_POR_ID = Stream.of("Restaurantes", "Cardápio", "Busca", "Checkout simulado")
            .collect(Collectors.toUnmodifiableMap(IdentificadorServico::idDe, Function.identity()));

    private IdentificadorServico() {
    }

    /** {@code Cardápio} → {@code cardapio}: minúsculas, sem acentos, só letras, números e hífens. */
    public static String idDe(String nome) {
        return Normalizer.normalize(nome, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-");
    }

    /** {@code cardapio} → {@code Cardápio}; um id desconhecido volta como veio. */
    static String nomeDe(String id) {
        return NOMES_POR_ID.getOrDefault(id, id);
    }
}
