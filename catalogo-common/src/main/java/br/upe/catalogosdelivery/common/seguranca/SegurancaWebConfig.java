package br.upe.catalogosdelivery.common.seguranca;

import br.upe.catalogosdelivery.common.web.RotasDaApi;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Registra o {@link AutenticacaoInterceptor} nas rotas da API ({@link RotasDaApi}), antes de qualquer outro. */
@Configuration
public class SegurancaWebConfig implements WebMvcConfigurer {

    private final ObjectProvider<ValidadorDeTokens> validador;
    private final String[] rotas;

    public SegurancaWebConfig(ObjectProvider<ValidadorDeTokens> validador, @Value(RotasDaApi.VALOR) String[] rotas) {
        this.validador = validador;
        this.rotas = rotas;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new AutenticacaoInterceptor(validador))
                .addPathPatterns(rotas)
                .order(Ordered.HIGHEST_PRECEDENCE);
    }
}
