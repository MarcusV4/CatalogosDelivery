package br.upe.catalogosdelivery.checkoutmock.entities;

/** Item do pedido, com o preço confirmado no Cardápio ao fechar o pedido. */
public record ItemPedido(long idItem, long idProduto, String nomeProduto, long precoUnitarioCentavos, int quantidade) {

    /** Mesma conta do item do carrinho: lança erro em vez de estourar em silêncio. */
    public long subtotal() {
        return Math.multiplyExact(precoUnitarioCentavos, (long) quantidade);
    }
}
