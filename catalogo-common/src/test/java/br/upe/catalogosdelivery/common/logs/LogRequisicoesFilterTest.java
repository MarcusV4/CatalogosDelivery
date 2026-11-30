package br.upe.catalogosdelivery.common.logs;

import jakarta.servlet.ServletException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.io.IOException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@ExtendWith(OutputCaptureExtension.class)
class LogRequisicoesFilterTest {

    private final LogRequisicoesFilter filtro = new LogRequisicoesFilter("Restaurantes");

    @Test
    void registraMetodoRotaStatusTempoEOServicoDeOrigem(CapturedOutput saida) throws Exception {
        MockHttpServletRequest requisicao = new MockHttpServletRequest("GET", "/api/restaurantes/10");
        requisicao.setQueryString("detalhe=true");
        requisicao.addHeader(LogRequisicoesFilter.CABECALHO_ORIGEM, "cardapio");
        MockHttpServletResponse resposta = new MockHttpServletResponse();
        resposta.setStatus(404);

        filtro.doFilter(requisicao, resposta, new MockFilterChain());

        assertTrue(saida.getOut().matches("(?s).*\\[Restaurantes] <= GET /api/restaurantes/10\\?detalhe=true -> 404 em \\d+ ms \\(origem: Cardápio\\).*"),
                saida.getOut());
    }

    @Test
    void origemDesconhecidaNoCabecalhoApareceComoVeio() {
        MockHttpServletRequest requisicao = new MockHttpServletRequest("GET", "/api/restaurantes");
        requisicao.addHeader(LogRequisicoesFilter.CABECALHO_ORIGEM, "outro-servico");

        assertEquals("outro-servico", LogRequisicoesFilter.origem(requisicao));
    }

    @Test
    void semCabecalhoUsaOUserAgentEOIp() {
        MockHttpServletRequest requisicao = new MockHttpServletRequest("POST", "/api/produtos/validacao");
        requisicao.addHeader("User-Agent", "PostmanRuntime/7.43.0");
        requisicao.setRemoteAddr("172.18.0.1");

        assertEquals("PostmanRuntime/7.43.0, 172.18.0.1", LogRequisicoesFilter.origem(requisicao));
    }

    @Test
    void navegadorEOrigemDesconhecidaFicamLegiveis() {
        MockHttpServletRequest navegador = new MockHttpServletRequest("GET", "/api/restaurantes");
        navegador.addHeader("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0");
        navegador.setRemoteAddr("172.18.0.1");
        MockHttpServletRequest semNada = new MockHttpServletRequest("GET", "/api/restaurantes");
        semNada.setRemoteAddr("10.0.0.5");

        assertEquals("navegador, 172.18.0.1", LogRequisicoesFilter.origem(navegador));
        assertEquals("desconhecida, 10.0.0.5", LogRequisicoesFilter.origem(semNada));
    }

    @Test
    void cabecalhoDeOrigemNaoForjaLinhasNoLog() {
        MockHttpServletRequest requisicao = new MockHttpServletRequest("GET", "/api/restaurantes");
        requisicao.addHeader(LogRequisicoesFilter.CABECALHO_ORIGEM, "Busca\n[Restaurantes] linha falsa " + "x".repeat(100));

        String origem = LogRequisicoesFilter.origem(requisicao);

        assertFalse(origem.contains("\n"));
        assertTrue(origem.length() <= 61, origem);
    }

    @Test
    void excecaoQueEscapaDosHandlersApareceComo500(CapturedOutput saida) {
        MockHttpServletRequest requisicao = new MockHttpServletRequest("GET", "/api/restaurantes");
        MockFilterChain cadeiaQueFalha = new MockFilterChain() {
            @Override
            public void doFilter(jakarta.servlet.ServletRequest req, jakarta.servlet.ServletResponse res)
                    throws IOException, ServletException {
                throw new ServletException("falha inesperada");
            }
        };

        assertThrows(ServletException.class,
                () -> filtro.doFilter(requisicao, new MockHttpServletResponse(), cadeiaQueFalha));
        assertTrue(saida.getOut().contains("[Restaurantes] <= GET /api/restaurantes -> 500"), saida.getOut());
    }

    @Test
    void ignoraHealthcheckSwaggerEPreflight(CapturedOutput saida) throws Exception {
        for (MockHttpServletRequest requisicao : new MockHttpServletRequest[]{
                new MockHttpServletRequest("GET", "/actuator/health"),
                new MockHttpServletRequest("GET", "/swagger-ui/index.html"),
                new MockHttpServletRequest("GET", "/v3/api-docs"),
                new MockHttpServletRequest("OPTIONS", "/api/restaurantes")}) {
            filtro.doFilter(requisicao, new MockHttpServletResponse(), new MockFilterChain());
        }

        assertFalse(saida.getOut().contains("<="), saida.getOut());
    }
}
