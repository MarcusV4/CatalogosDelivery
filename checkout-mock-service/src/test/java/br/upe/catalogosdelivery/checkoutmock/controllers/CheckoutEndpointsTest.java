package br.upe.catalogosdelivery.checkoutmock.controllers;

import br.upe.catalogosdelivery.checkoutmock.dto.AdicionarItemDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CarrinhoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CheckoutResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.services.CarrinhoService;
import br.upe.catalogosdelivery.checkoutmock.services.PedidoService;
import br.upe.catalogosdelivery.common.excecoes.AcessoNegadoException;
import br.upe.catalogosdelivery.common.excecoes.GlobalExceptionHandler;
import br.upe.catalogosdelivery.common.excecoes.RecursoNaoEncontradoException;
import br.upe.catalogosdelivery.common.seguranca.IdentidadeConfig;
import br.upe.catalogosdelivery.common.seguranca.UsuarioAtual;
import br.upe.catalogosdelivery.common.seguranca.UsuarioAutenticado;
import br.upe.catalogosdelivery.common.seguranca.ValidadorDeTokens;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({CarrinhoController.class, PedidoController.class})
@Import({GlobalExceptionHandler.class, ClienteAtual.class, UsuarioAtual.class, IdentidadeConfig.class})
class CheckoutEndpointsTest {

    private static final String TOKEN = "Bearer token-cliente";
    private static final UUID CLIENTE = UUID.fromString("6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01");
    private static final UUID PEDIDO = UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private ValidadorDeTokens validadorDeTokens;
    @MockitoBean
    private CarrinhoService carrinhoService;
    @MockitoBean
    private PedidoService pedidoService;

    @BeforeEach
    void autenticarComoCliente() {
        when(validadorDeTokens.validar("token-cliente")).thenReturn(new UsuarioAutenticado(CLIENTE.toString(), "CLIENTE"));
        when(validadorDeTokens.validar("token-loja")).thenReturn(new UsuarioAutenticado(CLIENTE.toString(), "LOJA"));
    }

    private static MockHttpServletRequestBuilder comToken(MockHttpServletRequestBuilder requisicao) {
        return requisicao.header(HttpHeaders.AUTHORIZATION, TOKEN);
    }

    private static CarrinhoResponseDTO carrinho() {
        Instant agora = Instant.parse("2026-12-08T15:00:00Z");
        return new CarrinhoResponseDTO(UUID.randomUUID(), CLIENTE, 10L, agora, agora, null, 0L, List.of(), 0L, 0L);
    }

