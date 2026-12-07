package br.upe.catalogosdelivery.checkoutmock.services;

import br.upe.catalogosdelivery.checkoutmock.clients.CardapioClient;
import br.upe.catalogosdelivery.checkoutmock.clients.RestauranteClient;
import br.upe.catalogosdelivery.checkoutmock.dto.CheckoutRequestDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CheckoutResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.FuncionamentoDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.PedidoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.RestauranteDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ValidacaoItemDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ValidacaoItensDTO;
import br.upe.catalogosdelivery.checkoutmock.entities.Carrinho;
import br.upe.catalogosdelivery.checkoutmock.entities.Enums.MetodoPagamento;
import br.upe.catalogosdelivery.checkoutmock.entities.ItemCarrinho;
import br.upe.catalogosdelivery.checkoutmock.entities.ItemPedido;
import br.upe.catalogosdelivery.checkoutmock.entities.Pedido;
import br.upe.catalogosdelivery.checkoutmock.mappers.CheckoutMapper;
import br.upe.catalogosdelivery.checkoutmock.repositories.PedidoRepository;
import br.upe.catalogosdelivery.common.excecoes.AcessoNegadoException;
import br.upe.catalogosdelivery.common.excecoes.RecursoNaoEncontradoException;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Fecha o pedido a partir do carrinho. Antes de criar o pedido, confere no Catálogo os contratos
 * do Checkout: itens ({@code POST /api/produtos/validacao}) e funcionamento do restaurante
 * ({@code GET /api/restaurantes/{id}/funcionamento}). Não processa pagamento: o pedido fica
 * aguardando o Financeiro (Equipe 5).
 */
@Service
public class PedidoService {

    private static final long CENTAVOS_POR_REAL = 100;

    private final CarrinhoService carrinhos;
    private final PedidoRepository pedidos;
    private final CardapioClient cardapio;
    private final RestauranteClient restaurantes;
    private final CheckoutMapper mapper;
    private final Clock clock;

    public PedidoService(CarrinhoService carrinhos, PedidoRepository pedidos, CardapioClient cardapio,
                         RestauranteClient restaurantes, CheckoutMapper mapper, Clock clock) {
        this.carrinhos = carrinhos;
        this.pedidos = pedidos;
        this.cardapio = cardapio;
        this.restaurantes = restaurantes;
        this.mapper = mapper;
        this.clock = clock;
    }

    /** O carrinho fica travado do começo ao fim: dois checkouts simultâneos não geram dois pedidos. */
    public CheckoutResponseDTO realizarCheckout(UUID idUsuario, CheckoutRequestDTO dto) {
        MetodoPagamento metodo = validarPagamento(dto);
        return carrinhos.comCarrinho(idUsuario, carrinho -> fecharPedido(carrinho, metodo));
    }

    private CheckoutResponseDTO fecharPedido(Carrinho carrinho, MetodoPagamento metodo) {
        if (carrinho.estaVazio()) {
            throw Erros.invalido("O carrinho está vazio.");
        }
        List<ItemPedido> itens = confirmarItens(carrinho);
        long subtotal = itens.stream().mapToLong(ItemPedido::subtotal).sum();
        conferirFuncionamento(carrinho.getIdRestaurante(), subtotal);
        long desconto = carrinho.getCupom().map(cupom -> cupom.descontoSobre(subtotal)).orElse(0L);
        long taxaEntrega = taxaDeEntrega(carrinho.getIdRestaurante());

        Pedido pedido = pedidos.salvar(new Pedido(UUID.randomUUID(), carrinho.getIdUsuario(),
                carrinho.getIdRestaurante(), itens, subtotal, desconto, taxaEntrega,
                subtotal - desconto + taxaEntrega, carrinho.getCupom().orElse(null), metodo,
                Pedido.PENDENTE_PAGAMENTO, clock.instant()));
        carrinhos.encerrar(carrinho);
        return mapper.toCheckoutResponse(pedido);
    }

