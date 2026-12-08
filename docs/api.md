# API do Catálogo: endpoints e regras

O resumo das rotas está no [README](../README.md#endpoints). Aqui ficam os detalhes de cada
serviço. A especificação completa, com exemplos, está no Swagger de cada serviço.

## Convenções

### Valores monetários

Todos os valores monetários da API são inteiros em centavos: `2590` representa R$ 25,90
([ADR 0008](adr/0008-centavos-e-iso-8601.md)). Valem para `preco` (produto, adicional, busca e
validação para o Checkout), `taxaEntrega` e `pedidoMinimo` (restaurante). Requisições com preço
decimal ou negativo são recusadas.

- `taxaEntrega` é só a taxa fixa informada pelo restaurante; o cálculo de frete pertence à
  Logística (Equipe 4). Ela é de no mínimo `500` (R$ 5,00), o valor fixo do frete da Logística, e
  não existe entrega grátis (#130). A migração `V4` do Restaurantes passou todas as taxas já
  gravadas para `500`.
- `pedidoMinimo` (#79) é o valor mínimo dos itens do pedido, sem a taxa de entrega, e fica `null`
  quando o restaurante não exige mínimo. No acordo com a Identidade, o Catálogo é a fonte oficial
  desse valor; o Perfis não o guarda mais.

### Datas e horários

As APIs usam ISO 8601. Horários de funcionamento são enviados como `HH:mm:ss`
(por exemplo, `18:00:00`) e o dia da semana usa os valores do enum `DiaSemana`
(`DOMINGO` a `SABADO`). `GET` e `PUT /api/restaurantes/{id}/horarios` devolvem
os dias nessa ordem da semana, seja qual for a ordem de envio; um dia sem
horário não aparece na lista. Instantes, como `excluidoEm`, usam UTC com `Z`
(por exemplo, `2026-08-24T14:30:00Z`). Não envie datas em formato regional.

Os horários de funcionamento representam a hora local de `America/Recife`, o fuso usado no
cálculo de `abertoAgora`. Instantes gravados e serializados usam UTC.

### Erros

Todo erro sai no formato `{"erro": true, "mensagem": "..."}`, com o código HTTP adequado (veja
[Resiliência](../README.md#resiliência)). Campos inválidos retornam `400` com a lista
`campo: mensagem` em `mensagem`.

## Rotas

| Serviço | Método e rota | Descrição |
|---|---|---|
| Restaurantes | `POST/GET /api/restaurantes`, `GET/PUT/DELETE /api/restaurantes/{id}` | Cadastro, consulta, atualização e desativação lógica (`DELETE` retorna 204) |
| Restaurantes | `PATCH /api/restaurantes/{id}/status` | Altera o status do restaurante |
| Restaurantes | `GET/PUT /api/restaurantes/{id}/horarios` | Consulta ou substitui os horários da semana; dias omitidos ficam fechados |
| Restaurantes | `GET /api/restaurantes/{id}/funcionamento` | Status, se está aberto agora, os horários de hoje e o pedido mínimo (para o Checkout) |
| Cardápio | `GET /api/produtos` | Todos os itens (usado pela Busca) |
| Cardápio | `DELETE /api/cardapios/restaurante/{restauranteId}` | Exclui logicamente o cardápio de um restaurante (rota administrativa; o Restaurantes não a chama) |
| Cardápio | `GET/POST /api/restaurantes/{restauranteId}/cardapio` | Consulta ou cadastra itens do cardápio |
| Cardápio | `GET/PUT/PATCH/DELETE /api/produtos/{id}` | Consulta, altera ou exclui um produto |
| Cardápio | `PATCH /api/produtos/{id}/disponibilidade` | Altera a disponibilidade de um produto |
| Cardápio | `GET /api/categorias` | Enum de categorias de produtos |
| Cardápio | `GET/POST /api/produtos/{produtoId}/adicionais` | Lista ou cria extras de um produto |
| Cardápio | `PUT/PATCH/DELETE /api/produtos/{produtoId}/adicionais/{adicionalId}` | Altera ou exclui um extra |
| Cardápio | `PATCH /api/produtos/{produtoId}/adicionais/{adicionalId}/disponibilidade` | Altera a disponibilidade de um extra |
| Cardápio | `POST /api/produtos/{restauranteId}` | Rota antiga de cadastro, obsoleta; use `POST /api/restaurantes/{id}/cardapio` |
| Cardápio | `POST /api/produtos/validacao` | Valida existência, disponibilidade, preço e restaurante dos itens para o Checkout |
| Busca | `GET /api/busca/restaurantes?nome=&categoria=&status=&abertoAgora=&page=&size=&sort=` | Busca de restaurantes |
| Busca | `GET /api/busca/itens?nome=&categoria=&precoMin=&precoMax=&disponivel=&restauranteId=&categoriaRestaurante=&abertoAgora=&page=&size=&sort=` | Busca de pratos ("Buscar Prato") |

Todas as escritas (`POST`, `PUT`, `PATCH`, `DELETE`) de Restaurantes e Cardápio exigem o token de
uma conta `LOJA` dona do restaurante, exceto `POST /api/produtos/validacao`. Veja
[Autenticação](autenticacao.md).

## Restaurantes

As respostas de restaurantes incluem endereço, telefone, taxa em centavos, tempo estimado,
`pedidoMinimo`, `ownerUserId` e `abertoAgora`. Este último só é `true` quando o status é `ABERTO` e
o horário local de `America/Recife` está dentro do intervalo cadastrado. Os intervalos não podem
cruzar a meia-noite.

No cadastro (`POST`) e na atualização (`PUT`), só `complemento`, `urlImagem` e `pedidoMinimo` são
opcionais (no `PUT`, `pedidoMinimo` nulo ou ausente remove o mínimo). `estado` é a sigla de 2 letras
(gravada em maiúsculas), `cep` segue `00000-000` ou `00000000`, `restauranteTelefone` tem 10 ou 11
dígitos sem máscara (`81999990000`), `restauranteNome` tem no máximo 120 caracteres e
`restauranteDesc` no máximo 200, `taxaEntrega` é `>= 500`
(mensagem "A taxa de entrega deve ser de no mínimo R$ 5,00."), `pedidoMinimo` é `>= 0` e os tempos estimados são `> 0`. O cadastro não recebe `statusRestaurante`: todo restaurante nasce `ABERTO`, e outro status
é definido pelo `PATCH .../status`. Em `PUT .../horarios`, cada item exige `diaSemana`,
`horaAbertura` e `horaFechamento`.

O dono é a conta do token: nenhuma rota recebe `ownerUserId`, nem no JSON nem na URL, e só a conta
dona altera o restaurante. Nas rotas por id (`/api/restaurantes/{id}`, `/{id}/status` e
`/{id}/horarios`), com o token, um restaurante inexistente responde
`404 {"erro": true, "mensagem": "Restaurante {id} não encontrado."}` antes das outras verificações:
corpo inválido ou conta que não é a dona não viram `400` nem `403`. Um id não numérico (ex.:
`/api/restaurantes/abc`) responde `400`.

**Exclusão lógica.** `DELETE /api/restaurantes/{id}` muda o status para `INDISPONIVEL` e não remove
o cardápio do outro serviço. O restaurante desativado sai de `GET /api/restaurantes` e, por
consequência, da Busca, junto com seus itens, mas continua acessível por id. Ele não recebe novos
produtos (o cadastro responde `409`). O cardápio é preservado, então o restaurante pode ser
reativado com `PATCH /api/restaurantes/{id}/status`.

## Cardápio

O cardápio do restaurante é criado automaticamente no primeiro produto. Antes de cada escrita, o
Cardápio consulta o restaurante em `GET /api/restaurantes/{id}` para confirmar que ele existe e que
a conta do token é a dona.

`GET /api/produtos/{id}` consulta um **produto**. A antiga listagem
`GET /api/produtos/{restauranteId}` foi removida, pois teria o mesmo caminho;
use `GET /api/restaurantes/{restauranteId}/cardapio`. A Busca continua usando
`GET /api/produtos`, e a seed usa a rota do cardápio.

O `nome` do produto tem no máximo 120 caracteres e a `descricao`, opcional, no máximo 200, no
cadastro, no `PUT` e no `PATCH`. Acima disso, a resposta é `400` com o campo na mensagem, por exemplo
`{"erro": true, "mensagem": "descricao: A descrição deve ter no máximo 200 caracteres."}`.

O produto retornado inclui `restauranteId`, `urlImagem` e `adicionais`.
Cada adicional tem `id`, `nome`, `preco` em centavos e `disponivel`;
seu restaurante é determinado pelo produto, sem campo duplicado. Nomes iguais
são permitidos no mesmo produto. Ao excluir o produto, os adicionais são
excluídos. Cardápios logicamente excluídos não podem receber escritas e seus
produtos e adicionais não aparecem nas consultas (404 por id). As categorias
são os valores fixos de `CategoriaProduto`; acrescentar uma categoria exige
alterar o enum e publicar uma nova versão.

## Busca

A busca ignora maiúsculas/minúsculas e acentos (`acai` encontra `Açaí`).
O parâmetro `nome` procura no nome **e na descrição** (do prato ou do
restaurante). Todos os filtros são opcionais e combináveis; `precoMin`/`precoMax`
são em centavos e inclusivos. O antigo filtro `entregaGratis` foi removido (#130) e,
como qualquer parâmetro desconhecido, é ignorado. Em `/api/busca/itens`,
`categoriaRestaurante` e `abertoAgora` filtram pelo restaurante
do item, e `categoria` continua sendo a categoria do produto. Cada item volta com o restaurante
(`restauranteId`, `restauranteNome`, `restauranteStatus`, `restauranteAbertoAgora`), o preço e a
disponibilidade.

As duas rotas são paginadas e ordenadas:

- `page` (começa em 0, padrão `0`) e `size` (1 a 100, padrão `20`);
- `sort=campo` ou `sort=campo,asc|desc` (padrão `nome,asc`). Campos de
  restaurantes: `nome`, `categoria`, `taxaEntrega`, `tempoEstimado`; de itens:
  `nome`, `preco`, `categoria`. Valores nulos ficam sempre no fim.

A resposta é uma página:

```json
{"conteudo": [ ... ], "pagina": 0, "tamanho": 20, "totalElementos": 42, "totalPaginas": 3}
```

Paginação, faixa de preço ou ordenação inválidas retornam `400` sem consultar
os outros serviços. O comportamento com Restaurantes ou Cardápio fora do ar está em
[Resiliência](../README.md#resiliência).

## Exemplos

Leituras (públicas):

```bash
curl http://localhost:8004/api/restaurantes
curl http://localhost:8004/api/restaurantes/1/funcionamento
curl http://localhost:8005/api/categorias
curl http://localhost:8005/api/restaurantes/1/cardapio
curl http://localhost:8005/api/produtos/7/adicionais
curl "http://localhost:8006/api/busca/restaurantes?status=ABERTO"
curl "http://localhost:8006/api/busca/itens?nome=acai"          # ignora acentos
curl "http://localhost:8006/api/busca/itens?disponivel=false"
curl "http://localhost:8006/api/busca/itens?nome=pizza&precoMin=2000&precoMax=3000&sort=preco,desc"
curl "http://localhost:8006/api/busca/restaurantes?abertoAgora=true&page=0&size=10"
curl "http://localhost:8006/api/busca/itens?nome=calabresa&abertoAgora=true&categoriaRestaurante=PIZZARIA"
```

Escritas: exigem o token de uma conta `LOJA` dona do restaurante. Veja em
[Autenticação](autenticacao.md#staging-da-identidade) como obter um token pelo terminal, ou use
o token do modo mock.

```bash
TOKEN=...   # access token da conta LOJA
AUTH="Authorization: Bearer $TOKEN"

curl -X POST http://localhost:8005/api/restaurantes/1/cardapio -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Pizza exemplo","descricao":"Massa fina","preco":2590,"disponivel":true,"categoria":"PIZZA"}'
curl -X PUT http://localhost:8005/api/produtos/7 -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Pizza exemplo","descricao":"Massa fina","preco":2790,"disponivel":true,"categoria":"PIZZA"}'
curl -X PATCH http://localhost:8005/api/produtos/7/disponibilidade -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{"disponivel":false}'
curl -X POST http://localhost:8005/api/produtos/7/adicionais -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Queijo extra","preco":350,"disponivel":true}'
curl -X PATCH http://localhost:8005/api/produtos/7/adicionais/3/disponibilidade -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{"disponivel":false}'
curl -X DELETE http://localhost:8005/api/produtos/7/adicionais/3 -H "$AUTH"
```

Substitua os ids `1`, `7` e `3` pelos ids retornados no seu banco. Sem o cabeçalho
`Authorization`, as escritas respondem `401`; com o token de outra conta, `403`.

## Bancos criados antes da mudança para centavos

Em bancos novos não é preciso fazer nada. Para bancos que já existiam antes da #23:

- **Cardápio:** nada a fazer. A migração Flyway `V2__preco_produto_em_centavos.sql` converte
  `produto.preco` de reais para centavos ao subir o serviço.
- **Restaurantes:** a conversão de `taxa_entrega` não tem migração Flyway. Rode o script uma vez,
  **antes** de subir a nova versão (com as credenciais padrão do Compose; se mudou no `.env`, ajuste
  o usuário):

  ```bash
  docker compose stop restaurantes
  docker compose exec -T db-restaurantes psql -v ON_ERROR_STOP=1 -U catalogo -d restaurantes < docs/migrations/issue-23-restaurantes-centavos.sql
  docker compose up -d --build
  ```

Se você já subiu a versão em centavos sobre um banco antigo sem converter, os valores ficaram
misturados (reais e centavos) e não há como separá-los: recrie os bancos locais com
`docker compose down -v`.

A migração `V3__pedido_minimo.sql` cria a coluna `pedido_minimo` em bancos existentes, e os
restaurantes antigos ficam sem mínimo.