    @Test
    void consultarOCarrinhoExigeToken() throws Exception {
        mvc.perform(get("/carrinhos"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.erro").value(true));
        verify(carrinhoService, never()).buscar(any());
    }

    @Test
    void consultaOCarrinhoDoClienteDoToken() throws Exception {
        when(carrinhoService.buscar(CLIENTE)).thenReturn(carrinho());

        mvc.perform(comToken(get("/carrinhos")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idUsuario").value(CLIENTE.toString()))
                .andExpect(jsonPath("$.idRestaurante").value(10))
                .andExpect(jsonPath("$.dataCriacao").value("2026-12-08T15:00:00Z"));
    }

    @Test
    void criaOCarrinhoCom201() throws Exception {
        when(carrinhoService.criar(CLIENTE, 10L)).thenReturn(carrinho());

        mvc.perform(comToken(post("/carrinhos").param("idRestaurante", "10")))
                .andExpect(status().isCreated());
    }

    @Test
    void semCarrinhoResponde404NoFormatoPadrao() throws Exception {
        when(carrinhoService.buscar(CLIENTE)).thenThrow(new RecursoNaoEncontradoException("Carrinho não encontrado."));

        mvc.perform(comToken(get("/carrinhos")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").value("Carrinho não encontrado."));
    }

    @Test
    void adicionaItemCom201() throws Exception {
        when(carrinhoService.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 2))).thenReturn(carrinho());

        mvc.perform(comToken(post("/carrinhos/itens"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idProduto\":101,\"quantidade\":2}"))
                .andExpect(status().isCreated());
    }

    @Test
    void recusaQuantidadeZeroNoItem() throws Exception {
        mvc.perform(comToken(post("/carrinhos/itens"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idProduto\":101,\"quantidade\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("quantidade: A quantidade deve ser maior que zero."));
        verify(carrinhoService, never()).adicionarItem(any(), any());
    }

    @Test
    void recusaQuantidadeAcimaDoLimite() throws Exception {
        mvc.perform(comToken(post("/carrinhos/itens"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idProduto\":101,\"quantidade\":100}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("quantidade: A quantidade deve ser no máximo 99."));
        mvc.perform(comToken(put("/carrinhos/itens/1"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantidade\":100}"))
                .andExpect(status().isBadRequest());
        verify(carrinhoService, never()).adicionarItem(any(), any());
        verify(carrinhoService, never()).atualizarQuantidade(any(), anyLong(), anyInt());
    }

    @Test
    void contaQueNaoEhDeClienteRecebe403() throws Exception {
        mvc.perform(get("/carrinhos").header(HttpHeaders.AUTHORIZATION, "Bearer token-loja"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.mensagem").value("Somente contas de cliente podem usar o carrinho e fazer pedidos."));
        mvc.perform(post("/pedidos/checkout").header(HttpHeaders.AUTHORIZATION, "Bearer token-loja")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"metodo\":\"pix\"}"))
                .andExpect(status().isForbidden());
        verify(carrinhoService, never()).buscar(any());
        verify(pedidoService, never()).realizarCheckout(any(), any());
    }

    @Test
    void alteraERemoveItensECupom() throws Exception {
        when(carrinhoService.atualizarQuantidade(CLIENTE, 1L, 3)).thenReturn(carrinho());
        when(carrinhoService.removerItem(CLIENTE, 1L)).thenReturn(carrinho());
        when(carrinhoService.esvaziar(CLIENTE)).thenReturn(carrinho());
        when(carrinhoService.aplicarCupom(CLIENTE, "PRIMEIRA")).thenReturn(carrinho());
        when(carrinhoService.removerCupom(CLIENTE)).thenReturn(carrinho());

        mvc.perform(comToken(put("/carrinhos/itens/1")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"quantidade\":3}")).andExpect(status().isOk());
        mvc.perform(comToken(delete("/carrinhos/itens/1"))).andExpect(status().isOk());
        mvc.perform(comToken(delete("/carrinhos/itens"))).andExpect(status().isOk());
        mvc.perform(comToken(put("/carrinhos/cupom")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"codigo\":\"PRIMEIRA\"}")).andExpect(status().isOk());
        mvc.perform(comToken(delete("/carrinhos/cupom"))).andExpect(status().isOk());
    }

    @Test
    void excluiOCarrinhoDoClienteCom204() throws Exception {
        mvc.perform(comToken(delete("/carrinhos"))).andExpect(status().isNoContent());

        verify(carrinhoService).excluir(CLIENTE);
    }

    @Test
    void excluirOCarrinhoExigeToken() throws Exception {
        mvc.perform(delete("/carrinhos")).andExpect(status().isUnauthorized());

        verify(carrinhoService, never()).excluir(any());
    }

    @Test
    void checkoutCriaOPedidoCom201() throws Exception {
        when(pedidoService.realizarCheckout(eq(CLIENTE), any()))
                .thenReturn(new CheckoutResponseDTO(PEDIDO, "pendente_pagamento", 5002L));

        mvc.perform(comToken(post("/pedidos/checkout"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"metodo\":\"pix\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.pedidoId").value(PEDIDO.toString()))
                .andExpect(jsonPath("$.status").value("pendente_pagamento"))
                .andExpect(jsonPath("$.valorTotalCentavos").value(5002));
    }

    @Test
    void checkoutSemMetodoResponde400() throws Exception {
        mvc.perform(comToken(post("/pedidos/checkout"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
        verify(pedidoService, never()).realizarCheckout(any(), any());
    }

    @Test
    void pedidoDeOutroClienteResponde403() throws Exception {
        when(pedidoService.buscar(CLIENTE, PEDIDO))
                .thenThrow(new AcessoNegadoException("Você não tem permissão para consultar este pedido."));

        mvc.perform(comToken(get("/pedidos/" + PEDIDO)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.mensagem").value("Você não tem permissão para consultar este pedido."));
    }

    @Test
    void consultarPedidoExigeToken() throws Exception {
        mvc.perform(get("/pedidos/" + PEDIDO)).andExpect(status().isUnauthorized());
    }

    @Test
    void liberaOFrontNoCorsDasRotasDoCheckout() throws Exception {
        mvc.perform(options("/carrinhos/itens")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization,Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"));
    }
}
