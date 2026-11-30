package br.upe.catalogosdelivery.common.logs;

import br.upe.catalogosdelivery.common.http.ClienteHttp;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Import;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Map;

import static org.awaitility.Awaitility.await;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * O cabeçalho de origem passa por uma conexão HTTP real ({@code ClienteHttp} → Tomcat): os testes
 * com mock não mostram problemas de codificação, como o acento de "Cardápio".
 */
@SpringBootTest(classes = OrigemEntreServicosHttpTest.Aplicacao.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "catalogo.servico.nome=Restaurantes")
@ExtendWith(OutputCaptureExtension.class)
class OrigemEntreServicosHttpTest {

    private static final Duration LIMITE = Duration.ofSeconds(5);

    @SpringBootConfiguration
    @EnableAutoConfiguration
    @Import({LogRequisicoesFilter.class, ControllerDeTeste.class})
    static class Aplicacao {
    }

    @RestController
    static class ControllerDeTeste {
        @GetMapping("/api/restaurantes/{id}")
        Map<String, Long> buscar(@PathVariable Long id) {
            return Map.of("restauranteId", id);
        }
    }

    @Value("${local.server.port}")
    private int porta;

    @ParameterizedTest
    @ValueSource(strings = {"Cardápio", "Busca", "Restaurantes"})
    void logMostraONomeCorretoDeQuemChamou(String origem, CapturedOutput saida) {
        ClienteHttp cliente = ClienteHttp.criar(origem, "Restaurantes", "http://localhost:" + porta, LIMITE);

        cliente.get("/api/restaurantes/{id}", Map.class, "não encontrado", 10);

        // A resposta pode chegar ao cliente antes de o filtro gravar a linha.
        await().atMost(LIMITE).untilAsserted(() -> assertTrue(saida.getOut().matches(
                "(?s).*\\[Restaurantes] <= GET /api/restaurantes/10 -> 200 em \\d+ ms \\(origem: " + origem + "\\).*"),
                saida.getOut()));
    }
}
