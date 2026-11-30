package br.upe.catalogosdelivery.common.logs;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Registra cada requisição recebida pelo serviço: método, rota, status, tempo e origem. Junto com
 * o log das chamadas de saída ({@code ClienteHttp}), é a prova das integrações no terminal:
 * <pre>
 * [Restaurantes] <= GET /api/restaurantes/10 -> 200 em 12 ms (origem: Cardápio)
 * </pre>
 * A origem é o cabeçalho {@value #CABECALHO_ORIGEM}, enviado pelos nossos serviços; sem ele, o
 * {@code User-Agent} (Postman, navegador, outro serviço da turma) e o IP de quem chamou.
 * Healthcheck, Swagger e preflight de CORS ficam de fora para não poluir o log.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LogRequisicoesFilter extends OncePerRequestFilter {

    /** Id, sem acentos, do serviço do Catálogo que fez a chamada (ex.: {@code cardapio}). */
    public static final String CABECALHO_ORIGEM = "X-Origem-Servico";

    private static final Logger log = LoggerFactory.getLogger(LogRequisicoesFilter.class);
    private static final List<String> ROTAS_IGNORADAS = List.of("/actuator", "/swagger-ui", "/v3/api-docs", "/favicon.ico");
    private static final int TAMANHO_MAXIMO_ORIGEM = 60;

    private final String servico;

    public LogRequisicoesFilter(@Value("${catalogo.servico.nome:${spring.application.name:catalogo}}") String servico) {
        this.servico = servico;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String rota = request.getRequestURI();
        return HttpMethod.OPTIONS.matches(request.getMethod()) || ROTAS_IGNORADAS.stream().anyMatch(rota::startsWith);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long inicio = System.currentTimeMillis();
        boolean falhou = true;
        try {
            chain.doFilter(request, response);
            falhou = false;
        } finally {
            // Exceção que escapou de todos os handlers vira 500 no contêiner, mesmo com o status ainda em 200.
            int status = falhou ? HttpServletResponse.SC_INTERNAL_SERVER_ERROR : response.getStatus();
            registrar(request, status, System.currentTimeMillis() - inicio);
        }
    }

    private void registrar(HttpServletRequest request, int status, long duracaoMs) {
        String rota = request.getQueryString() == null
                ? request.getRequestURI()
                : request.getRequestURI() + "?" + request.getQueryString();
        String mensagem = "[{}] <= {} {} -> {} em {} ms (origem: {})";
        Object[] argumentos = {servico, request.getMethod(), rota, status, duracaoMs, origem(request)};
        if (status >= 500) {
            log.warn(mensagem, argumentos);
        } else {
            log.info(mensagem, argumentos);
        }
    }

    static String origem(HttpServletRequest request) {
        String servicoOrigem = request.getHeader(CABECALHO_ORIGEM);
        if (servicoOrigem != null && !servicoOrigem.isBlank()) {
            return limitar(IdentificadorServico.nomeDe(servicoOrigem.strip()));
        }
        String agente = request.getHeader(HttpHeaders.USER_AGENT);
        String cliente = agente == null || agente.isBlank() ? "desconhecida" : resumirAgente(agente);
        return cliente + ", " + request.getRemoteAddr();
    }

    /** "PostmanRuntime/7.43.0" fica como está; navegadores viram "navegador". */
    private static String resumirAgente(String agente) {
        if (agente.startsWith("Mozilla/")) {
            return "navegador";
        }
        int espaco = agente.indexOf(' ');
        return limitar(espaco > 0 ? agente.substring(0, espaco) : agente);
    }

    /** O cabeçalho vem de fora: corta o tamanho e tira quebras de linha (evita forjar linhas no log). */
    private static String limitar(String valor) {
        String limpo = valor.replaceAll("[\\r\\n\\t]", "_");
        return limpo.length() > TAMANHO_MAXIMO_ORIGEM ? limpo.substring(0, TAMANHO_MAXIMO_ORIGEM) + "…" : limpo;
    }
}
