package br.upe.catalogosdelivery.checkoutmock.services;

import br.upe.catalogosdelivery.checkoutmock.clients.CardapioClient;
import br.upe.catalogosdelivery.checkoutmock.clients.RestauranteClient;
import br.upe.catalogosdelivery.checkoutmock.dto.AdicionarItemDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CheckoutRequestDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CheckoutResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.FuncionamentoDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.PedidoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.RestauranteDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ValidacaoItemDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ValidacaoItensDTO;
import br.upe.catalogosdelivery.checkoutmock.entities.ItemPedido;
import br.upe.catalogosdelivery.checkoutmock.mappers.CheckoutMapper;
import br.upe.catalogosdelivery.checkoutmock.repositories.CarrinhoRepository;
import br.upe.catalogosdelivery.checkoutmock.repositories.PedidoRepository;
import br.upe.catalogosdelivery.common.excecoes.AcessoNegadoException;
import br.upe.catalogosdelivery.common.excecoes.RecursoNaoEncontradoException;
import br.upe.catalogosdelivery.common.excecoes.ServicoIndisponivelException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static br.upe.catalogosdelivery.checkoutmock.services.CarrinhoServiceTest.AGORA;
import static br.upe.catalogosdelivery.checkoutmock.services.CarrinhoServiceTest.CLIENTE;
import static br.upe.catalogosdelivery.checkoutmock.services.CarrinhoServiceTest.PIZZA;
import static br.upe.catalogosdelivery.checkoutmock.services.CarrinhoServiceTest.RESTAURANTE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PedidoServiceTest {

    private static final CheckoutRequestDTO PIX = new CheckoutRequestDTO("pix", null);
    private static final ValidacaoItemDTO PIZZA_VALIDA =
            new ValidacaoItemDTO(101L, true, true, 2790L, RESTAURANTE, "Pizza Margherita");

    private final CardapioClient cardapio = mock(CardapioClient.class);
    private final RestauranteClient restaurantes = mock(RestauranteClient.class);
    private CarrinhoService carrinhos;
    private PedidoService service;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(AGORA, ZoneOffset.UTC);
        CheckoutMapper mapper = new CheckoutMapper();
        carrinhos = new CarrinhoService(new CarrinhoRepository(), cardapio, mapper, clock);
        service = new PedidoService(carrinhos, new PedidoRepository(), cardapio, restaurantes, mapper, clock);

        when(cardapio.buscarProduto(101L)).thenReturn(PIZZA);
        when(cardapio.validarItens(any())).thenReturn(List.of(PIZZA_VALIDA));
        when(restaurantes.buscarFuncionamento(RESTAURANTE)).thenReturn(new FuncionamentoDTO(true, 2000L));
        when(restaurantes.buscarRestaurante(RESTAURANTE))
                .thenReturn(new RestauranteDTO(RESTAURANTE, "Pizzaria Exemplo", 599L));
    }

    private void carrinhoComDuasPizzas() {
        carrinhos.criar(CLIENTE, RESTAURANTE);
        carrinhos.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 2));
    }

    private ResponseStatusException erroNoCheckout(CheckoutRequestDTO dto) {
        return assertThrows(ResponseStatusException.class, () -> service.realizarCheckout(CLIENTE, dto));
    }

    @Test
    void criaOPedidoComOsPrecosAtuaisDescontoETaxaEApagaOCarrinho() {
        carrinhoComDuasPizzas();
        carrinhos.aplicarCupom(CLIENTE, "ZEPPEL10");

        CheckoutResponseDTO resposta = service.realizarCheckout(CLIENTE, PIX);

        long subtotal = 2 * 2790L;
        long desconto = 558L;
        assertEquals("pendente_pagamento", resposta.status());
        assertEquals(subtotal - desconto + 599L, resposta.valorTotalCentavos());
        assertThrows(RecursoNaoEncontradoException.class, () -> carrinhos.buscar(CLIENTE));

        PedidoResponseDTO pedido = service.buscar(CLIENTE, resposta.pedidoId());
        assertEquals(CLIENTE.toString(), pedido.clienteId());
        assertEquals("10", pedido.restauranteId());
        assertEquals(subtotal, pedido.subtotalCentavos());
        assertEquals(desconto, pedido.descontoCentavos());
        assertEquals(599L, pedido.taxaEntregaCentavos());
        assertEquals("ZEPPEL10", pedido.codigoCupom());
        assertEquals("pix", pedido.metodo());
        assertEquals(AGORA, pedido.criadoEm());
        assertEquals(2790L, pedido.itens().get(0).precoUnitarioCentavos());
    }

    @Test
    void enviaOsItensDoCarrinhoParaAValidacaoDoCardapio() {
        carrinhoComDuasPizzas();
        ArgumentCaptor<ValidacaoItensDTO> enviado = ArgumentCaptor.forClass(ValidacaoItensDTO.class);

        service.realizarCheckout(CLIENTE, PIX);

        verify(cardapio).validarItens(enviado.capture());
        assertEquals(RESTAURANTE, enviado.getValue().restauranteId());
        assertEquals(List.of(new ValidacaoItensDTO.Item(101L, 2)), enviado.getValue().itens());
    }

    @Test
    void restauranteSemTaxaNaoSomaEntrega() {
        carrinhoComDuasPizzas();
        when(restaurantes.buscarRestaurante(RESTAURANTE)).thenReturn(new RestauranteDTO(RESTAURANTE, "Pizzaria", null));

        assertEquals(2 * 2790L, service.realizarCheckout(CLIENTE, PIX).valorTotalCentavos());
    }

    @Test
    void cartaoDeCreditoExigeOsDadosDoCartaoMasNaoCobra() {
        carrinhoComDuasPizzas();

        assertEquals("Os dados do cartão são obrigatórios para cartao_credito.",
                erroNoCheckout(new CheckoutRequestDTO("cartao_credito", null)).getReason());

        CheckoutResponseDTO resposta = service.realizarCheckout(CLIENTE, new CheckoutRequestDTO("cartao_credito",
                new CheckoutRequestDTO.Cartao("4111111111111111", "Ana", "12/30", "123")));
        assertEquals("pendente_pagamento", resposta.status());
    }

    @Test
    void metodoDePagamentoDesconhecidoResponde400() {
        carrinhoComDuasPizzas();

        ResponseStatusException erro = erroNoCheckout(new CheckoutRequestDTO("boleto", null));

        assertEquals(HttpStatus.BAD_REQUEST, erro.getStatusCode());
        verify(cardapio, never()).validarItens(any());
    }

    @Test
    void semCarrinhoResponde404ECarrinhoVazioResponde400() {
        assertThrows(RecursoNaoEncontradoException.class, () -> service.realizarCheckout(CLIENTE, PIX));

        carrinhos.criar(CLIENTE, RESTAURANTE);
        assertEquals("O carrinho está vazio.", erroNoCheckout(PIX).getReason());
    }

    @Test
    void recusaItemQueSaiuDoCardapioFicouIndisponivelOuMudouDeRestaurante() {
        carrinhoComDuasPizzas();

        when(cardapio.validarItens(any())).thenReturn(List.of(new ValidacaoItemDTO(101L, false, false, null, null, null)));
        assertEquals("O produto Pizza Margherita não existe mais no cardápio.", erroNoCheckout(PIX).getReason());

        when(cardapio.validarItens(any())).thenReturn(List.of());
        assertEquals("O produto Pizza Margherita não existe mais no cardápio.", erroNoCheckout(PIX).getReason());

        when(cardapio.validarItens(any())).thenReturn(
                List.of(new ValidacaoItemDTO(101L, true, false, 2790L, RESTAURANTE, "Pizza Margherita")));
        assertEquals("O produto Pizza Margherita não está mais disponível.", erroNoCheckout(PIX).getReason());

        when(cardapio.validarItens(any())).thenReturn(
                List.of(new ValidacaoItemDTO(101L, true, true, 2790L, 20L, "Pizza Margherita")));
        assertEquals("O produto Pizza Margherita pertence a outro restaurante.", erroNoCheckout(PIX).getReason());
    }

    @Test
    void restauranteFechadoResponde409EMantemOCarrinho() {
        carrinhoComDuasPizzas();
        when(restaurantes.buscarFuncionamento(RESTAURANTE)).thenReturn(new FuncionamentoDTO(false, null));

        ResponseStatusException erro = erroNoCheckout(PIX);

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());
        assertEquals("O restaurante está fechado agora.", erro.getReason());
        assertEquals(1, carrinhos.buscar(CLIENTE).itens().size());
    }

    @Test
    void subtotalAbaixoDoPedidoMinimoResponde409() {
        carrinhos.criar(CLIENTE, RESTAURANTE);
        carrinhos.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 1));
        when(restaurantes.buscarFuncionamento(RESTAURANTE)).thenReturn(new FuncionamentoDTO(true, 3000L));

        ResponseStatusException erro = erroNoCheckout(PIX);

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());
        assertEquals("O pedido mínimo deste restaurante é de R$ 30,00.", erro.getReason());
    }

    @Test
    void cardapioForaDoArPropaga503() {
        carrinhoComDuasPizzas();
        when(cardapio.validarItens(any())).thenThrow(new ServicoIndisponivelException("Cardápio fora do ar.", null));

        assertThrows(ServicoIndisponivelException.class, () -> service.realizarCheckout(CLIENTE, PIX));
    }

    @Test
    void pedidoDeOutroClienteResponde403EInexistente404() {
        carrinhoComDuasPizzas();
        UUID pedido = service.realizarCheckout(CLIENTE, PIX).pedidoId();
        UUID outroCliente = UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");

        assertThrows(AcessoNegadoException.class, () -> service.buscar(outroCliente, pedido));
        assertThrows(RecursoNaoEncontradoException.class, () -> service.buscar(CLIENTE, UUID.randomUUID()));
    }

    @Test
    void doisCheckoutsSimultaneosCriamUmSoPedido() throws Exception {
        carrinhoComDuasPizzas();
        when(cardapio.validarItens(any())).thenAnswer(chamada -> {
            Thread.sleep(200);
            return List.of(PIZZA_VALIDA);
        });
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch largada = new CountDownLatch(1);
        try {
            Callable<CheckoutResponseDTO> checkout = () -> {
                largada.await();
                return service.realizarCheckout(CLIENTE, PIX);
            };
            Future<CheckoutResponseDTO> primeiro = executor.submit(checkout);
            Future<CheckoutResponseDTO> segundo = executor.submit(checkout);
            largada.countDown();

            List<Throwable> falhas = new ArrayList<>();
            int pedidosCriados = 0;
            for (Future<CheckoutResponseDTO> resultado : List.of(primeiro, segundo)) {
                try {
                    resultado.get(5, TimeUnit.SECONDS);
                    pedidosCriados++;
                } catch (ExecutionException e) {
                    falhas.add(e.getCause());
                }
            }

            assertEquals(1, pedidosCriados);
            assertEquals(1, falhas.size());
            assertInstanceOf(RecursoNaoEncontradoException.class, falhas.get(0));
            verify(cardapio, times(1)).validarItens(any());
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void subtotalDoPedidoNaoEstouraEmSilencio() {
        ItemPedido item = new ItemPedido(1L, 101L, "Pizza", Long.MAX_VALUE / 2, 3);

        assertThrows(ArithmeticException.class, item::subtotal);
        assertEquals(5580L, new ItemPedido(1L, 101L, "Pizza", 2790L, 2).subtotal());
    }

    @Test
    void formataCentavosEmReaisSemPontoFlutuante() {
        assertEquals("R$ 25,90", PedidoService.emReais(2590));
        assertEquals("R$ 0,05", PedidoService.emReais(5));
    }
}
