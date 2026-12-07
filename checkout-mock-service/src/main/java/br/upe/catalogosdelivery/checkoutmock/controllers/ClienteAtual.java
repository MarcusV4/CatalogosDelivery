package br.upe.catalogosdelivery.checkoutmock.controllers;

import br.upe.catalogosdelivery.common.seguranca.UsuarioAtual;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Conta do cliente logado ({@code sub} do token), dona do carrinho e dos pedidos. */
@Component
class ClienteAtual {

    private final UsuarioAtual usuarioAtual;

    ClienteAtual(UsuarioAtual usuarioAtual) {
        this.usuarioAtual = usuarioAtual;
    }

    UUID id() {
        return UUID.fromString(usuarioAtual.obter().contaId());
    }
}
