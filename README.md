[![CI](https://github.com/MarcusV4/CatalogosDelivery/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MarcusV4/CatalogosDelivery/actions/workflows/ci.yml)

# Catálogo: restaurantes, cardápios e busca da plataforma de delivery

O Catálogo é a vitrine da plataforma de delivery construída pela turma: diz quais restaurantes
existem, o que cada um vende, por quanto e se está aberto agora. São três microsserviços Spring
Boot (Restaurantes, Cardápio e Busca), integrados à Identidade (Equipe 1) e ao Checkout (Equipe 3).

## Índice

**Neste README**

- [Problema de negócio](#problema-de-negócio)
- [Equipe](#equipe)
- [Ambiente publicado](#ambiente-publicado)
- [Arquitetura](#arquitetura), [ADRs](#decisões-arquiteturais-adrs) e [diagramas](#diagramas)
- [Integrações](#integrações)
- [Resiliência](#resiliência) e [logs de integração](#logs-de-integração)
- [Como executar](#como-executar)
- [Testes, cobertura e CI/CD](#testes-cobertura-e-cicd)
- [Endpoints](#endpoints)
- [Requisitos](#requisitos)
- [Escopo](#escopo)

**Em `docs/`**

| Documento | Conteúdo |
|---|---|
| [`docs/adr/`](docs/adr/) | As 12 decisões arquiteturais, com contexto e trade-offs |
| [`docs/diagramas/`](docs/diagramas/README.md) | C4 (contexto e contêineres), implantação, sequências e modelo de dados |
| [`docs/api.md`](docs/api.md) | Endpoints em detalhe: regras de validação, busca, paginação e exemplos com `curl` |
| [`docs/autenticacao.md`](docs/autenticacao.md) | Integração com a Identidade: OAuth + PKCE, JWKS, RBAC, propriedade e configuração |
| [`docs/integracao-checkout.md`](docs/integracao-checkout.md) | Contratos consumidos pelo Checkout |
| [`docs/frontend.md`](docs/frontend.md) | O front: páginas, login, variáveis e convenções |
| [`docs/deploy-render.md`](docs/deploy-render.md) | Publicação no Render: pipeline, variáveis, bancos no Neon e rollback |

---

## Problema de negócio

**Contexto.** A turma constrói uma plataforma de delivery para restaurantes locais, dividida em
15 microsserviços: 5 equipes, cada uma dona de um domínio, com banco próprio e comunicação só por
HTTP. Para o cliente pedir comida, alguém precisa responder antes: *quais restaurantes existem,
o que vendem, por quanto, e eles estão abertos agora?* Esse é o domínio do Catálogo (Equipe 2).

**Quem usa.**

| Quem | O que faz no Catálogo |
|---|---|
| **Cliente** | Procura restaurantes e pratos, compara e vê o cardápio. Não precisa de login |
| **Loja** (conta `LOJA` da Identidade) | Cadastra seus restaurantes, horários, status, produtos, preços e disponibilidade |
| **Checkout** (Equipe 3) | Antes de fechar um pedido, confirma no Catálogo o preço e a disponibilidade dos itens e se o restaurante está aberto |

**Dores que o Catálogo resolve.**

- **O cliente encontra onde pedir:** busca por nome e categoria, filtra os restaurantes **abertos
  agora** (calculado pelos horários, no fuso de Recife) e **compara taxa e tempo de entrega**; também acha um prato em vários restaurantes, filtrando por preço.
- **A loja mantém o cardápio atualizado sozinha:** altera preços, marca um item como indisponível
  quando acaba e muda o status do restaurante, e a busca reflete na hora. Só a conta dona do
  restaurante consegue alterá-lo.
- **A plataforma vende pelo preço certo:** o Checkout não confia no preço que veio do navegador;
  ele confirma no Catálogo, que é a fonte de verdade de preço, disponibilidade, horário e pedido
  mínimo.

**Onde o Catálogo entra no fluxo da turma.**

```text
Identidade (Eq. 1)       Catálogo (Eq. 2)          Checkout (Eq. 3)        Logística (Eq. 4) e
conta, login, papéis ──▶ vitrine: restaurantes, ──▶ carrinho e pedido  ──▶  Financeiro (Eq. 5)
                         cardápio, busca            (consulta preço e       entrega e pagamento
                                                     funcionamento)
```

A Loja cria a conta e faz login na Identidade; o Catálogo só valida o token dela nas escritas. O
cliente monta o pedido a partir do Catálogo, e o Checkout confirma os dados antes de criá-lo.
Logística e Financeiro dependem do pedido e não chamam o Catálogo. Veja o
[diagrama de contexto](docs/diagramas/01-contexto.md).

## Equipe

- Pedro Vinicius
- Marcus Vinicius
- Lucas Cassiano
- João Faria

## Ambiente publicado

| Serviço | Endereço | Swagger | OpenAPI | Saúde |
|---|---|---|---|---|
| Frontend | [Catálogo](https://catalogo-delivery.onrender.com/) | — | — | — |
| Restaurantes | [API](https://catalogo-restaurantes.onrender.com/) | [Swagger](https://catalogo-restaurantes.onrender.com/swagger-ui/index.html) | [JSON](https://catalogo-restaurantes.onrender.com/v3/api-docs) | [Health](https://catalogo-restaurantes.onrender.com/actuator/health) |
| Cardápio | [API](https://catalogo-cardapio.onrender.com/) | [Swagger](https://catalogo-cardapio.onrender.com/swagger-ui/index.html) | [JSON](https://catalogo-cardapio.onrender.com/v3/api-docs) | [Health](https://catalogo-cardapio.onrender.com/actuator/health) |
| Busca | [API](https://catalogo-busca.onrender.com/) | [Swagger](https://catalogo-busca.onrender.com/swagger-ui/index.html) | [JSON](https://catalogo-busca.onrender.com/v3/api-docs) | [Health](https://catalogo-busca.onrender.com/actuator/health) |
| Checkout: Carrinho (Equipe 3) | [API](https://carrinho-cw71.onrender.com/) | [Swagger](https://carrinho-cw71.onrender.com/swagger-ui/index.html) | [JSON](https://carrinho-cw71.onrender.com/v3/api-docs) | — |
| Checkout: Pedidos (Equipe 3) | [API](https://pedidos-s7yv.onrender.com/) | [Swagger](https://pedidos-s7yv.onrender.com/swagger-ui/index.html) | [JSON](https://pedidos-s7yv.onrender.com/v3/api-docs) | — |
| Checkout simulado (plano de volta) | [API](https://catalogo-checkout-mock.onrender.com/) | [Swagger](https://catalogo-checkout-mock.onrender.com/swagger-ui/index.html) | [JSON](https://catalogo-checkout-mock.onrender.com/v3/api-docs) | [Health](https://catalogo-checkout-mock.onrender.com/actuator/health) |

O ambiente publicado usa o staging da Identidade (Equipe 1) para o login e, na sacola, o
Checkout da Equipe 3 (Carrinho e Pedidos). O Checkout simulado continua publicado como plano de
volta: guarda carrinhos e pedidos em memória, que somem quando o serviço reinicia. No plano gratuito do
Render, os serviços ficam inativos após um período sem uso, e a primeira chamada pode demorar
enquanto eles voltam a iniciar (*cold start*). Variáveis, bancos e pipeline de publicação estão em
[`docs/deploy-render.md`](docs/deploy-render.md).

---

## Arquitetura

Cada responsabilidade é um **microsserviço independente** (Spring Boot), com porta própria e
comunicação **somente via HTTP**. Não há JOIN entre bancos: cada serviço com dados tem o **seu
próprio banco** (*database per service*).

| Serviço | Módulo | Responsabilidade | Porta | Banco | Consome via HTTP |
|---|---|---|---|---|---|
| Restaurantes | `restaurantes-service` | Dados do restaurante, status, horários e dono | `8004` | `db-restaurantes` (Postgres, host `5433`) | — |
| Cardápio | `cardapio-service` | Produtos, adicionais, preços, categorias e disponibilidade | `8005` | `db-cardapio` (Postgres, host `5434`) | Restaurantes |
| Busca | `busca-service` | Filtros, ordenação e paginação sobre restaurantes e produtos | `8006` | — (sem banco) | Restaurantes e Cardápio |

O módulo `catalogo-common` é uma **biblioteca** compartilhada, não um serviço: vai embutida em cada
um dos três e só tem infraestrutura, sem regra de negócio. Ela contém o formato de erro padrão, o
cliente HTTP entre serviços (com timeout, log de cada chamada e tradução de falhas em `404`, `502`
ou `503`), a validação do token da Identidade, o log de requisições, o CORS e a configuração do
OpenAPI.

As portas seguem o padrão da turma, `8000 + 3 × (equipe − 1) + n` (Equipe 2 → 8004–8006), e podem
ser trocadas pelo `.env`. Publicados, os bancos ficam em dois projetos separados no Neon.

### Decisões arquiteturais (ADRs)

Cada decisão está registrada em `docs/adr/` como um ADR (*Architecture Decision Record*), com
contexto, decisão e trade-offs (o que ganhamos e o que pagamos em troca).

| ADR | Decisão |
|---|---|
| [0001](docs/adr/0001-tres-microsservicos.md) | Separar o Catálogo em 3 microsserviços (Restaurantes, Cardápio e Busca) |
| [0002](docs/adr/0002-banco-por-servico.md) | Um banco por serviço, sem JOIN entre bancos |
| [0003](docs/adr/0003-busca-sem-banco.md) | Busca sem banco, agregando por HTTP em tempo real |
| [0004](docs/adr/0004-comunicacao-sincrona-http.md) | Comunicação síncrona por HTTP/REST, sem mensageria |
| [0005](docs/adr/0005-biblioteca-catalogo-common.md) | Biblioteca compartilhada `catalogo-common` |
| [0006](docs/adr/0006-autenticacao-delegada-identidade.md) | Autenticação delegada à Identidade, com JWKS + RBAC e falha fechada |
| [0007](docs/adr/0007-divisao-dados-perfis.md) | Divisão de dados com o Perfis, ligados pelo `ownerUserId` |
| [0008](docs/adr/0008-centavos-e-iso-8601.md) | Valores monetários em centavos e datas em ISO 8601 |
| [0009](docs/adr/0009-resiliencia-sem-circuit-breaker.md) | Resiliência com timeouts, respostas parciais e 503, sem *circuit breaker* |
| [0010](docs/adr/0010-flyway-com-ddl-auto.md) | Flyway para as migrações, junto com o `ddl-auto` |
| [0011](docs/adr/0011-front-spa-sessao-em-memoria.md) | Front SPA (React + Vite) com a sessão só em memória |
| [0012](docs/adr/0012-hospedagem-render-gratuito.md) | Hospedagem no Render, no plano gratuito |

### Diagramas

Os diagramas ficam em [`docs/diagramas/`](docs/diagramas/README.md), em Mermaid, e o GitHub os
renderiza direto no navegador:

- [Contexto (C4 nível 1)](docs/diagramas/01-contexto.md) e [contêineres (C4 nível 2)](docs/diagramas/02-conteineres.md);
- [implantação](docs/diagramas/03-implantacao.md) no Render, no Neon e na Identidade publicada;
- sequências do [login e cadastro](docs/diagramas/04-sequencia-login-cadastro.md), da [Busca](docs/diagramas/05-sequencia-busca.md) e do [Checkout](docs/diagramas/06-sequencia-checkout.md);
- modelo de dados dos bancos [`restaurantes`](docs/diagramas/07-er-restaurantes.md) e [`cardapio`](docs/diagramas/08-er-cardapio.md).

## Integrações

### Entre os serviços do Catálogo

- **Cardápio → Restaurantes:** antes de cada escrita, o Cardápio consulta
  `GET /api/restaurantes/{id}` para saber se o restaurante existe, se está ativo e quem é o dono.
  O cardápio do restaurante é criado automaticamente no primeiro produto.
- **Busca → Restaurantes e Cardápio:** a cada busca, lê `GET /api/restaurantes` e
  `GET /api/produtos`, junta os dois e filtra, ordena e pagina em memória
  ([ADR 0003](docs/adr/0003-busca-sem-banco.md)).
- **Restaurantes** não chama nenhum outro serviço. `DELETE /api/restaurantes/{id}` é uma exclusão
  lógica: muda o status para `INDISPONIVEL` e não remove o cardápio do outro serviço.

### Identidade (Equipe 1)

O login é da Identidade, pelo fluxo OAuth **Authorization Code + PKCE**. O Catálogo não guarda
senha nem dados pessoais: nas escritas, valida o *access token* (JWT) localmente pelo **JWKS** e
online no **RBAC**, que detecta token revogado. Só contas `LOJA` escrevem, e só a dona altera o
restaurante (`sub` do token = `ownerUserId`; outra conta recebe `403`). Se a Identidade não
responde, a escrita responde `503` (falha fechada). Leituras são públicas.

Detalhes, divisão de dados com o Perfis e configuração em
[`docs/autenticacao.md`](docs/autenticacao.md).

### Checkout (Equipe 3)

Antes de fechar um pedido, o Checkout consulta dois endpoints públicos:

| Endpoint | Responde |
|---|---|
| `POST /api/produtos/validacao` (Cardápio) | Para cada item: se existe, se está disponível, o preço atual em centavos e o restaurante |
| `GET /api/restaurantes/{id}/funcionamento` (Restaurantes) | Status, se está aberto agora, os horários de hoje e o pedido mínimo |

O Catálogo só informa os dados; aceitar ou recusar o pedido é do Checkout. Contratos e exemplos em
[`docs/integracao-checkout.md`](docs/integracao-checkout.md).

O front publicado fecha o pedido pelo **Checkout da Equipe 3**: o Carrinho
(`https://carrinho-cw71.onrender.com`) e o Pedidos (`https://pedidos-s7yv.onrender.com`), que
chamam os dois endpoints acima e cobram pelo Pagamentos (Equipe 5). Trocar entre ele e o
simulado é só mudar `VITE_API_CARRINHO_URL` e `VITE_API_PEDIDOS_URL` no front.

No Compose local, o módulo `checkout-mock-service` (porta `8007`) **simula** o serviço da Equipe 3:
carrinho e pedido em memória, com as mesmas rotas (`/carrinhos` e `/pedidos`) e sem pagamento. Não
faz parte do Catálogo. Detalhes e diferenças em
[`docs/integracao-checkout.md`](docs/integracao-checkout.md#checkout-da-equipe-3-publicado).

## Resiliência

Se um serviço cair, quem depende dele **continua no ar** e responde com o formato de erro padrão
([ADR 0009](docs/adr/0009-resiliencia-sem-circuit-breaker.md)):

| Situação | Resposta |
|---|---|
| Recurso não existe no outro serviço | `404 {"erro": true, "mensagem": "Restaurante 99 não encontrado."}` |
| Requisição inválida (ex.: cadastro sem nome) | `400 {"erro": true, "mensagem": "restauranteNome: ..."}` |
| Escrita sem token, ou com token inválido, expirado ou revogado | `401` com `WWW-Authenticate: Bearer` |
| Conta que não é `LOJA`, ou que não é dona do restaurante | `403` |
| Identidade (JWKS ou RBAC) fora do ar, ou integração não configurada | `503`: na dúvida, a escrita não acontece |
| Outro serviço fora do ar, em timeout (3 s) ou com erro 5xx | `503 {"erro": true, "mensagem": "O serviço de Restaurantes está indisponível no momento. ..."}` |
| Resposta inesperada do outro serviço | `502` |

**Resposta parcial na busca de itens.** Sem o serviço de Restaurantes, `/api/busca/itens` continua
funcionando: os itens voltam apenas sem `restauranteNome`, `restauranteStatus` e
`restauranteAbertoAgora`. Com o serviço no ar, itens de restaurantes que não existem mais são
descartados. A exceção são os filtros que dependem do restaurante (`categoriaRestaurante`
e `abertoAgora`): sem o serviço não há como aplicá-los, e a busca responde `503`.

### Logs de integração

O terminal (`docker compose logs -f restaurantes cardapio busca`) é a prova das integrações.
Cada serviço registra **as requisições que recebe** e **as chamadas que faz**:

| Símbolo | Significado |
|---|---|
| `<=` | Requisição recebida: método, rota, status, tempo e origem |
| `->` | Chamada a outro serviço (Restaurantes, Cardápio ou Identidade) |
| `<-` | Resposta dessa chamada, com o tempo |
| `xx` | O outro serviço não respondeu (vira `503`) |

Exemplo de uma busca de pratos feita pelo Postman:

```text
[Busca] -> GET http://cardapio:8005/api/produtos (chamando o serviço de Cardápio)
[Cardápio] <= GET /api/produtos -> 200 em 9 ms (origem: Busca)
[Busca] <- 200 de Cardápio em 11 ms
[Busca] <= GET /api/busca/itens?nome=pizza -> 200 em 15 ms (origem: PostmanRuntime/7.43.0, 172.21.0.1)
```

Com o Restaurantes fora do ar:

```text
[Busca] -> GET http://restaurantes:8004/api/restaurantes (chamando o serviço de Restaurantes)
[Busca] xx serviço de Restaurantes não respondeu (I/O error on GET request for "http://restaurantes:8004/api/restaurantes": restaurantes)
[Busca] <= GET /api/busca/restaurantes -> 503 em 9887 ms (origem: PostmanRuntime/7.43.0, 172.21.0.1)
```

- **Origem:** entre os nossos serviços, quem chama se identifica no cabeçalho `X-Origem-Servico`
  (enviado pelo `ClienteHttp`) com um id sem acentos (`restaurantes`, `cardapio` ou `busca`), que
  o log mostra com o nome do serviço (`Cardápio`). Sem ele (Postman, navegador, serviços de outras
  equipes), aparecem o `User-Agent` e o IP. As consultas do Checkout ganham uma linha própria
  ([exemplo](docs/integracao-checkout.md#logs-da-integração)).
- **Identidade:** aparecem a validação do token no RBAC (`-> POST /v1/tokens/validar`) e o
  download das chaves públicas (`-> GET .../jwks.json`), que acontece na primeira escrita
  autenticada e quando a Identidade troca de chave.
- **Fora do log:** healthcheck (`/actuator`), Swagger e preflight de CORS (`OPTIONS`).
- **SQL:** `spring.jpa.show-sql` fica desligado para não poluir o terminal. Para depurar, rode
  `SPRING_JPA_SHOW_SQL=true docker compose up -d` ou defina a variável no `.env`.
- **Tempo do `503`:** o timeout (3 s, `SERVICOS_TIMEOUT`) vale para conectar e para ler a resposta.
  Com o contêiner parado, o nome do serviço some do DNS do Docker e a consulta ao DNS pode levar
  alguns segundos a mais, como no exemplo acima.

---

## Como executar

Pré-requisito: apenas Docker. Não é preciso instalar Java, Maven nem Postgres.

```bash
docker compose up -d --build      # sobe os 3 serviços, o Checkout simulado, os 2 bancos, a seed e o front (http://localhost:3000)
docker compose logs -f cardapio busca   # acompanha as integrações
docker compose down               # para tudo (adicione -v para apagar os dados)
```

O Compose usa o modo `mock` local por padrão para carregar os exemplos sem a Identidade. As portas
de Restaurantes, Cardápio e do Checkout simulado, que aceitam escritas, são publicadas apenas no
loopback. Para integrar com a Identidade, use
`CATALOGO_IDENTIDADE_MODO=identidade` e configure o ambiente desejado. Para staging, copie
`.env.staging.example` para `.env` ([detalhes](docs/autenticacao.md#staging-da-identidade)).

### Swagger e OpenAPI

| Serviço | Swagger UI | OpenAPI (JSON) |
|---|---|---|
| Restaurantes | <http://localhost:8004/swagger-ui.html> | <http://localhost:8004/v3/api-docs> |
| Cardápio | <http://localhost:8005/swagger-ui.html> | <http://localhost:8005/v3/api-docs> |
| Busca | <http://localhost:8006/swagger-ui.html> | <http://localhost:8006/v3/api-docs> |
| Checkout simulado | <http://localhost:8007/swagger-ui.html> | <http://localhost:8007/v3/api-docs> |

No Swagger UI, abra uma rota e use **Try it out**. As escritas aparecem com cadeado: clique em
**Authorize** e cole o token. O healthcheck de cada serviço está em
`http://localhost:{porta}/actuator/health`.

### Dados de exemplo

No Compose local, o contêiner `seed` espera Restaurantes e Cardápio ficarem saudáveis e cadastra,
pelas APIs, 14 restaurantes e 16 produtos com categorias, horários e imagens para a demonstração.
A busca encontra 13 restaurantes, pois omite o **Restaurante Desativado Exemplo**. O **Café Sem
Cardápio** retorna uma lista vazia, todos cobram a taxa de entrega mínima de R$ 5,00 e a **Marmitaria
da Praça** abre das 11h às 14h. Dois exemplos:

| Restaurante | Cidade | Status | Categoria | Produtos |
|---|---|---|---|---|
| Pizzaria Exemplo | Recife | `ABERTO` | `PIZZARIA` | Pizza Margherita (R$ 25,90), Pizza Calabresa (R$ 28,90), Pizza Quatro Queijos (R$ 32,90, **indisponível**), Refrigerante Lata (R$ 6,00) |
| Açaí Exemplo | Olinda | `FECHADO` | `ACAI` | Açaí 500 ml (R$ 18,00), Água Mineral (R$ 3,50) |

As pizzas Margherita e Calabresa recebem **Queijo extra** (R$ 3,50) e **Borda recheada** (R$ 6,00).
O Açaí recebe **Leite em pó** (R$ 2,50) e **Granola extra** (R$ 1,50, indisponível).

A seed reaproveita os registros pelo nome e completa horários e imagens ausentes. O volume
`seed-data` guarda o ID do exemplo desativado, que fica fora da listagem pública. No modo local a seed
gera o próprio token de desenvolvimento. Com autenticação real, a carga exige `SEED_TOKEN` de uma
conta `LOJA`. Os dados estão em `scripts/seed.py`.

```bash
docker compose logs seed                  # confere o resultado da seed
curl "http://localhost:8006/api/busca/restaurantes?status=ABERTO"
curl "http://localhost:8006/api/busca/itens?nome=acai"          # ignora acentos
curl "http://localhost:8006/api/busca/itens?nome=pizza&precoMin=2000&precoMax=3000&sort=preco,desc"
```

Mais exemplos, inclusive de escrita com token, em [`docs/api.md`](docs/api.md#exemplos).

- `SEED_ENABLED=false` no `.env` desativa a seed.
- Se algum serviço apontar para um banco externo, a seed é ignorada; `SEED_ALLOW_EXTERNAL=true`
  permite executá-la nesse banco explicitamente.
- Para adicionar os exemplos a volumes já existentes, execute `docker compose run --rm seed`.

### Demonstração no Postman

1. Rode `docker compose up -d --build`. Confirme a mensagem **Seed concluída** com
   `docker compose logs seed`.
2. Importe a [coleção Catálogos Delivery](docs/postman/catalogos.postman_collection.json) e o
   [ambiente local](docs/postman/local.postman_environment.json). Selecione **local**.
3. Rode **Fluxo público (sem autenticação)**. A coleção lista restaurantes, encontra a pizzaria e
   a Margherita, abre o cardápio e simula as duas consultas que o Checkout faz ao Catálogo.
   Os IDs dos exemplos vêm das respostas da busca.
4. Rode **Fluxo da demonstração** para repetir a busca, cadastrar um restaurante com horários e
   um prato e validá-lo no Checkout. O ambiente local traz tokens fictícios exclusivos do modo
   `mock`. Depois, **Respostas de erro** demonstra 401, 403, 404 e 400.
5. Rode **Paginação e estados da seed local** para conferir a segunda página com 12 itens por
   página, o filtro "abertos agora", o restaurante desativado e o cardápio vazio.
   **Demais rotas** usa a loja cadastrada durante a demo e a desativa ao final.

Para usar o Render, importe o [ambiente producao](docs/postman/producao.postman_environment.json).
Se a base publicada tiver outros exemplos, ajuste `nomeRestaurante` e `nomePrato` para termos que
identifiquem um restaurante e um prato disponível dele.

Antes das escritas, crie ou use uma conta `LOJA` na Identidade de staging. Na aba **Authorization**
da pasta de cadastro, a coleção traz OAuth 2.0 Authorization Code com PKCE (S256), cliente
`delivery-app` e o callback publicado da Identidade. Use o aplicativo desktop do Postman.
O callback precisa ser autorizado no cliente pela equipe da Identidade. O callback de navegador
padrão do Postman é recusado no staging, então use o callback registrado ou siga a alternativa
abaixo se o Postman não capturar o retorno.

Como alternativa, rode `python scripts/token_identidade.py` e guarde o access token no valor
local da variável `token`. A pasta **Demais rotas** usa a mesma configuração de OAuth. A prova
de 403 no ambiente publicado precisa de um segundo access token, de outra conta `LOJA`, em
`tokenOutraLoja`. Mantenha os tokens reais nos valores locais do Postman.

Para executar os testes via terminal com Node.js:

```bash
npx --yes newman@6.2.3 run docs/postman/catalogos.postman_collection.json -e docs/postman/local.postman_environment.json
```

### Rodando um serviço pela IDE

Suba só os bancos com `docker compose up -d db-restaurantes db-cardapio` e rode a classe
`*Application` do módulo desejado. Os valores padrão já apontam para `localhost`.

### Frontend

O front (React + Vite + TypeScript) sobe junto no Compose, em <http://localhost:3000>. Ele é
complementar: a avaliação é feita pelas APIs. Tem a busca, a página do restaurante, a sacola e o
fechamento do pedido (com conta `CLIENTE`) pelo Checkout da Equipe 3 no site publicado e pelo
Checkout simulado no Compose, o painel da loja e o login pela
Identidade. Para rodar com `npm run dev`, páginas, variáveis e convenções,
veja [`docs/frontend.md`](docs/frontend.md).

## Testes, cobertura e CI/CD

```bash
./mvnw verify                            # testes e cobertura de todos os módulos do back
./mvnw -pl cardapio-service -am package  # um serviço (e o que ele usa)
cd frontend && npm run test:coverage     # testes e cobertura do front
```

**Cobertura mínima de 75%.** O `./mvnw verify` gera o relatório HTML do JaCoCo em
`<módulo>/target/site/jacoco/index.html` e falha se algum módulo, ou qualquer classe de service,
ficar abaixo de 75% de cobertura de linhas. No front, o Vitest gera `frontend/coverage/index.html`
e falha se linhas, statements, funções ou branches ficarem abaixo de 75%; ficam de fora só
`main.tsx` (que apenas monta o React), os `*.d.ts` e os próprios testes.

**Integração contínua.** O workflow `.github/workflows/ci.yml` roda em todo pull request para `dev`
ou `main` e em todo push nessas duas branches:

| Job | O que verifica |
|---|---|
| `Maven verify` | `./mvnw verify` (testes e cobertura mínima do back) |
| `Frontend` | `npm ci`, `npm run lint`, `npm run format:check`, `npm run test:coverage` (testes e cobertura mínima do front) e `npm run build` |

Na página de cada execução (aba **Actions**), o resumo dos jobs mostra a cobertura de cada módulo,
e os relatórios HTML ficam nos artefatos `cobertura-backend` e `cobertura-frontend`. Antes de abrir
um PR do front, rode `npm run format` para o job `Frontend` não falhar na formatação.

**Entrega contínua.** Quando os dois jobs passam na `main`, o GitHub Actions dispara os deploy
hooks do Render, aguarda a nova versão ficar ativa e confere o `/actuator/health` das quatro APIs
(Restaurantes, Cardápio, Busca e Checkout simulado) e a raiz do front. Veja [`docs/deploy-render.md`](docs/deploy-render.md).

## Endpoints

Todos os valores monetários são inteiros em **centavos** (`2590` = R$ 25,90) e as datas seguem a
**ISO 8601** ([ADR 0008](docs/adr/0008-centavos-e-iso-8601.md)). Leituras são públicas; escritas
de Restaurantes e Cardápio exigem o token de uma conta `LOJA` dona do restaurante.

| Serviço | Rotas principais |
|---|---|
| Restaurantes | `GET/POST /api/restaurantes`, `GET/PUT/DELETE /api/restaurantes/{id}`, `PATCH /api/restaurantes/{id}/status`, `GET/PUT /api/restaurantes/{id}/horarios`, `GET /api/restaurantes/{id}/funcionamento` |
| Cardápio | `GET/POST /api/restaurantes/{id}/cardapio`, `GET /api/produtos`, `GET/PUT/PATCH/DELETE /api/produtos/{id}`, `PATCH /api/produtos/{id}/disponibilidade`, adicionais em `/api/produtos/{id}/adicionais`, `GET /api/categorias`, `POST /api/produtos/validacao` |
| Busca | `GET /api/busca/restaurantes`, `GET /api/busca/itens` (filtros, ordenação e paginação) |
| Checkout simulado | `GET/POST/DELETE /carrinhos`, `POST /carrinhos/itens`, `PUT/DELETE /carrinhos/itens/{idItem}`, `DELETE /carrinhos/itens`, `PUT/DELETE /carrinhos/cupom`, `POST /pedidos/checkout`, `GET /pedidos/{id}` (todas com token de conta `CLIENTE`) |

A lista completa, as regras de validação, os parâmetros da busca e exemplos com `curl` estão em
[`docs/api.md`](docs/api.md). Cada serviço também documenta suas rotas no Swagger.

---

## Requisitos

Situação em relação ao que foi entregue: ✅ atendido, ⚠️ atendido em parte.

### Requisitos funcionais

| ID | Requisito | Descrição | Situação |
|---|---|---|---|
| RF01 | Cadastro de restaurantes | Cadastrar restaurantes com suas informações básicas, como nome, endereço, telefone e descrição, associando o restaurante ao usuário responsável | ✅ O dono é a conta do token |
| RF02 | Consulta de restaurantes | Consultar as informações de um restaurante | ✅ |
| RF03 | Atualização de restaurantes | O proprietário altera as informações cadastradas de seu restaurante | ✅ |
| RF04 | Gerenciamento do status do restaurante | Alterar e consultar o status de funcionamento de um restaurante | ✅ |
| RF05 | Gerenciamento de horários | Cadastrar, consultar e atualizar os horários de funcionamento de um restaurante | ✅ |
| RF06 | Cadastro de itens do cardápio | Cadastrar itens vinculados a um restaurante, com nome, descrição, preço e disponibilidade | ✅ Também com adicionais |
| RF07 | Consulta de itens do cardápio | Consultar e listar os itens do cardápio de um restaurante | ✅ |
| RF08 | Atualização de itens do cardápio | O proprietário altera um item do cardápio de seu restaurante | ✅ |
| RF09 | Gerenciamento da disponibilidade dos itens | Alterar e consultar a disponibilidade de um item do cardápio | ✅ |
| RF10 | Gerenciamento de categorias | Cadastrar, consultar e associar categorias aos itens do cardápio | ⚠️ As categorias são fixas (enum): são consultadas e associadas aos itens, mas não cadastradas pela API |
| RF11 | Busca de restaurantes | Buscar restaurantes por critérios de pesquisa | ✅ |
| RF12 | Busca de itens | Buscar itens do cardápio | ✅ |
| RF13 | Filtragem do catálogo | Filtrar restaurantes e itens por categoria, status, disponibilidade e faixa de preço | ✅ Também "aberto agora" |
| RF14 | Consulta de cardápio por restaurante | Consultar o cardápio completo de um restaurante | ✅ |
| RF15 | Disponibilização dos dados do catálogo | Disponibilizar restaurantes, cardápios e itens por APIs para os demais serviços | ✅ |
| RF16 | Validação de propriedade | Verificar se o usuário autenticado é proprietário do restaurante antes das operações de gerenciamento | ✅ |
| RF17 | Validação de itens para Checkout | O Checkout consulta preço e disponibilidade atualizados dos itens | ✅ |
| RF18 | Validação de restaurante para Checkout | O Checkout consulta o status e os horários de funcionamento de um restaurante | ✅ Também o pedido mínimo |

### Requisitos não funcionais

| ID | Requisito | Descrição | Situação |
|---|---|---|---|
| RNF01 | Desempenho | Responder em tempo adequado às operações normais do catálogo | ⚠️ Adequado no volume da disciplina. A Busca lê o catálogo inteiro a cada consulta ([ADR 0003](docs/adr/0003-busca-sem-banco.md)) e o *cold start* do Render atrasa a primeira chamada |
| RNF02 | Disponibilidade | Permanecer disponível durante o funcionamento da plataforma | ⚠️ Um serviço fora do ar não derruba os outros ([ADR 0009](docs/adr/0009-resiliencia-sem-circuit-breaker.md)), mas o plano gratuito do Render adormece os serviços sem uso ([ADR 0012](docs/adr/0012-hospedagem-render-gratuito.md)) |
| RNF03 | Segurança | Proteger as operações de gerenciamento com autenticação e autorização | ✅ JWT da Identidade, RBAC e verificação do dono |
| RNF04 | Usabilidade | Respostas claras e padronizadas | ✅ Formato de erro único nos três serviços |
| RNF05 | Manutenibilidade | Código organizado para alterações sem comprometer o resto | ✅ Serviços separados, testes e cobertura mínima de 75% no CI |
| RNF06 | Integridade dos dados | Dados armazenados válidos e consistentes | ✅ Validação na entrada e migrações Flyway. Entre serviços não há chave estrangeira; a exclusão lógica evita produtos órfãos ([ADR 0002](docs/adr/0002-banco-por-servico.md)) |

### Requisitos de integração

| ID | Requisito | Descrição | Situação |
|---|---|---|---|
| RI01 | Padronização dos endpoints | Endpoints seguem o padrão de nomenclatura e estrutura da equipe | ✅ |
| RI02 | Padronização dos erros | Erros no formato e com os códigos HTTP da plataforma | ✅ `{"erro": true, "mensagem": "..."}` |
| RI03 | Comunicação via API | APIs HTTP/REST para os demais microsserviços | ✅ |
| RI04 | Documentação da API | Endpoints documentados com Swagger/OpenAPI | ✅ |
| RI05 | Tratamento de indisponibilidade | Tratar falhas de comunicação com outros serviços e responder adequadamente | ✅ Timeout, `503`, `502` e resposta parcial |
| RI06 | Integração com Identidade | Usar a identidade do mecanismo de autenticação para identificar o usuário | ✅ |
| RI07 | Integração com Checkout | Fornecer ao Checkout dados atualizados de restaurantes, itens, preços e disponibilidade | ✅ |

## Escopo

O Catálogo é responsável exclusivamente pelas informações do domínio de restaurantes e cardápios.
Autenticação e permissões gerais dos usuários pertencem à **Identidade**; carrinho, subtotal,
promoções e pedidos pertencem ao **Checkout**. Do usuário, o Catálogo guarda só o identificador
do dono do restaurante (`ownerUserId`), obtido do token.

### Entradas e saídas

| Entra no Catálogo | Vem de | Uso no Catálogo | Sai do Catálogo | Vai para |
|---|---|---|---|---|
| JWT (`sub`, `role`) | Identidade (pelo front) | Identificar o usuário e verificar suas permissões | Autorização da operação ou erro de acesso | Cliente/Frontend |
| Dados para criação de restaurante | Loja/Frontend | Criar o restaurante com `ownerUserId` = `sub` do token validado | Restaurante criado | Cliente/Frontend |
| Dados para atualização, horário e status | Loja/Frontend | Comparar o `sub` do token com o `ownerUserId` cadastrado | Restaurante, horário ou status atualizado | Cliente/Frontend |
| Dados de itens do cardápio | Loja/Frontend | Criar ou atualizar itens dos restaurantes da conta | Item criado ou atualizado | Cliente/Frontend |
| Termos e filtros de busca | Cliente/Frontend | Filtrar por nome, categoria, status, disponibilidade ou preço | Resultados filtrados e paginados | Cliente/Frontend |
| Solicitação de cardápio | Cliente/Frontend | Consultar o cardápio de determinado restaurante | Itens, preços e disponibilidade | Cliente/Frontend |
| IDs dos itens selecionados | Checkout | Consultar e validar informações atuais dos itens | Itens, preços e disponibilidade | Checkout |
| ID do restaurante | Checkout | Consultar status, horário de funcionamento e pedido mínimo | Status, funcionamento e pedido mínimo | Checkout |

### Registro de validação das integrações — 07/12/2026

| Quem integra | Endpoint ou fluxo | Resultado |
|---|---|---|
| Catálogo ↔ Identidade (Equipe 1) | OAuth/PKCE, login, cadastro de loja, pré-preenchimento e logout | Testado no ambiente publicado; revogação do token confirmada |
| Consumidor → Cardápio (Checkout/Equipe 3) | `POST /api/produtos/validacao` | Contrato testado na API publicada; item válido aprovado e item de outro restaurante rejeitado |
| Consumidor → Restaurantes (Checkout/Equipe 3) | `GET /api/restaurantes/{id}/funcionamento` | Contrato testado na API publicada, incluindo o campo `pedidoMinimo` |
| Cardápio e Restaurantes → logs | Registro de requisições recebidas | Testado localmente com Docker Compose |

Os cenários de produto indisponível e restaurante fechado foram testados localmente. Os testes diretos às APIs publicadas não comprovam chamadas originadas pelo backend real do Checkout.

As evidências, respostas observadas, URLs publicadas e pendências de alinhamento estão em [Validação das integrações — Issue #100](docs/validacao-integracoes-issue-100.md).

### Fora do escopo

Não são responsabilidades do Catálogo, e pertencem aos demais microsserviços da plataforma:
autenticação de usuários e armazenamento de credenciais; gerenciamento global de usuários e
permissões; carrinho, subtotal, cupons e promoções; criação e gerenciamento de pedidos;
pagamentos; cálculo de frete, entregadores e rastreamento de entregas; notificações; avaliações.
