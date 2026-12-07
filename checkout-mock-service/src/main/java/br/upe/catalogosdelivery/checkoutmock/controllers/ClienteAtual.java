package br.upe.catalogosdelivery.checkoutmock.controllers;

import br.upe.catalogosdelivery.common.excecoes.AcessoNegadoException;
import br.upe.catalogosdelivery.common.seguranca.UsuarioAtual;
import br.upe.catalogosdelivery.common.seguranca.UsuarioAutenticado;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.UUID;

/**
 * Conta do cliente logado ({@code sub} do token), dona do carrinho e dos pedidos. Só contas com o
 * papel {@code CLIENTE} compram: loja, entregador e admin recebem 403.
 */
@Component
class ClienteAtual {

    static final String PAPEL_CLIENTE = "CLIENTE";

    private final UsuarioAtual usuarioAtual;

    ClienteAtual(UsuarioAtual usuarioAtual) {
        this.usuarioAtual = usuarioAtual;
    }

    UUID id() {
        UsuarioAutenticado usuario = usuarioAtual.obter();
        if (!usuario.possuiAlgumPapel(Set.of(PAPEL_CLIENTE))) {
            throw new AcessoNegadoException("Somente contas de cliente podem usar o carrinho e fazer pedidos.");
        }
        return UUID.fromString(usuario.contaId());
    }
}
