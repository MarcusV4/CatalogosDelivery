package br.upe.catalogosdelivery.checkoutmock.services;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Erros de regra do carrinho e do pedido; o GlobalExceptionHandler os devolve no formato padrão. */
final class Erros {

    private Erros() {
    }

    /** 400: requisição que o mock não aceita (item indisponível, cupom inválido, carrinho vazio). */
    static ResponseStatusException invalido(String mensagem) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
    }

    /** 409: conflito com o estado atual (carrinho já existe, restaurante fechado, abaixo do mínimo). */
    static ResponseStatusException conflito(String mensagem) {
        return new ResponseStatusException(HttpStatus.CONFLICT, mensagem);
    }
}