    /** Só o cliente que fez o pedido pode consultá-lo. */
    public PedidoResponseDTO buscar(UUID idUsuario, UUID idPedido) {
        Pedido pedido = pedidos.buscar(idPedido)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido " + idPedido + " não encontrado."));
        if (!pedido.clienteId().equals(idUsuario)) {
            throw new AcessoNegadoException("Você não tem permissão para consultar este pedido.");
        }
        return mapper.toResponse(pedido);
    }

    /** Mesmas regras do Checkout real; os dados do cartão não são lidos nem guardados. */
    private static MetodoPagamento validarPagamento(CheckoutRequestDTO dto) {
        MetodoPagamento metodo = MetodoPagamento.doCodigo(dto.metodo())
                .orElseThrow(() -> Erros.invalido("Método de pagamento inválido: use pix ou cartao_credito."));
        if (metodo == MetodoPagamento.CARTAO_CREDITO && dto.cartao() == null) {
            throw Erros.invalido("Os dados do cartão são obrigatórios para cartao_credito.");
        }
        return metodo;
    }

    /** Confere cada item no Cardápio e usa o preço atual, que é a fonte de verdade. */
    private List<ItemPedido> confirmarItens(Carrinho carrinho) {
        List<ItemCarrinho> itens = carrinho.getItens();
        Map<Long, ValidacaoItemDTO> validacoes = cardapio.validarItens(new ValidacaoItensDTO(carrinho.getIdRestaurante(),
                        itens.stream().map(item -> new ValidacaoItensDTO.Item(item.getIdProduto(), item.getQuantidade()))
                                .toList()))
                .stream()
                .collect(Collectors.toMap(ValidacaoItemDTO::itemId, Function.identity(), (primeiro, outro) -> primeiro));
        return itens.stream().map(item -> confirmar(item, validacoes.get(item.getIdProduto()), carrinho)).toList();
    }

    private static ItemPedido confirmar(ItemCarrinho item, ValidacaoItemDTO validacao, Carrinho carrinho) {
        if (validacao == null || !validacao.existe()) {
            throw Erros.invalido("O produto " + item.getNomeProduto() + " não existe mais no cardápio.");
        }
        if (!validacao.disponivel()) {
            throw Erros.invalido("O produto " + item.getNomeProduto() + " não está mais disponível.");
        }
        if (validacao.restauranteId() == null || validacao.restauranteId() != carrinho.getIdRestaurante()) {
            throw Erros.invalido("O produto " + item.getNomeProduto() + " pertence a outro restaurante.");
        }
        return new ItemPedido(item.getIdItem(), item.getIdProduto(), validacao.nome(), validacao.preco(),
                item.getQuantidade());
    }

    /** O pedido mínimo vale para o subtotal dos itens, antes do desconto e sem a taxa de entrega. */
    private void conferirFuncionamento(long idRestaurante, long subtotal) {
        FuncionamentoDTO funcionamento = restaurantes.buscarFuncionamento(idRestaurante);
        if (!funcionamento.abertoAgora()) {
            throw Erros.conflito("O restaurante está fechado agora.");
        }
        Long minimo = funcionamento.pedidoMinimo();
        if (minimo != null && subtotal < minimo) {
            throw Erros.conflito("O pedido mínimo deste restaurante é de " + emReais(minimo) + ".");
        }
    }

    private long taxaDeEntrega(long idRestaurante) {
        RestauranteDTO restaurante = restaurantes.buscarRestaurante(idRestaurante);
        return restaurante.taxaEntrega() == null ? 0 : restaurante.taxaEntrega();
    }

    /** 2590 → "R$ 25,90", sem ponto flutuante. */
    static String emReais(long centavos) {
        return String.format("R$ %d,%02d", centavos / CENTAVOS_POR_REAL, centavos % CENTAVOS_POR_REAL);
    }
}
