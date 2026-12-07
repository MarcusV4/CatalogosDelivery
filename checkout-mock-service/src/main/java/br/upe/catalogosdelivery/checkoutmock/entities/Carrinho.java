package br.upe.catalogosdelivery.checkoutmock.entities;

import br.upe.catalogosdelivery.checkoutmock.entities.Enums.CupomSimulado;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Carrinho de um cliente, guardado em memória. Um carrinho por cliente, de um único restaurante.
 * Não é thread-safe: o {@code CarrinhoService} trava o carrinho em cada operação.
 */
public class Carrinho {

    /** Limite de cada produto no carrinho; evita estouro nas somas de quantidade e de preço. */
    public static final int QUANTIDADE_MAXIMA_POR_ITEM = 99;

    private final UUID idCarrinho = UUID.randomUUID();
    private final UUID idUsuario;
    private final long idRestaurante;
    private final Instant dataCriacao;
    private final List<ItemCarrinho> itens = new ArrayList<>();
    private Instant dataAtualizacao;
    private CupomSimulado cupom;
    private long ultimoIdItem;
    private boolean encerrado;

    public Carrinho(UUID idUsuario, long idRestaurante, Instant agora) {
        this.idUsuario = idUsuario;
        this.idRestaurante = idRestaurante;
        this.dataCriacao = agora;
        this.dataAtualizacao = agora;
    }

    /** Soma a quantidade quando o produto já está no carrinho. */
    public void adicionar(long idProduto, String nome, long precoCentavos, int quantidade, Instant agora) {
        Optional<ItemCarrinho> existente = itens.stream().filter(item -> item.getIdProduto() == idProduto).findFirst();
        if (existente.isPresent()) {
            existente.get().setQuantidade(existente.get().getQuantidade() + quantidade);
        } else {
            itens.add(new ItemCarrinho(++ultimoIdItem, idProduto, nome, precoCentavos, quantidade));
        }
        dataAtualizacao = agora;
    }

    /** Quantidade do produto já no carrinho; 0 se ele ainda não foi adicionado. */
    public int quantidadeDo(long idProduto) {
        return itens.stream().filter(item -> item.getIdProduto() == idProduto)
                .mapToInt(ItemCarrinho::getQuantidade).sum();
    }

    public Optional<ItemCarrinho> item(long idItem) {
        return itens.stream().filter(item -> item.getIdItem() == idItem).findFirst();
    }

    public void alterarQuantidade(ItemCarrinho item, int quantidade, Instant agora) {
        item.setQuantidade(quantidade);
        dataAtualizacao = agora;
    }

    public void remover(ItemCarrinho item, Instant agora) {
        itens.remove(item);
        dataAtualizacao = agora;
    }

    public void esvaziar(Instant agora) {
        itens.clear();
        dataAtualizacao = agora;
    }

    public void aplicarCupom(CupomSimulado novoCupom, Instant agora) {
        cupom = novoCupom;
        dataAtualizacao = agora;
    }

    public void removerCupom(Instant agora) {
        cupom = null;
        dataAtualizacao = agora;
    }

    /** Marca o carrinho como fechado (virou pedido ou foi substituído): não aceita mais operações. */
    public void encerrar() {
        encerrado = true;
    }

    public boolean estaEncerrado() {
        return encerrado;
    }

    public boolean estaVazio() {
        return itens.isEmpty();
    }

    public long subtotal() {
        return itens.stream().mapToLong(ItemCarrinho::subtotal).sum();
    }

    /** Desconto do cupom sobre o subtotal atual: muda junto com os itens. */
    public long desconto() {
        return cupom == null ? 0 : cupom.descontoSobre(subtotal());
    }

    /** Subtotal menos o desconto, como no Checkout (sem a taxa de entrega). */
    public long total() {
        return Math.max(0, subtotal() - desconto());
    }

    public UUID getIdCarrinho() {
        return idCarrinho;
    }

    public UUID getIdUsuario() {
        return idUsuario;
    }

    public long getIdRestaurante() {
        return idRestaurante;
    }

    public Instant getDataCriacao() {
        return dataCriacao;
    }

    public Instant getDataAtualizacao() {
        return dataAtualizacao;
    }

    public Optional<CupomSimulado> getCupom() {
        return Optional.ofNullable(cupom);
    }

    public List<ItemCarrinho> getItens() {
        return List.copyOf(itens);
    }
}
