package br.upe.catalogosdelivery.common.openapi;

import br.upe.catalogosdelivery.common.seguranca.ExigeAutenticacao;
import br.upe.catalogosdelivery.common.seguranca.RotaPublica;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.method.HandlerMethod;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class OpenApiSegurancaConfigTest {

    static class ControllerDeTeste {

        @PostMapping("/escrita")
        void escrita() {
        }

        @GetMapping("/leitura")
        void leitura() {
        }

        @ExigeAutenticacao
        @GetMapping("/leitura-do-usuario")
        void leituraDoUsuario() {
        }

        @RotaPublica
        @PostMapping("/escrita-publica")
        void escritaPublica() {
        }
    }

    private static HandlerMethod rota(String nome) throws NoSuchMethodException {
        return new HandlerMethod(new ControllerDeTeste(), ControllerDeTeste.class.getDeclaredMethod(nome));
    }

    @Test
    void escritaExigeToken() throws Exception {
        assertTrue(OpenApiSegurancaConfig.exigeToken(rota("escrita")));
    }

    @Test
    void leituraComumNaoExigeToken() throws Exception {
        assertFalse(OpenApiSegurancaConfig.exigeToken(rota("leitura")));
    }

    @Test
    void leituraComExigeAutenticacaoExigeToken() throws Exception {
        assertTrue(OpenApiSegurancaConfig.exigeToken(rota("leituraDoUsuario")));
    }

    @Test
    void escritaComRotaPublicaNaoExigeToken() throws Exception {
        assertFalse(OpenApiSegurancaConfig.exigeToken(rota("escritaPublica")));
    }
}
