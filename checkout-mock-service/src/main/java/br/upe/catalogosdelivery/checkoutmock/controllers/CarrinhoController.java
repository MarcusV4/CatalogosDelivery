package br.upe.catalogosdelivery.checkoutmock.controllers;

import br.upe.catalogosdelivery.checkoutmock.dto.AdicionarItemDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.AplicarCupomDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.AtualizarQuantidadeDTO;
import br.upe.catalogosdelivery.checkoutmock.dto.CarrinhoResponseDTO;
import br.upe.catalogosdelivery.checkoutmock.services.CarrinhoService;
import br.upe.catalogosdelivery.common.seguranca.ExigeAutenticacao;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Rotas do Carrinho do Checkout (Equipe 3), simuladas. O carrinho é do cliente do token. */
@Tag(name = "Carrinho (simulado)", description = "Mesmas rotas do Carrinho do Checkout; dados em memória")
@ApiResponse(responseCode = "403", description = "A conta não é de cliente (papel CLIENTE)")
@ExigeAutenticacao
@RestController
@RequestMapping("/carrinhos")
public class CarrinhoController {

    private final CarrinhoService carrinhoService;
    private final ClienteAtual cliente;

    public CarrinhoController(CarrinhoService carrinhoService, ClienteAtual cliente) {
        this.carrinhoService = carrinhoService;
        this.cliente = cliente;
    }

    @PostMapping
    @Operation(summary = "Criar o carrinho do cliente para um restaurante",
            description = "Um carrinho vazio é substituído; um carrinho com itens responde 409.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Carrinho criado"),
            @ApiResponse(responseCode = "400", description = "Restaurante inválido"),
            @ApiResponse(responseCode = "409", description = "O cliente já tem um carrinho com itens")
    })
    public ResponseEntity<CarrinhoResponseDTO> criar(@RequestParam Long idRestaurante) {
        return ResponseEntity.status(HttpStatus.CREATED).body(carrinhoService.criar(cliente.id(), idRestaurante));
    }

    @GetMapping
    @Operation(summary = "Consultar o carrinho do cliente")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Carrinho com subtotal, desconto e total"),
            @ApiResponse(responseCode = "404", description = "O cliente não tem carrinho")
    })
    public CarrinhoResponseDTO buscar() {
        return carrinhoService.buscar(cliente.id());
    }

    @DeleteMapping
    @Operation(summary = "Apagar o carrinho do cliente",
            description = "Apaga itens e cupom, para o cliente criar o carrinho de outro restaurante. "
                    + "Responde 204 mesmo se o cliente não tiver carrinho.")
    @ApiResponse(responseCode = "204", description = "Carrinho apagado")
    public ResponseEntity<Void> excluir() {
        carrinhoService.excluir(cliente.id());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/itens")
    @Operation(summary = "Adicionar item",
            description = "Consulta o produto no Cardápio (GET /api/produtos/{id}); soma a quantidade se ele já estiver no carrinho.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Item adicionado"),
            @ApiResponse(responseCode = "400", description = "Produto indisponível, de outro restaurante ou acima de 99 unidades"),
            @ApiResponse(responseCode = "404", description = "Carrinho ou produto não encontrado"),
            @ApiResponse(responseCode = "503", description = "Cardápio fora do ar")
    })
    public ResponseEntity<CarrinhoResponseDTO> adicionarItem(@Valid @RequestBody AdicionarItemDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(carrinhoService.adicionarItem(cliente.id(), dto));
    }

    @PutMapping("/itens/{idItem}")
    @Operation(summary = "Alterar a quantidade de um item")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Quantidade alterada"),
            @ApiResponse(responseCode = "400", description = "Quantidade inválida"),
            @ApiResponse(responseCode = "404", description = "Carrinho ou item não encontrado")
    })
    public CarrinhoResponseDTO atualizarQuantidade(@PathVariable long idItem,
                                                   @Valid @RequestBody AtualizarQuantidadeDTO dto) {
        return carrinhoService.atualizarQuantidade(cliente.id(), idItem, dto.quantidade());
    }

    @DeleteMapping("/itens/{idItem}")
    @Operation(summary = "Remover um item")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Item removido"),
            @ApiResponse(responseCode = "404", description = "Carrinho ou item não encontrado")
    })
    public CarrinhoResponseDTO removerItem(@PathVariable long idItem) {
        return carrinhoService.removerItem(cliente.id(), idItem);
    }

    @DeleteMapping("/itens")
    @Operation(summary = "Esvaziar o carrinho")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Carrinho vazio"),
            @ApiResponse(responseCode = "404", description = "O cliente não tem carrinho")
    })
    public CarrinhoResponseDTO esvaziar() {
        return carrinhoService.esvaziar(cliente.id());
    }

    @PutMapping("/cupom")
    @Operation(summary = "Aplicar cupom", description = "Cupons do mock: PRIMEIRA (15%) e ZEPPEL10 (10%).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Cupom aplicado"),
            @ApiResponse(responseCode = "400", description = "Cupom inválido"),
            @ApiResponse(responseCode = "404", description = "O cliente não tem carrinho")
    })
    public CarrinhoResponseDTO aplicarCupom(@Valid @RequestBody AplicarCupomDTO dto) {
        return carrinhoService.aplicarCupom(cliente.id(), dto.codigo());
    }

    @DeleteMapping("/cupom")
    @Operation(summary = "Remover o cupom")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Cupom removido"),
            @ApiResponse(responseCode = "404", description = "O cliente não tem carrinho")
    })
    public CarrinhoResponseDTO removerCupom() {
        return carrinhoService.removerCupom(cliente.id());
    }
}
