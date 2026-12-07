package br.upe.catalogosdelivery.checkoutmock;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.info.Info;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Simulação do Checkout (Equipe 3), usada para demonstrar o pedido enquanto o serviço real não
 * está publicado. Segue as rotas e os JSONs do repositório do Checkout, guarda os dados em memória
 * e consulta o Cardápio e o Restaurantes via HTTP. Não é o serviço da Equipe 3 e não processa
 * pagamento, que é do Financeiro (Equipe 5).
 */
@OpenAPIDefinition(info = @Info(
		title = "Checkout simulado (mock do Catálogo)",
		description = "Simulação do Checkout da Equipe 3 para a demonstração: carrinho, cupom e pedido. "
				+ "Dados em memória; o pedido fica aguardando o pagamento, que é do Financeiro.",
		version = "1.0.0"))
@SpringBootApplication(scanBasePackages = {
		"br.upe.catalogosdelivery.checkoutmock",
		"br.upe.catalogosdelivery.common"
})
public class CheckoutMockApplication {

	public static void main(String[] args) {
		SpringApplication.run(CheckoutMockApplication.class, args);
	}

}
