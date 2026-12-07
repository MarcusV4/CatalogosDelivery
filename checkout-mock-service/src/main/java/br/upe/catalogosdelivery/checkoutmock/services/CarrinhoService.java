package br.upe.catalogosdelivery.checkoutmock.services;

import br.upe.catalogosdelivery.checkoutmock.clients.CardapioClient;
import br.upe.catalogosdelivery.checkoutmock.dto.AdicionarItemDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CarrinhoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ProdutoCatalogoDTO;
import br.upe.catalogosdelivery.checkoutmock.entities.Carrinho;
import br.upe.catalogosdelivery.checkoutmock.entities.Enums.CupomSimulado;
import br.upe.catalogosdelivery.checkoutmock.entities.ItemCarrinho;
import br.upe.catalogosdelivery.checkoutmock.mappers.CheckoutMapper;
import br.upe.catalogosdelivery.checkoutmock.repositories.CarrinhoRepository;
import br.upe.catalogosdelivery.common.excecoes.RecursoNaoEncontradoException;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

/**
 * Carrinho do cliente, com as mesmas regras do Carrinho do Checkout: um carrinho por cliente, de um
 * restaurante, e cada item conferido no Cardápio ({@code GET /api/produtos/{id}}) ao ser adicionado.
 */
@Service
public class CarrinhoService {

    private final CarrinhoRepository carrinhos;
    private final CardapioClient cardapio;
    private final CheckoutMapper mapper;
    private final Clock clock;

    public CarrinhoService(CarrinhoRepository carrinhos, CardapioClient cardapio, CheckoutMapper mapper, Clock clock) {
        this.carrinhos = carrinhos;
        this.cardapio = cardapio;
        this.mapper = mapper;
        this.clock = clock;
    }

    /**
     * Cria o carrinho do cliente. Diferença do Checkout real: um carrinho vazio é substituído, para o
     * cliente poder trocar de restaurante (o Checkout real não tem rota para apagar o carrinho).
     */
    public CarrinhoResponseDTO criar(UUID idUsuario, Long idRestaurante) {
        if (idRestaurante == null || idRestaurante <= 0) {
            throw Erros.invalido("O ID do restaurante é obrigatório e deve ser positivo.");
        }
        carrinhos.buscarDoUsuario(idUsuario).filter(carrinho -> !carrinho.estaVazio()).ifPresent(carrinho -> {
            throw Erros.conflito("Usuário já possui um carrinho com itens.");
        });
        return mapper.toResponse(carrinhos.salvar(new Carrinho(idUsuario, idRestaurante, agora())));
    }

    public CarrinhoResponseDTO buscar(UUID idUsuario) {
        return mapper.toResponse(carrinhoDo(idUsuario));
    }

    public CarrinhoResponseDTO adicionarItem(UUID idUsuario, AdicionarItemDTO dto) {
        Carrinho carrinho = carrinhoDo(idUsuario);
        ProdutoCatalogoDTO produto = cardapio.buscarProduto(dto.idProduto());
        if (!Boolean.TRUE.equals(produto.disponivel())) {
            throw Erros.invalido("O produto " + produto.nome() + " não está disponível.");
        }
        if (produto.restauranteId() == null || produto.restauranteId() != carrinho.getIdRestaurante()) {
            throw Erros.invalido("O produto pertence a outro restaurante.");
        }
        carrinho.adicionar(produto.id(), produto.nome(), produto.preco(), dto.quantidade(), agora());
        return mapper.toResponse(carrinho);
    }

    public CarrinhoResponseDTO atualizarQuantidade(UUID idUsuario, long idItem, int quantidade) {
        Carrinho carrinho = carrinhoDo(idUsuario);
        carrinho.alterarQuantidade(itemDo(carrinho, idItem), quantidade, agora());
        return mapper.toResponse(carrinho);
    }

    public CarrinhoResponseDTO removerItem(UUID idUsuario, long idItem) {
        Carrinho carrinho = carrinhoDo(idUsuario);
        carrinho.remover(itemDo(carrinho, idItem), agora());
        return mapper.toResponse(carrinho);
    }

    public CarrinhoResponseDTO esvaziar(UUID idUsuario) {
        Carrinho carrinho = carrinhoDo(idUsuario);
        carrinho.esvaziar(agora());
        return mapper.toResponse(carrinho);
    }

    public CarrinhoResponseDTO aplicarCupom(UUID idUsuario, String codigo) {
        Carrinho carrinho = carrinhoDo(idUsuario);
        CupomSimulado cupom = CupomSimulado.doCodigo(codigo)
                .orElseThrow(() -> Erros.invalido("Cupom inválido ou expirado."));
        carrinho.aplicarCupom(cupom, agora());
        return mapper.toResponse(carrinho);
    }

    public CarrinhoResponseDTO removerCupom(UUID idUsuario) {
        Carrinho carrinho = carrinhoDo(idUsuario);
        carrinho.removerCupom(agora());
        return mapper.toResponse(carrinho);
    }

    /** Carrinho do cliente; 404 se ele ainda não criou um. Usado também pelo checkout. */
    public Carrinho carrinhoDo(UUID idUsuario) {
        return carrinhos.buscarDoUsuario(idUsuario)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Carrinho não encontrado."));
    }

    /** Apaga o carrinho depois que o pedido é criado. */
    public void encerrar(UUID idUsuario) {
        carrinhos.removerDoUsuario(idUsuario);
    }

    private static ItemCarrinho itemDo(Carrinho carrinho, long idItem) {
        return carrinho.item(idItem)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Item " + idItem + " não encontrado no carrinho."));
    }

    private Instant agora() {
        return clock.instant();
    }
}
