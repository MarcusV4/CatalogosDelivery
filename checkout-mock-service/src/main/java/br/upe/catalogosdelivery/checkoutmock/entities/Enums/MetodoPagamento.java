package br.upe.catalogosdelivery.checkoutmock.entities.Enums;

import java.util.Arrays;
import java.util.Optional;

/** Formas de pagamento aceitas pelo Checkout. O pagamento em si é do Financeiro (Equipe 5). */
public enum MetodoPagamento {

    PIX("pix"),
    CARTAO_CREDITO("cartao_credito");

    private final String codigo;

    MetodoPagamento(String codigo) {
        this.codigo = codigo;
    }

    public String codigo() {
        return codigo;
    }

    public static Optional<MetodoPagamento> doCodigo(String codigo) {
        return Arrays.stream(values()).filter(metodo -> metodo.codigo.equals(codigo)).findFirst();
    }
}
