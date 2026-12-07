package br.upe.catalogosdelivery.checkoutmock.mappers;

import br.upe.catalogosdelivery.checkoutmock.dto.CarrinhoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CheckoutResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ItemCarrinhoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.PedidoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.entities.Carrinho;
import br.upe.catalogosdelivery.checkoutmock.entities.Enums.CupomSimulado;
import br.upe.catalogosdelivery.checkoutmock.entities.ItemCarrinho;
import br.upe.catalogosdelivery.checkoutmock.entities.ItemPedido;
import br.upe.catalogosdelivery.checkoutmock.entities.Pedido;
import org.springframework.stereotype.Component;

/** Converte o modelo em memória nos JSONs do contrato do Checkout. */
@Component
public class CheckoutMapper {

    public CarrinhoResponseDTO toResponse(Carrinho carrinho) {
        return new CarrinhoResponseDTO(
                carrinho.getIdCarrinho(),
                carrinho.getIdUsuario(),
                carrinho.getIdRestaurante(),
                carrinho.getDataCriacao(),
                carrinho.getDataAtualizacao(),
                carrinho.getCupom().map(CupomSimulado::name).orElse(null),
                carrinho.desconto(),
                carrinho.getItens().stream().map(this::toResponse).toList(),
                carrinho.subtotal(),
                carrinho.total());
    }

    public CheckoutResponseDTO toCheckoutResponse(Pedido pedido) {
        return new CheckoutResponseDTO(pedido.id(), pedido.status(), pedido.totalCentavos());
    }

    public PedidoResponseDTO toResponse(Pedido pedido) {
        return new PedidoResponseDTO(
                pedido.id(),
                pedido.clienteId().toString(),
                String.valueOf(pedido.restauranteId()),
                pedido.totalCentavos(),
                pedido.status(),
                pedido.itens().stream().map(this::toResponse).toList(),
                pedido.subtotalCentavos(),
                pedido.descontoCentavos(),
                pedido.taxaEntregaCentavos(),
                pedido.cupom() == null ? null : pedido.cupom().name(),
                pedido.metodo().codigo(),
                pedido.criadoEm());
    }

    private ItemCarrinhoResponseDTO toResponse(ItemCarrinho item) {
        return new ItemCarrinhoResponseDTO(item.getIdItem(), item.getIdProduto(), item.getNomeProduto(),
                item.getPrecoUnitarioCentavos(), item.getQuantidade());
    }

    private ItemCarrinhoResponseDTO toResponse(ItemPedido item) {
        return new ItemCarrinhoResponseDTO(item.idItem(), item.idProduto(), item.nomeProduto(),
                item.precoUnitarioCentavos(), item.quantidade());
    }
}
