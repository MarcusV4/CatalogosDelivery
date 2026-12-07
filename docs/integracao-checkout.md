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
