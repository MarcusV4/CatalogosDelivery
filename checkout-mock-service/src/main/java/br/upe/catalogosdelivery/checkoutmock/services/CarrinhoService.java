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
import java.util.function.Function;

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
     * Cria o carrinho do cliente. Diferença do Checkout real: um carrinho vazio é substituído, em vez
     * de responder 409 (no real, para trocar de restaurante, o cliente apaga o carrinho antes).
     * É {@code synchronized} para duas criações simultâneas não deixarem dois carrinhos.
     */
    public synchronized CarrinhoResponseDTO criar(UUID idUsuario, Long idRestaurante) {
        if (idRestaurante == null || idRestaurante <= 0) {
            throw Erros.invalido("O ID do restaurante é obrigatório e deve ser positivo.");
        }
        carrinhos.buscarDoUsuario(idUsuario).ifPresent(CarrinhoService::substituirSeVazio);
        Carrinho novo = new Carrinho(idUsuario, idRestaurante, agora());
        CarrinhoResponseDTO resposta = mapper.toResponse(novo);
        carrinhos.salvar(novo);
        return resposta;
    }

    public CarrinhoResponseDTO buscar(UUID idUsuario) {
        return comCarrinho(idUsuario, mapper::toResponse);
    }

    public CarrinhoResponseDTO adicionarItem(UUID idUsuario, AdicionarItemDTO dto) {
        return comCarrinho(idUsuario, carrinho -> {
            ProdutoCatalogoDTO produto = cardapio.buscarProduto(dto.idProduto());
            if (!Boolean.TRUE.equals(produto.disponivel())) {
                throw Erros.invalido("O produto " + produto.nome() + " não está disponível.");
            }
            if (produto.restauranteId() == null || produto.restauranteId() != carrinho.getIdRestaurante()) {
                throw Erros.invalido("O produto pertence a outro restaurante.");
            }
            if (carrinho.quantidadeDo(produto.id()) + dto.quantidade() > Carrinho.QUANTIDADE_MAXIMA_POR_ITEM) {
                throw Erros.invalido("Cada produto pode ter no máximo "
                        + Carrinho.QUANTIDADE_MAXIMA_POR_ITEM + " unidades no carrinho.");
            }
            carrinho.adicionar(produto.id(), produto.nome(), produto.preco(), dto.quantidade(), agora());
            return mapper.toResponse(carrinho);
        });
    }

    public CarrinhoResponseDTO atualizarQuantidade(UUID idUsuario, long idItem, int quantidade) {
        return comCarrinho(idUsuario, carrinho -> {
            carrinho.alterarQuantidade(itemDo(carrinho, idItem), quantidade, agora());
            return mapper.toResponse(carrinho);
        });
    }

    public CarrinhoResponseDTO removerItem(UUID idUsuario, long idItem) {
        return comCarrinho(idUsuario, carrinho -> {
            carrinho.remover(itemDo(carrinho, idItem), agora());
            return mapper.toResponse(carrinho);
        });
    }

    public CarrinhoResponseDTO esvaziar(UUID idUsuario) {
        return comCarrinho(idUsuario, carrinho -> {
            carrinho.esvaziar(agora());
            return mapper.toResponse(carrinho);
        });
    }

    /** Apaga o carrinho do cliente (itens e cupom); não faz nada se ele não tiver um. */
    public void excluir(UUID idUsuario) {
        carrinhos.buscarDoUsuario(idUsuario).ifPresent(this::encerrar);
    }

    public CarrinhoResponseDTO aplicarCupom(UUID idUsuario, String codigo) {
        CupomSimulado cupom = CupomSimulado.doCodigo(codigo)
                .orElseThrow(() -> Erros.invalido("Cupom inválido ou expirado."));
        return comCarrinho(idUsuario, carrinho -> {
            carrinho.aplicarCupom(cupom, agora());
            return mapper.toResponse(carrinho);
        });
    }

    public CarrinhoResponseDTO removerCupom(UUID idUsuario) {
        return comCarrinho(idUsuario, carrinho -> {
            carrinho.removerCupom(agora());
            return mapper.toResponse(carrinho);
        });
    }

    /**
     * Executa a ação com o carrinho do cliente travado, para requisições simultâneas (clique duplo,
     * dois checkouts) não se misturarem. Usado também pelo checkout. 404 se o cliente não tem
     * carrinho, inclusive quando ele foi encerrado enquanto esta requisição esperava a vez.
     */
    public <T> T comCarrinho(UUID idUsuario, Function<Carrinho, T> acao) {
        Carrinho carrinho = carrinhos.buscarDoUsuario(idUsuario).orElseThrow(CarrinhoService::semCarrinho);
        synchronized (carrinho) {
            if (carrinho.estaEncerrado()) {
                throw semCarrinho();
            }
            return acao.apply(carrinho);
        }
    }

    /** Apaga o carrinho depois que o pedido é criado. */
    public void encerrar(Carrinho carrinho) {
        synchronized (carrinho) {
            carrinho.encerrar();
            carrinhos.remover(carrinho);
        }
    }

    private static void substituirSeVazio(Carrinho atual) {
        synchronized (atual) {
            if (!atual.estaVazio()) {
                throw Erros.conflito("Usuário já possui um carrinho com itens.");
            }
            atual.encerrar();
        }
    }

    private static RecursoNaoEncontradoException semCarrinho() {
        return new RecursoNaoEncontradoException("Carrinho não encontrado.");
    }

    private static ItemCarrinho itemDo(Carrinho carrinho, long idItem) {
        return carrinho.item(idItem)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Item " + idItem + " não encontrado no carrinho."));
    }

    private Instant agora() {
        return clock.instant();
    }
}
