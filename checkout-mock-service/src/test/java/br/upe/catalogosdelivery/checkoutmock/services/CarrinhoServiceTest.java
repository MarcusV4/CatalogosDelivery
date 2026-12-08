package br.upe.catalogosdelivery.checkoutmock.services;

import br.upe.catalogosdelivery.checkoutmock.clients.CardapioClient;
import br.upe.catalogosdelivery.checkoutmock.dto.AdicionarItemDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CarrinhoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ProdutoCatalogoDTO;
import br.upe.catalogosdelivery.checkoutmock.mappers.CheckoutMapper;
import br.upe.catalogosdelivery.checkoutmock.repositories.CarrinhoRepository;
import br.upe.catalogosdelivery.common.excecoes.RecursoNaoEncontradoException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CarrinhoServiceTest {

    static final UUID CLIENTE = UUID.fromString("6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01");
    static final Instant AGORA = Instant.parse("2026-12-08T15:00:00Z");
    static final long RESTAURANTE = 10L;
    static final ProdutoCatalogoDTO PIZZA = new ProdutoCatalogoDTO(101L, "Pizza Margherita", 2590L, true, RESTAURANTE);

    private final CardapioClient cardapio = mock(CardapioClient.class);
    private CarrinhoService service;

    @BeforeEach
    void setUp() {
        service = new CarrinhoService(new CarrinhoRepository(), cardapio, new CheckoutMapper(),
                Clock.fixed(AGORA, ZoneOffset.UTC));
        when(cardapio.buscarProduto(101L)).thenReturn(PIZZA);
    }

    private static void assertStatus(HttpStatus esperado, ResponseStatusException erro) {
        assertEquals(esperado, erro.getStatusCode());
    }

    @Test
    void criaOCarrinhoVazioDoClienteParaORestaurante() {
        CarrinhoResponseDTO carrinho = service.criar(CLIENTE, RESTAURANTE);

        assertEquals(CLIENTE, carrinho.idUsuario());
        assertEquals(RESTAURANTE, carrinho.idRestaurante());
        assertEquals(AGORA, carrinho.dataCriacao());
        assertTrue(carrinho.itens().isEmpty());
        assertEquals(0L, carrinho.subtotal());
        assertEquals(0L, carrinho.total());
    }

    @Test
    void recusaRestauranteAusenteOuNaoPositivo() {
        assertStatus(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class, () -> service.criar(CLIENTE, null)));
        assertStatus(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class, () -> service.criar(CLIENTE, 0L)));
    }

    @Test
    void naoCriaOutroCarrinhoQuandoOAtualTemItens() {
        service.criar(CLIENTE, RESTAURANTE);
        service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 1));

        ResponseStatusException erro = assertThrows(ResponseStatusException.class, () -> service.criar(CLIENTE, 20L));

        assertStatus(HttpStatus.CONFLICT, erro);
    }

    @Test
    void substituiOCarrinhoVazioParaTrocarDeRestaurante() {
        UUID anterior = service.criar(CLIENTE, RESTAURANTE).idCarrinho();

        CarrinhoResponseDTO novo = service.criar(CLIENTE, 20L);

        assertNotEquals(anterior, novo.idCarrinho());
        assertEquals(20L, service.buscar(CLIENTE).idRestaurante());
    }

    @Test
    void excluiOCarrinhoComItensParaCriarOutroDeOutroRestaurante() {
        service.criar(CLIENTE, RESTAURANTE);
        service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 1));

        service.excluir(CLIENTE);

        assertThrows(RecursoNaoEncontradoException.class, () -> service.buscar(CLIENTE));
        assertEquals(20L, service.criar(CLIENTE, 20L).idRestaurante());
    }

    @Test
    void excluirSemCarrinhoNaoFalha() {
        service.excluir(CLIENTE);

        assertThrows(RecursoNaoEncontradoException.class, () -> service.buscar(CLIENTE));
    }

    @Test
    void semCarrinhoResponde404() {
        RecursoNaoEncontradoException erro = assertThrows(RecursoNaoEncontradoException.class,
                () -> service.buscar(CLIENTE));
        assertEquals("Carrinho não encontrado.", erro.getMessage());
    }

    @Test
    void adicionaItemComOPrecoDoCardapioESomaAQuantidadeDoMesmoProduto() {
        service.criar(CLIENTE, RESTAURANTE);

        service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 2));
        CarrinhoResponseDTO carrinho = service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 1));

        assertEquals(1, carrinho.itens().size());
        assertEquals("Pizza Margherita", carrinho.itens().get(0).nomeProduto());
        assertEquals(2590L, carrinho.itens().get(0).precoUnitarioCentavos());
        assertEquals(3, carrinho.itens().get(0).quantidade());
        assertEquals(7770L, carrinho.subtotal());
    }

    @Test
    void recusaProdutoIndisponivel() {
        service.criar(CLIENTE, RESTAURANTE);
        when(cardapio.buscarProduto(102L))
                .thenReturn(new ProdutoCatalogoDTO(102L, "Quatro Queijos", 3290L, false, RESTAURANTE));

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.adicionarItem(CLIENTE, new AdicionarItemDTO(102L, 1)));

        assertStatus(HttpStatus.BAD_REQUEST, erro);
        assertEquals("O produto Quatro Queijos não está disponível.", erro.getReason());
    }

    @Test
    void recusaProdutoDeOutroRestaurante() {
        service.criar(CLIENTE, RESTAURANTE);
        when(cardapio.buscarProduto(201L)).thenReturn(new ProdutoCatalogoDTO(201L, "Açaí", 1800L, true, 20L));

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.adicionarItem(CLIENTE, new AdicionarItemDTO(201L, 1)));

        assertEquals("O produto pertence a outro restaurante.", erro.getReason());
    }

    @Test
    void produtoInexistenteNoCardapioResponde404() {
        service.criar(CLIENTE, RESTAURANTE);
        when(cardapio.buscarProduto(999L)).thenThrow(new RecursoNaoEncontradoException("Produto 999 não encontrado."));

        assertThrows(RecursoNaoEncontradoException.class,
                () -> service.adicionarItem(CLIENTE, new AdicionarItemDTO(999L, 1)));
    }

    @Test
    void alteraQuantidadeRemoveEEsvazia() {
        service.criar(CLIENTE, RESTAURANTE);
        long idItem = service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 1)).itens().get(0).idItem();

        assertEquals(5, service.atualizarQuantidade(CLIENTE, idItem, 5).itens().get(0).quantidade());
        assertTrue(service.removerItem(CLIENTE, idItem).itens().isEmpty());

        service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 1));
        assertTrue(service.esvaziar(CLIENTE).itens().isEmpty());
    }

    @Test
    void itemInexistenteNoCarrinhoResponde404() {
        service.criar(CLIENTE, RESTAURANTE);

        RecursoNaoEncontradoException erro = assertThrows(RecursoNaoEncontradoException.class,
                () -> service.removerItem(CLIENTE, 42L));
        assertEquals("Item 42 não encontrado no carrinho.", erro.getMessage());
        assertThrows(RecursoNaoEncontradoException.class, () -> service.atualizarQuantidade(CLIENTE, 42L, 2));
    }

    @Test
    void cupomDaDescontoSobreOSubtotalArredondadoEPodeSerRemovido() {
        service.criar(CLIENTE, RESTAURANTE);
        service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 2));

        CarrinhoResponseDTO comCupom = service.aplicarCupom(CLIENTE, " primeira ");

        assertEquals("PRIMEIRA", comCupom.codigoCupom());
        assertEquals(777L, comCupom.descontoCentavos());
        assertEquals(5180L - 777L, comCupom.total());

        CarrinhoResponseDTO semCupom = service.removerCupom(CLIENTE);
        assertNull(semCupom.codigoCupom());
        assertEquals(5180L, semCupom.total());
    }

    @Test
    void cupomDesconhecidoResponde400() {
        service.criar(CLIENTE, RESTAURANTE);

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.aplicarCupom(CLIENTE, "NATAL"));

        assertStatus(HttpStatus.BAD_REQUEST, erro);
        assertEquals("Cupom inválido ou expirado.", erro.getReason());
    }

    @Test
    void encerrarApagaOCarrinho() {
        service.criar(CLIENTE, RESTAURANTE);

        service.encerrar(service.comCarrinho(CLIENTE, carrinho -> carrinho));

        assertThrows(RecursoNaoEncontradoException.class, () -> service.buscar(CLIENTE));
    }

    @Test
    void recusaPassarDoLimiteDeUnidadesDoMesmoProduto() {
        service.criar(CLIENTE, RESTAURANTE);
        service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 60));

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 40)));

        assertStatus(HttpStatus.BAD_REQUEST, erro);
        assertEquals("Cada produto pode ter no máximo 99 unidades no carrinho.", erro.getReason());
        assertEquals(60, service.buscar(CLIENTE).itens().get(0).quantidade());
        assertEquals(99, service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 39)).itens().get(0).quantidade());
    }

    @Test
    void adicoesSimultaneasNaoPerdemItens() throws Exception {
        service.criar(CLIENTE, RESTAURANTE);
        int requisicoes = 50;
        ExecutorService executor = Executors.newFixedThreadPool(8);
        CountDownLatch largada = new CountDownLatch(1);
        try {
            List<Future<?>> tarefas = new ArrayList<>();
            for (int i = 0; i < requisicoes; i++) {
                tarefas.add(executor.submit(() -> {
                    largada.await();
                    return service.adicionarItem(CLIENTE, new AdicionarItemDTO(101L, 1));
                }));
            }
            largada.countDown();
            for (Future<?> tarefa : tarefas) {
                tarefa.get(5, TimeUnit.SECONDS);
            }
        } finally {
            executor.shutdownNow();
        }

        CarrinhoResponseDTO carrinho = service.buscar(CLIENTE);
        assertEquals(1, carrinho.itens().size());
        assertEquals(requisicoes, carrinho.itens().get(0).quantidade());
    }
}
