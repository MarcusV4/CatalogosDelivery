package br.upe.catalogosdelivery.checkoutmock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class CheckoutMockTimeConfig {

    @Bean
    Clock checkoutMockClock() {
        return Clock.systemUTC();
    }
}
