package br.upe.catalogosdelivery.checkoutmock.integration;

import br.upe.catalogosdelivery.common.seguranca.UsuarioAutenticado;
import br.upe.catalogosdelivery.common.seguranca.ValidadorDeTokens;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Sobe o mock inteiro e substitui Cardápio e Restaurantes por servidores HTTP falsos: as chamadas
 * passam pelo ClienteHttp real (log, timeout e tradução de erros).
 */
@SpringBootTest(properties = "catalogo.servicos.timeout=2s")
@AutoConfigureMockMvc
class CheckoutApiIntegrationTest {

    private static final String TOKEN = "Bearer token-cliente";

    private static final ServicoFalso cardapio = new ServicoFalso();
    private static final ServicoFalso restaurantes = new ServicoFalso();

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private ValidadorDeTokens validadorDeTokens;

    /** Um cliente novo por teste: carrinhos e pedidos ficam em memória e o contexto é compartilhado. */
    private String cliente;

    @DynamicPropertySource
    static void apontarParaServicosFalsos(DynamicPropertyRegistry registry) {
        registry.add("catalogo.servicos.cardapio.url", cardapio::url);
        registry.add("catalogo.servicos.restaurantes.url", restaurantes::url);
    }

    @AfterAll
    static void pararServicosFalsos() {
        cardapio.parar();
        restaurantes.parar();
    }

    @BeforeEach
    void setUp() {
        cliente = UUID.randomUUID().toString();
        when(validadorDeTokens.validar("token-cliente")).thenReturn(new UsuarioAutenticado(cliente, "CLIENTE"));
        cardapio.responder("/api/produtos/101", 200, """
                {"id":101,"nome":"Pizza Margherita","preco":2590,"disponivel":true,"restauranteId":1,
                 "categoria":"PIZZA","adicionais":[]}""");
        cardapio.responder("/api/produtos/validacao", 200, """
                [{"itemId":101,"existe":true,"disponivel":true,"preco":2590,"restauranteId":1,
                  "nome":"Pizza Margherita"}]""");
        restaurantes.responder("/api/restaurantes/1/funcionamento", 200, """
                {"status":"ABERTO","abertoAgora":true,"diaSemana":"SEGUNDA","horarios":[],"pedidoMinimo":2000}""");
        restaurantes.responder("/api/restaurantes/1", 200, """
                {"restauranteId":1,"restauranteNome":"Pizzaria Exemplo","taxaEntrega":599,"abertoAgora":true}""");
    }

    private static MockHttpServletRequestBuilder comToken(MockHttpServletRequestBuilder requisicao) {
        return requisicao.header(HttpHeaders.AUTHORIZATION, TOKEN);
    }

    @Test
    void fazOPedidoDoCarrinhoAteAguardarOPagamento() throws Exception {
        mvc.perform(comToken(post("/carrinhos").param("idRestaurante", "1"))).andExpect(status().isCreated());
        mvc.perform(comToken(post("/carrinhos/itens")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idProduto\":101,\"quantidade\":2}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subtotal").value(5180));
        mvc.perform(comToken(put("/carrinhos/cupom")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"codigo\":\"PRIMEIRA\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.descontoCentavos").value(777))
                .andExpect(jsonPath("$.total").value(4403));

        String resposta = mvc.perform(comToken(post("/pedidos/checkout")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"metodo\":\"pix\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("pendente_pagamento"))
                .andExpect(jsonPath("$.valorTotalCentavos").value(4403 + 599))
                .andReturn().getResponse().getContentAsString();
        String pedido = resposta.replaceAll(".*\"pedidoId\":\"([^\"]+)\".*", "$1");

        mvc.perform(comToken(get("/pedidos/" + pedido)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cliente_id").value(cliente))
                .andExpect(jsonPath("$.restaurante_id").value("1"))
                .andExpect(jsonPath("$.valor_total_centavos").value(5002))
                .andExpect(jsonPath("$.taxa_entrega_centavos").value(599))
                .andExpect(jsonPath("$.itens[0].nomeProduto").value("Pizza Margherita"));
        mvc.perform(comToken(get("/carrinhos"))).andExpect(status().isNotFound());
    }

    @Test
    void produtoInexistenteNoCardapioResponde404() throws Exception {
        cardapio.responder("/api/produtos/999", 404, "{\"erro\":true,\"mensagem\":\"Produto 999 não encontrado.\"}");

        mvc.perform(comToken(post("/carrinhos").param("idRestaurante", "1")));
        mvc.perform(comToken(post("/carrinhos/itens")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idProduto\":999,\"quantidade\":1}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").value("Produto 999 não encontrado no Cardápio."));
    }

    @Test
    void restauranteForaDoArNoCheckoutResponde503() throws Exception {
        mvc.perform(comToken(post("/carrinhos").param("idRestaurante", "1")));
        mvc.perform(comToken(post("/carrinhos/itens")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"idProduto\":101,\"quantidade\":1}"));
        restaurantes.responder("/api/restaurantes/1/funcionamento", 500, "{}");

        mvc.perform(comToken(post("/pedidos/checkout")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"metodo\":\"pix\"}"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.mensagem").value(containsString("Restaurantes")));
    }

    @Test
    void documentaNoSwaggerO403DeContaQueNaoEhCliente() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/carrinhos'].get.responses['403']").exists())
                .andExpect(jsonPath("$.paths['/carrinhos'].get.responses['401']").exists())
                .andExpect(jsonPath("$.paths['/pedidos/checkout'].post.responses['403']").exists());
    }

    /** Servidor HTTP que responde por caminho exato; caminhos sem resposta configurada voltam 404. */
    private static final class ServicoFalso {
        private final HttpServer servidor;
        private final Map<String, Resposta> respostas = new ConcurrentHashMap<>();

        private record Resposta(int status, String corpo) {
        }

        ServicoFalso() {
            try {
                servidor = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
            servidor.createContext("/", troca -> {
                Resposta resposta = respostas.getOrDefault(troca.getRequestURI().getPath(), new Resposta(404, ""));
                byte[] bytes = resposta.corpo().getBytes(StandardCharsets.UTF_8);
                troca.getResponseHeaders().add("Content-Type", "application/json");
                troca.sendResponseHeaders(resposta.status(), bytes.length == 0 ? -1 : bytes.length);
                try (OutputStream saida = troca.getResponseBody()) {
                    saida.write(bytes);
                }
            });
            servidor.start();
        }

        String url() {
            return "http://" + servidor.getAddress().getHostString() + ":" + servidor.getAddress().getPort();
        }

        void responder(String caminho, int status, String corpo) {
            respostas.put(caminho, new Resposta(status, corpo));
        }

        void parar() {
            servidor.stop(0);
        }
    }
}
