package br.upe.catalogosdelivery.common.seguranca;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Exige o token de usuário também nas leituras ({@code GET}) da rota. Use em consultas que
 * pertencem ao usuário, como o carrinho e os pedidos do cliente no mock do Checkout.
 * Escritas já exigem token; {@link RotaPublica} tem precedência sobre esta anotação.
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.METHOD, ElementType.TYPE})
public @interface ExigeAutenticacao {
}
