package br.upe.catalogosdelivery.checkoutmock.entities;

/** Item do carrinho, com o preço do Cardápio no momento em que foi adicionado. */
public class ItemCarrinho {

    private final long idItem;
    private final long idProduto;
    private final String nomeProduto;
    private final long precoUnitarioCentavos;
    private int quantidade;

    public ItemCarrinho(long idItem, long idProduto, String nomeProduto, long precoUnitarioCentavos, int quantidade) {
        this.idItem = idItem;
        this.idProduto = idProduto;
        this.nomeProduto = nomeProduto;
        this.precoUnitarioCentavos = precoUnitarioCentavos;
        this.quantidade = quantidade;
    }

    public long subtotal() {
        return Math.multiplyExact(precoUnitarioCentavos, (long) quantidade);
    }

    public long getIdItem() {
        return idItem;
    }

    public long getIdProduto() {
        return idProduto;
    }

    public String getNomeProduto() {
        return nomeProduto;
    }

    public long getPrecoUnitarioCentavos() {
        return precoUnitarioCentavos;
    }

    public int getQuantidade() {
        return quantidade;
    }

    public void setQuantidade(int quantidade) {
        this.quantidade = quantidade;
    }
}
