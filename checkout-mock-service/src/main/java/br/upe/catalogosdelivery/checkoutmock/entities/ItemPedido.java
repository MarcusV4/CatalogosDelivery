package br.upe.catalogosdelivery.checkoutmock.entities;

/** Item do pedido, com o preço confirmado no Cardápio ao fechar o pedido. */
public record ItemPedido(long idItem, long idProduto, String nomeProduto, long precoUnitarioCentavos, int quantidade) {
}
