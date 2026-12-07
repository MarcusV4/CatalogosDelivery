package br.upe.catalogosdelivery.checkoutmock.clients;

import br.upe.catalogosdelivery.checkoutmock.dto.ProdutoCatalogoDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ValidacaoItemDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.ValidacaoItensDTO;
import br.upe.catalogosdelivery.common.http.ClienteHttp;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;

/** Acesso HTTP ao serviço de Cardápio. */
@Component
public class CardapioClient {

    private final ClienteHttp http;

    public CardapioClient(
            @Value("${catalogo.servicos.cardapio.url}") String url,
            @Value("${catalogo.servicos.timeout:3s}") Duration timeout) {
        this.http = ClienteHttp.criar(Origem.NOME, "Cardápio", url, timeout);
    }

    /** O mesmo que o Carrinho do Checkout consulta a cada item adicionado. */
    public ProdutoCatalogoDTO buscarProduto(Long idProduto) {
        return http.get("/api/produtos/{id}", ProdutoCatalogoDTO.class,
                "Produto " + idProduto + " não encontrado no Cardápio.", idProduto);
    }

    /** Preço e disponibilidade atuais dos itens, conferidos ao fechar o pedido. */
    public List<ValidacaoItemDTO> validarItens(ValidacaoItensDTO itens) {
        List<ValidacaoItemDTO> resposta = http.post("/api/produtos/validacao", itens,
                new ParameterizedTypeReference<List<ValidacaoItemDTO>>() {}, "Itens não encontrados no Cardápio.");
        return resposta == null ? List.of() : resposta;
    }
}
