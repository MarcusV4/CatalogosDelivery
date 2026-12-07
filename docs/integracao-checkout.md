# Integração com o Checkout

O Catálogo é a **fonte de verdade** de restaurantes, cardápios, preços e disponibilidade. Antes de
fechar um pedido, o Checkout (Equipe 3) consulta dois endpoints públicos (sem token), definidos na
#30. Os dois estão no Swagger, com exemplos, e a sequência completa está no
[diagrama de sequência do Checkout](diagramas/06-sequencia-checkout.md).

O Catálogo só informa os dados atuais. O cálculo do subtotal, a aplicação de promoções, a
comparação com o pedido mínimo e a criação do pedido são do Checkout.

## Validação de itens: `POST /api/produtos/validacao` (Cardápio)

Requisição: o restaurante do pedido e os itens do carrinho.

```json
{
  "restauranteId": 10,
  "itens": [
    { "itemId": 101, "quantidade": 2 },
    { "itemId": 102, "quantidade": 1 }
  ]
}
```

Resposta `200`: um resultado por item, na mesma ordem.

```json
[
  { "itemId": 101, "existe": true, "disponivel": true, "preco": 2590, "restauranteId": 10, "nome": "Pizza Calabresa" },
  { "itemId": 102, "existe": false, "disponivel": false, "preco": null, "restauranteId": null, "nome": null }
]
```

- `preco` é em centavos. Item inexistente, ou de um cardápio excluído, volta com `existe: false`.
- Item indisponível volta com `existe: true` e `disponivel: false`. Cabe ao Checkout recusar o pedido.
- Responde `400` quando falta `restauranteId` ou a lista de itens está vazia, quando um
  item não tem `itemId` ou tem `quantidade` menor que 1, e quando algum item pertence a
  outro restaurante.
- É um `POST` porque a consulta leva uma lista de itens no corpo, mas não altera nada. Por isso
  é pública (`@RotaPublica`), como as leituras.

## Funcionamento do restaurante: `GET /api/restaurantes/{id}/funcionamento` (Restaurantes)

Resposta `200`:

```json
{
  "status": "ABERTO",
  "abertoAgora": true,
  "diaSemana": "SEGUNDA",
  "horarios": [
    { "diaSemana": "SEGUNDA", "horaAbertura": "11:00:00", "horaFechamento": "23:00:00" }
  ],
  "pedidoMinimo": 2000
}
```

- `abertoAgora` só é `true` com status `ABERTO` e o horário atual (em `America/Recife`)
  dentro de um dos horários de hoje.
- `horarios` traz só os horários de hoje, e vem vazio quando o restaurante não abre no dia.
- `pedidoMinimo` é o valor mínimo dos itens, em centavos e sem a taxa de entrega; `null`
  quando não há mínimo. O Catálogo só informa o valor: comparar com o total do carrinho e
  recusar o pedido cabe ao Checkout.
- Restaurante inexistente responde `404` com `"Restaurante {id} não encontrado."`.

## Logs da integração

Além do log de requisições (veja [Logs de integração](../README.md#logs-de-integração)), cada
consulta do Checkout gera uma linha própria, que serve de prova da integração:

```text
[Cardápio] <= POST /api/produtos/validacao -> 200 em 37 ms (origem: <User-Agent do Checkout>, <IP do Checkout>)
[Cardápio] Checkout consultou itens [101, 102] do restaurante 10
[Restaurantes] Checkout consultou o funcionamento do restaurante 10: status=ABERTO, abertoAgora=true, pedidoMinimo=2000
```

## Checkout simulado (apresentação)

O Checkout da Equipe 3 ainda não tem deploy nem front. Para mostrar o fluxo completo (sacola →
pedido), o módulo `checkout-mock-service` **simula** o serviço deles, seguindo o contrato do
repositório da Equipe 3 (LKS-16/Checkout). **Não é o serviço da Equipe 3** e não substitui a
integração real: quando o Checkout deles estiver no ar, o front passa a apontar para ele.

- Porta `8007` (`CHECKOUT_MOCK_PORT`), Swagger em <http://localhost:8007/swagger-ui.html>.
- No Compose local, sobe em modo `mock`, como Restaurantes e Cardápio: use um token com `role`
  `CLIENTE`. A porta fica só em `127.0.0.1`.
- Sem banco: carrinhos e pedidos ficam em memória e somem quando o serviço reinicia.
- Todas as rotas exigem o token de uma conta `CLIENTE` da Identidade; o cliente é o `sub` do token.
  Contas de loja, entregador ou admin recebem `403`.
- Cada produto pode ter no máximo 99 unidades no carrinho (`400` acima disso).
- Requisições simultâneas do mesmo cliente são atendidas uma de cada vez: dois checkouts ao mesmo
  tempo geram um só pedido, e o segundo recebe `404` porque o carrinho já virou pedido.
- Não há pagamento (é da Equipe 5, Financeiro): o pedido termina em `pendente_pagamento`.

| Rota | O que faz |
|---|---|
| `POST /carrinhos?idRestaurante=` | Cria o carrinho do cliente para um restaurante (`201`) |
| `GET /carrinhos` | Carrinho do cliente |
| `POST /carrinhos/itens` | Adiciona `{idProduto, quantidade}` com o nome e o preço atuais do Cardápio (`201`) |
| `PUT` / `DELETE /carrinhos/itens/{idItem}` | Altera a quantidade (`{quantidade}`) ou remove o item |
| `DELETE /carrinhos/itens` | Esvazia o carrinho |
| `PUT` / `DELETE /carrinhos/cupom` | Aplica (`{codigo}`) ou remove o cupom |
| `POST /pedidos/checkout` | Fecha o pedido com `{metodo: "pix" \| "cartao_credito", cartao?}` (`201`) |
| `GET /pedidos/{id}` | Pedido do cliente (`403` para outro cliente) |

No checkout, o mock usa os dois endpoints acima: confere os itens em `POST /api/produtos/validacao`
(com os preços atuais) e o restaurante em `GET /api/restaurantes/{id}/funcionamento` (fechado ou
abaixo do pedido mínimo responde `409`). O pedido mínimo vale para o subtotal dos itens, antes do
desconto do cupom e sem a taxa de entrega. A taxa de entrega vem de `GET /api/restaurantes/{id}`.
Cupons de teste, os do protótipo: `PRIMEIRA` (15%) e `ZEPPEL10` (10%).

### Diferenças em relação ao Checkout da Equipe 3

- O **total do pedido soma a taxa de entrega** (subtotal − desconto + taxa), como no protótipo. No
  carrinho, `total` continua sem a taxa, como no contrato deles.
- `POST /carrinhos` substitui um carrinho **vazio** (para trocar de restaurante); com itens,
  responde `409`, como o deles.
- `GET /pedidos/{id}` devolve, além dos campos deles (`id`, `cliente_id`, `restaurante_id`,
  `valor_total_centavos`, `status`), os itens, o subtotal, o desconto, a taxa, o cupom, o método e
  `criado_em`, para a tela do pedido.
- Datas em ISO 8601 UTC com `Z`, como no resto do Catálogo.
- O Checkout deles ainda não chama `/api/produtos/validacao` nem `/funcionamento`, e tem a URL do
  Cardápio fixa em `localhost:8005`, que colide com as nossas portas (8005–8007).
