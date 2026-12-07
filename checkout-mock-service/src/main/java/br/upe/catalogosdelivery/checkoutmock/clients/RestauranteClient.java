package br.upe.catalogosdelivery.checkoutmock.clients;

import br.upe.catalogosdelivery.checkoutmock.dto.FuncionamentoDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.RestauranteDTO;
import br.upe.catalogosdelivery.common.http.ClienteHttp;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;

/** Acesso HTTP ao serviço de Restaurantes. */
@Component
public class RestauranteClient {

    private final ClienteHttp http;

    public RestauranteClient(
            @Value("${catalogo.servicos.restaurantes.url}") String url,
            @Value("${catalogo.servicos.timeout:3s}") Duration timeout) {
        this.http = ClienteHttp.criar(Origem.NOME, "Restaurantes", url, timeout);
    }

    /** Se o restaurante está aberto agora e o pedido mínimo (contrato do Checkout). */
    public FuncionamentoDTO buscarFuncionamento(Long idRestaurante) {
        return http.get("/api/restaurantes/{id}/funcionamento", FuncionamentoDTO.class,
                mensagemNaoEncontrado(idRestaurante), idRestaurante);
    }

    /** Dados do restaurante; o pedido usa a taxa de entrega. */
    public RestauranteDTO buscarRestaurante(Long idRestaurante) {
        return http.get("/api/restaurantes/{id}", RestauranteDTO.class, mensagemNaoEncontrado(idRestaurante),
                idRestaurante);
    }

    private static String mensagemNaoEncontrado(Long idRestaurante) {
        return "Restaurante " + idRestaurante + " não encontrado.";
    }
}
