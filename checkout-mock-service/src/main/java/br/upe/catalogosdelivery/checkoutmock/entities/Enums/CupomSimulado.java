package br.upe.catalogosdelivery.checkoutmock.entities.Enums;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;

/** Cupons fixos do mock, os mesmos do protótipo. No Checkout real, eles vêm do serviço de Promoções. */
public enum CupomSimulado {

    PRIMEIRA(15),
    ZEPPEL10(10);

    private static final long CEM_POR_CENTO = 100;

    private final long percentual;

    CupomSimulado(long percentual) {
        this.percentual = percentual;
    }

    /** Desconto em centavos sobre o subtotal, arredondado para o centavo mais próximo. */
    public long descontoSobre(long subtotalCentavos) {
        return (subtotalCentavos * percentual + CEM_POR_CENTO / 2) / CEM_POR_CENTO;
    }

    /** Ignora espaços e maiúsculas/minúsculas. */
    public static Optional<CupomSimulado> doCodigo(String codigo) {
        String normalizado = codigo == null ? "" : codigo.trim().toUpperCase(Locale.ROOT);
        return Arrays.stream(values()).filter(cupom -> cupom.name().equals(normalizado)).findFirst();
    }
}
