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

## Checkout da Equipe 3 (publicado)

Desde 08/12/2026, o front publicado fecha o pedido pelo Checkout da Equipe 3
([LKS-16/Checkout](https://github.com/LKS-16/Checkout)):

| Serviço | URL | Usado pelo front para |
|---|---|---|
| Carrinho | <https://carrinho-cw71.onrender.com> ([Swagger](https://carrinho-cw71.onrender.com/swagger-ui/index.html)) | `/carrinhos`: sincronizar a sacola e aplicar o cupom |
| Pedidos | <https://pedidos-s7yv.onrender.com> ([Swagger](https://pedidos-s7yv.onrender.com/swagger-ui/index.html)) | `POST /pedidos/checkout` e `GET /pedidos/{id}` |
| Promoções | <https://promocoes-hr0x.onrender.com> ([Swagger](https://promocoes-hr0x.onrender.com/swagger-ui/index.html)) | Não é chamado pelo front: o Carrinho valida os cupons nele (`GET /cupons` lista os existentes) |

- O front lê as URLs de `VITE_API_CARRINHO_URL` e `VITE_API_PEDIDOS_URL`, gravadas no build
  ([deploy no Render](deploy-render.md#urls-do-checkout-no-frontend-publicado)).
- O token é o mesmo do login: o Checkout valida em `POST /v1/tokens/validar` da Identidade, como o
  Catálogo.
- O Carrinho chama o nosso `POST /api/produtos/validacao` (servidor a servidor, sem CORS) e guarda o
  nome e o preço do Cardápio. O Pedidos cobra pelo Pagamentos (Equipe 5): `pago` quando aprovado;
  se o Pagamentos falhar, o pedido fica `pendente_pagamento`.
- Para o navegador chamar os dois serviços, a Equipe 3 liberou o CORS para
  `https://catalogo-delivery.onrender.com` e `http://localhost:5173`
  ([LKS-16/Checkout#20](https://github.com/LKS-16/Checkout/issues/20)) e criou `DELETE /carrinhos`
  ([#21](https://github.com/LKS-16/Checkout/issues/21)).
- Ao sincronizar a sacola, o front reaproveita o carrinho do mesmo restaurante, porque o
  `POST /carrinhos` deles responde `409` se o cliente já tem carrinho. Se o carrinho for de outro
  restaurante, a sacola mostra "Seu carrinho no Checkout é de outro restaurante..." (o front ainda
  não usa o `DELETE /carrinhos`).

### Diferenças em relação ao Checkout simulado

- **O total do pedido não inclui a taxa de entrega** (é subtotal − desconto). A sacola mostra o
  total com a taxa, então o valor da página do pedido sai menor. Pendente com a Equipe 3
  ([LKS-16/Checkout#12](https://github.com/LKS-16/Checkout/issues/12)): a taxa está em
  `GET /api/restaurantes/{id}`, campo `taxaEntrega`.
- O checkout não confere se o restaurante está aberto nem o pedido mínimo; a sacola bloqueia esses
  casos no front.
- `GET /pedidos/{id}` devolve só `id`, `cliente_id`, `restaurante_id`, `valor_total_centavos` e
  `status`: a página do pedido mostra o status e o total.
- Os cupons são os do Promoções deles; `PRIMEIRA` e `ZEPPEL10` só existem no simulado.
- Não exige papel `CLIENTE`: qualquer token válido usa o carrinho.

### Voltar para o Checkout simulado

Em **catalogo-delivery → Environment** no Render, trocar as duas variáveis para
`https://catalogo-checkout-mock.onrender.com` e salvar com **Save, rebuild, and deploy**.

## Checkout simulado (Compose local e plano de volta)

O módulo `checkout-mock-service` **simula** o Checkout da Equipe 3, seguindo o contrato do
repositório deles. **Não é o serviço da Equipe 3.** Ele foi feito para a apresentação, quando o
Checkout deles ainda não estava no ar; hoje é o Checkout do Compose local e continua publicado em
`https://catalogo-checkout-mock.onrender.com` como plano de volta.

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

### Diferenças do simulado em relação ao Checkout da Equipe 3

- O **total do pedido soma a taxa de entrega** (subtotal − desconto + taxa), como no protótipo. No
  carrinho, `total` continua sem a taxa, como no contrato deles.
- `POST /carrinhos` substitui um carrinho **vazio** (para trocar de restaurante); com itens,
  responde `409`. O deles responde `409` sempre que o cliente já tem carrinho e tem
  `DELETE /carrinhos`, que o simulado não tem.
- `GET /pedidos/{id}` devolve, além dos campos deles (`id`, `cliente_id`, `restaurante_id`,
  `valor_total_centavos`, `status`), os itens, o subtotal, o desconto, a taxa, o cupom, o método e
  `criado_em`, para a tela do pedido.
- Datas em ISO 8601 UTC com `Z`, como no resto do Catálogo.
- O simulado confere o funcionamento e o pedido mínimo no checkout e não processa pagamento (o
  pedido termina em `pendente_pagamento`); o deles não confere o funcionamento e cobra pelo
  Pagamentos (Equipe 5).
