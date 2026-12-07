package br.upe.catalogosdelivery.checkoutmock.controllers;

import br.upe.catalogosdelivery.checkoutmock.dto.CheckoutRequestDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CheckoutResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.PedidoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.services.PedidoService;
import br.upe.catalogosdelivery.common.seguranca.ExigeAutenticacao;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** Rotas de Pedidos do Checkout (Equipe 3), simuladas. Não processa pagamento. */
@Tag(name = "Pedidos (simulado)", description = "Mesmas rotas de Pedidos do Checkout; o pedido fica aguardando pagamento")
@ApiResponse(responseCode = "403", description = "A conta não é de cliente (papel CLIENTE)")
@ExigeAutenticacao
@RestController
@RequestMapping("/pedidos")
public class PedidoController {

    private final PedidoService pedidoService;
    private final ClienteAtual cliente;

    public PedidoController(PedidoService pedidoService, ClienteAtual cliente) {
        this.pedidoService = pedidoService;
        this.cliente = cliente;
    }

    @PostMapping("/checkout")
    @Operation(summary = "Fechar o pedido a partir do carrinho",
            description = "Confere os itens (POST /api/produtos/validacao) e o funcionamento do restaurante "
                    + "(GET /api/restaurantes/{id}/funcionamento), soma a taxa de entrega e apaga o carrinho. "
                    + "O pedido fica pendente_pagamento: o pagamento é do Financeiro (Equipe 5).")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Pedido criado, aguardando pagamento"),
            @ApiResponse(responseCode = "400", description = "Método inválido, carrinho vazio ou item indisponível"),
            @ApiResponse(responseCode = "404", description = "O cliente não tem carrinho"),
            @ApiResponse(responseCode = "409", description = "Restaurante fechado ou abaixo do pedido mínimo"),
            @ApiResponse(responseCode = "503", description = "Cardápio ou Restaurantes fora do ar")
    })
    public ResponseEntity<CheckoutResponseDTO> realizarCheckout(@Valid @RequestBody CheckoutRequestDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(pedidoService.realizarCheckout(cliente.id(), dto));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Consultar um pedido do cliente")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Pedido"),
            @ApiResponse(responseCode = "403", description = "O pedido é de outro cliente, ou a conta não é de cliente"),
            @ApiResponse(responseCode = "404", description = "Pedido não encontrado")
    })
    public PedidoResponseDTO buscar(@PathVariable UUID id) {
        return pedidoService.buscar(cliente.id(), id);
    }
}
