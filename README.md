[![CI](https://github.com/MarcusV4/CatalogosDelivery/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MarcusV4/CatalogosDelivery/actions/workflows/ci.yml)

## Ambiente publicado

| Serviço | Endereço | Swagger | OpenAPI | Saúde |
|---|---|---|---|---|
| Frontend | [Catálogo](https://catalogo-delivery.onrender.com/) | — | — | — |
| Restaurantes | [API](https://catalogo-restaurantes.onrender.com/) | [Swagger](https://catalogo-restaurantes.onrender.com/swagger-ui/index.html) | [JSON](https://catalogo-restaurantes.onrender.com/v3/api-docs) | [Health](https://catalogo-restaurantes.onrender.com/actuator/health) |
| Cardápio | [API](https://catalogo-cardapio.onrender.com/) | [Swagger](https://catalogo-cardapio.onrender.com/swagger-ui/index.html) | [JSON](https://catalogo-cardapio.onrender.com/v3/api-docs) | [Health](https://catalogo-cardapio.onrender.com/actuator/health) |
| Busca | [API](https://catalogo-busca.onrender.com/) | [Swagger](https://catalogo-busca.onrender.com/swagger-ui/index.html) | [JSON](https://catalogo-busca.onrender.com/v3/api-docs) | [Health](https://catalogo-busca.onrender.com/actuator/health) |

No plano gratuito do Render, as APIs podem ficar inativas após um período sem uso. A primeira chamada pode demorar enquanto os serviços voltam a iniciar (*cold start*).

### Variáveis de ambiente no Render

#### Frontend (`catalogo-delivery`)

| Variável | Finalidade | Configuração publicada |
|---|---|---|
| `NODE_VERSION` | Versão do Node.js usada no build | `24` |
| `VITE_API_RESTAURANTES_URL` | URL base da API de Restaurantes | `https://catalogo-restaurantes.onrender.com` |
| `VITE_API_CARDAPIO_URL` | URL base da API de Cardápio | `https://catalogo-cardapio.onrender.com` |
| `VITE_API_BUSCA_URL` | URL base da API de Busca | `https://catalogo-busca.onrender.com` |
| `VITE_API_IDENTIDADE_URL` | URL base do servidor de autenticação da Identidade | `https://identidade-auth-staging.onrender.com` |
| `VITE_API_PERFIS_URL` | URL base da API de Perfis, usada no pré-preenchimento do cadastro de restaurante | `https://identidade-perfis-staging.onrender.com` |
| `VITE_IDENTIDADE_CADASTRO_URL` | Destino do link **Criar conta de loja** | `https://front-delivery-identidade.pages.dev/cadastro?tipo=loja` |
| `VITE_IDENTIDADE_CLIENT_ID` | Identificador público do cliente OAuth | `delivery-app` |
| `VITE_IDENTIDADE_REDIRECT_URI` | URL de retorno do OAuth | `https://catalogo-delivery.onrender.com/oauth/callback` |
| `VITE_IDENTIDADE_SCOPES` | Escopos OAuth opcionais | Vazio |

`VITE_API_PERFIS_URL` é configurada no painel do Render, em **catalogo-delivery → Environment**. As variáveis `VITE_*` são incorporadas durante o build do frontend.

#### APIs (Restaurantes, Cardápio e Busca)

| Serviço | Variável | Finalidade | Configuração publicada |
|---|---|---|---|
| Todas as APIs | `CATALOGO_CORS_ORIGENS_PERMITIDAS` | Origem do frontend permitida pelo CORS | `https://catalogo-delivery.onrender.com` |
| Todas as APIs | `SERVER_PORT` | Porta HTTP dentro do serviço | `10000` |
| Restaurantes | `SERVICE` | Módulo escolhido no build Docker | `restaurantes-service` |
| Cardápio | `SERVICE` | Módulo escolhido no build Docker | `cardapio-service` |
| Busca | `SERVICE` | Módulo escolhido no build Docker | `busca-service` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_MODO` | Modo de autenticação | `identidade` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_EMISSOR` | Emissor dos tokens de acesso | `https://identidade-auth-staging.onrender.com` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_AUDIENCIAS` | Audiência aceita nos tokens | `delivery-api` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_RBAC_URL` | URL do serviço de autorização da Identidade | `https://identidade-rbac-staging.onrender.com` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_TIMEOUT` | Tempo limite das chamadas à Identidade | `3s` |
| Cardápio e Busca | `RESTAURANTES_URL` | URL base da API de Restaurantes | `https://catalogo-restaurantes.onrender.com` |
| Busca | `CARDAPIO_URL` | URL base da API de Cardápio | `https://catalogo-cardapio.onrender.com` |
| Restaurantes | `RESTAURANTES_DB_URL`, `RESTAURANTES_DB_USERNAME`, `RESTAURANTES_DB_PASSWORD` | URL JDBC, usuário e senha do banco de Restaurantes | Preenchidos em **catalogo-restaurantes → Environment** |
| Cardápio | `CARDAPIO_DB_URL`, `CARDAPIO_DB_USERNAME`, `CARDAPIO_DB_PASSWORD` | URL JDBC, usuário e senha do banco de Cardápio | Preenchidos em **catalogo-cardapio → Environment** |

Restaurantes e Cardápio usam bancos separados no Neon. As chaves de conexão são declaradas com `sync: false` no [Blueprint](render.yaml). Busca consulta Restaurantes e Cardápio por HTTP e não usa banco próprio.

Mantenha `CATALOGO_IDENTIDADE_TIMEOUT` em `3s`. O frontend desiste da requisição após `10s`. Um limite maior na API pode deixar uma gravação pendente depois que o frontend já exibiu um erro, levando o usuário a repetir a operação.

## Equipe

- Pedro Vinicius
- Marcus Vinicius
- Lucas Cassiano
- João Faria

Os serviços possuem três responsabilidades principais:

* **Restaurantes:** gerenciamento dos dados, status e horários de funcionamento dos restaurantes.
* **Cardápio:** gerenciamento dos itens, preços, categorias e disponibilidade.
* **Busca:** pesquisa e filtragem de restaurantes e itens do cardápio.

---

# Arquitetura

Cada responsabilidade é um **microsserviço independente** (Spring Boot), com porta própria e comunicação **somente via HTTP**. Não há JOIN entre bancos: cada serviço com dados tem o **seu próprio banco** (*database per service*).

| Serviço | Módulo | Porta | Banco | Consome via HTTP |
|---|---|---|---|---|
| Restaurantes | `restaurantes-service` | `8004` | `db-restaurantes` (Postgres, host `5433`) | — |
| Cardápio | `cardapio-service` | `8005` | `db-cardapio` (Postgres, host `5434`) | Restaurantes |
| Busca | `busca-service` | `8006` | — (sem banco) | Restaurantes e Cardápio |

O módulo `catalogo-common` é uma biblioteca compartilhada (não é um serviço). Ela contém o `GlobalExceptionHandler`, que faz todo erro dos 3 serviços sair no formato padrão, e o cliente HTTP entre serviços, que tem timeout, gera log de cada chamada e converte falhas em erros amigáveis.

> As portas seguem a sugestão `8000 + 3 × (equipe − 1) + n` (Equipe 2 → 8004–8006) e ainda dependem do alinhamento da turma (#20). Todas podem ser trocadas pelo `.env`.

## Decisões arquiteturais (ADRs)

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

## Diagramas

Os diagramas ficam em [`docs/diagramas/`](docs/diagramas/README.md), em Mermaid, e o GitHub os
renderiza direto no navegador:

- [Contexto (C4 nível 1)](docs/diagramas/01-contexto.md) e [contêineres (C4 nível 2)](docs/diagramas/02-conteineres.md);
- [implantação](docs/diagramas/03-implantacao.md) no Render, no Neon e na Identidade publicada;
- sequências do [login e cadastro](docs/diagramas/04-sequencia-login-cadastro.md), da [Busca](docs/diagramas/05-sequencia-busca.md) e do [Checkout](docs/diagramas/06-sequencia-checkout.md);
- modelo de dados dos bancos [`restaurantes`](docs/diagramas/07-er-restaurantes.md) e [`cardapio`](docs/diagramas/08-er-cardapio.md).

## Como os serviços conversam

- **Cardápio → Restaurantes:** ao cadastrar um produto, o Cardápio valida o restaurante em `GET /api/restaurantes/{id}`. O cardápio do restaurante é criado automaticamente no primeiro produto.
- **Restaurantes:** `DELETE /api/restaurantes/{id}` é uma exclusão lógica, altera o status para `INDISPONIVEL` e não remove o cardápio do outro serviço.
- **Busca → Restaurantes e Cardápio:** a busca lê `GET /api/restaurantes` e `GET /api/produtos` e aplica os filtros.
- Toda chamada aparece no log do terminal, por exemplo:
  ```
  [Cardápio] -> GET http://restaurantes:8004/api/restaurantes/1 (consultando o serviço de Restaurantes)
  [Cardápio] <- 200 de Restaurantes em 12 ms
  ```

## Datas e horários

As APIs usam ISO 8601. Horários de funcionamento são enviados como `HH:mm:ss`
(por exemplo, `18:00:00`) e o dia da semana usa os valores do enum `DiaSemana`
(`DOMINGO` a `SABADO`). `GET` e `PUT /api/restaurantes/{id}/horarios` devolvem
os dias nessa ordem da semana, seja qual for a ordem de envio; um dia sem
horário não aparece na lista. Instantes, como `excluidoEm`, usam UTC com `Z`
(por exemplo, `2026-08-24T14:30:00Z`). Não envie datas em formato regional.

Os horários de funcionamento representam a hora local de `America/Recife`.
Esse é o fuso definido para o futuro cálculo de "aberto agora"; instantes
gravados e serializados usam UTC.

## Resiliência

Se um serviço cair, quem depende dele **continua no ar** e responde com o formato de erro padrão:

| Situação | Resposta |
|---|---|
| Recurso não existe no outro serviço | `404 {"erro": true, "mensagem": "Restaurante 99 não encontrado."}` |
| Requisição inválida (ex.: cadastro sem nome) | `400 {"erro": true, "mensagem": "restauranteNome: ..."}` |
| Escrita sem token, ou com token inválido, expirado ou revogado | `401` com `WWW-Authenticate: Bearer` |
| Conta que não é `LOJA`, ou que não é dona do restaurante | `403` |
| Identidade (JWKS ou RBAC) fora do ar, ou integração não configurada | `503`: na dúvida, a escrita não acontece |
| Outro serviço fora do ar, em timeout (3 s) ou com erro 5xx | `503 {"erro": true, "mensagem": "O serviço de Restaurantes está indisponível no momento. ..."}` |
| Resposta inesperada do outro serviço | `502` |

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
  o log mostra com o nome do serviço (`Cardápio`). Sem ele (Postman, navegador, serviços de outras equipes), aparecem
  o `User-Agent` e o IP.
- **Identidade:** aparecem a validação do token no RBAC (`-> POST /v1/tokens/validar`) e o
  download das chaves públicas (`-> GET .../jwks.json`), que acontece na primeira escrita
  autenticada e quando a Identidade troca de chave.
- **Fora do log:** healthcheck (`/actuator`), Swagger e preflight de CORS (`OPTIONS`).
- **SQL:** `spring.jpa.show-sql` fica desligado para não poluir o terminal. Para depurar, rode
  `SPRING_JPA_SHOW_SQL=true docker compose up -d` ou defina a variável no `.env`.
- **Tempo do `503`:** o timeout (3 s, `SERVICOS_TIMEOUT`) vale para conectar e para ler a resposta.
  Com o contêiner parado, o nome do serviço some do DNS do Docker e a consulta ao DNS pode levar
  alguns segundos a mais, como no exemplo acima.

## Autenticação (Identidade)

O login é da Identidade (Equipe 1), pelo fluxo OAuth **Authorization Code + PKCE**: o front
redireciona o usuário para a página de login da Identidade e recebe um *access token* (JWT).
O Catálogo não guarda senha nem dados pessoais; ele só valida esse token nas escritas.

**Divisão de dados acordada com a Equipe 1** (27/11/2026). O Perfis também tem uma `Loja` com
dados parecidos com os do nosso restaurante; para não haver duas fontes de verdade, ficou combinado:

| Dado | Fonte oficial |
|---|---|
| Conta e empresa: razão social, CNPJ, e-mail, status da conta | Perfis (Identidade) |
| Dados comerciais do restaurante: nome de exibição, descrição, imagem, categoria, endereço e telefone do restaurante, taxa, pedido mínimo, tempos, horários, status de funcionamento e cardápio | Catálogo |

A ligação entre os dois é só o `ownerUserId` (o `sub` do token). O Catálogo não lê a `Loja` do
Perfis, e o cliente encontra os restaurantes pela Busca do Catálogo. Uma conta pode ter mais de um
restaurante.

**Fluxo da loja:**

1. A loja cria a conta na tela de cadastro da Equipe 1 (`POST /lojas` no Perfis). A conta fica
   **ativa assim que o CNPJ é validado** (dígitos verificadores); não há aprovação manual.
2. Faz login pelo nosso front, na página hospedada pela Identidade.
3. Cadastra e gerencia restaurantes, horários, status e cardápio pelo nosso painel, com o token.

**Quem precisa de token:** só as escritas (`POST`, `PUT`, `PATCH`, `DELETE`) de Restaurantes e
Cardápio, no cabeçalho `Authorization: Bearer <access token>`. Todas as leituras (`GET`) e a
validação de itens do Checkout (`POST /api/produtos/validacao`) continuam públicas.

**Como o token é validado** (em `catalogo-common/.../seguranca`), conforme o contrato da Identidade:

1. **Localmente, pelo JWKS:** assinatura RS256 com a chave pública publicada em
   `/.well-known/jwks.json`, cabeçalho `typ: at+jwt`, `iss` igual ao emissor, `aud` com uma das
   audiências aceitas, `exp` no futuro, `sub` com o UUID da conta e `role` presente. As chaves
   ficam em cache, então não há chamada à Identidade por requisição nesta etapa.
2. **Online, no RBAC:** `POST /v1/tokens/validar` com o mesmo token. Detecta o que a etapa local
   não vê: token revogado (logout) e papel alterado depois da emissão. O papel usado é o que o
   RBAC devolve.

Se a Identidade não puder ser consultada, a escrita responde `503` (falha fechada).

**Quem pode escrever:** contas com papel `LOJA`. Ao cadastrar um restaurante, a conta do token
vira a dona (`ownerUserId` = `sub` do token, um UUID). Alterar o restaurante, seus horários, status,
produtos ou adicionais exige ser a dona; outra conta recebe `403`. O `ownerUserId` nunca vem do
corpo da requisição.

**Configuração** (variáveis de Restaurantes e Cardápio; veja `.env.example`):

| Variável | Padrão | Descrição |
|---|---|---|
| `CATALOGO_IDENTIDADE_MODO` | `identidade` | `identidade` valida de verdade; `mock` aceita token **sem assinatura** (só desenvolvimento) |
| `CATALOGO_IDENTIDADE_EMISSOR` | `http://127.0.0.1:18001` | Valor exato da claim `iss` |
| `CATALOGO_IDENTIDADE_JWKS_URI` | `<emissor>/.well-known/jwks.json` | No Compose: `http://host.docker.internal:18001/...` |
| `CATALOGO_IDENTIDADE_AUDIENCIAS` | vazio | Valores aceitos em `aud`, separados por vírgula. **Obrigatório** |
| `CATALOGO_IDENTIDADE_RBAC_URL` | vazio | Base do serviço de Autorização/RBAC. **Obrigatório** com a validação online |
| `CATALOGO_IDENTIDADE_VALIDACAO_ONLINE` | `true` | O contrato exige `true` para tokens de usuário |
| `CATALOGO_IDENTIDADE_TIMEOUT` | `3s` | Limite das chamadas ao JWKS e ao RBAC. Mantenha até `4s` (veja [Staging da Identidade](#staging-da-identidade)) |

Sem `AUDIENCIAS` e `RBAC_URL`, os serviços sobem, as leituras funcionam e as escritas respondem
`503` dizendo o que falta.

Valores da pilha local da Equipe 1 (o `iss` fica em `127.0.0.1`, mas o JWKS e o RBAC são chamados de
dentro dos contêineres, por isso `host.docker.internal`; o `compose.yaml` já tem o `extra_hosts`):

```env
CATALOGO_IDENTIDADE_MODO=identidade
CATALOGO_IDENTIDADE_EMISSOR=http://127.0.0.1:18001
CATALOGO_IDENTIDADE_JWKS_URI=http://host.docker.internal:18001/.well-known/jwks.json
CATALOGO_IDENTIDADE_AUDIENCIAS=delivery-api
CATALOGO_IDENTIDADE_RBAC_URL=http://host.docker.internal:18003
```

> **Atenção:** sem `.env`, o Compose aponta para a pilha **local** da Equipe 1 (`127.0.0.1:18001`).
> Para o staging, use o `.env.staging.example` (abaixo).

**Desenvolvendo sem a Identidade (modo mock):** suba com `CATALOGO_IDENTIDADE_MODO=mock`. Os
serviços avisam no log e aceitam um JWT sem assinatura com `sub` (UUID) e `role`, como
`eyJhbGciOiJub25lIn0.eyJzdWIiOiI1ZWVkMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJyb2xlIjoiTE9KQSJ9.`
(conta `5eed0000-0000-4000-8000-000000000001`, papel `LOJA`, a mesma da seed). Nunca use o mock fora
da sua máquina: qualquer pessoa consegue montar um token aceito por ele.

**No Swagger,** as escritas aparecem com cadeado: clique em **Authorize** e cole o token.

O acesso serviço a serviço da Identidade (Client Credentials) está desativado no contrato e
não é usado pelo Catálogo.

**Por que o JWKS e o RBAC não usam o `ClienteHttp`.** O `ClienteHttp` do `catalogo-common` é o
cliente das chamadas entre os nossos serviços: faz só `GET` e `DELETE` e traduz `404` em "não
encontrado" e qualquer outro `4xx` em falha de integração. As duas chamadas à Identidade não se
encaixam nisso:

- **JWKS:** quem busca e guarda as chaves em cache é o `NimbusJwtDecoder` do Spring, que só aceita
  um `RestOperations`. Por isso `VerificadorJwtLocal` passa a ele um `RestTemplate` com timeout.
- **RBAC:** é um `POST` com `Authorization: Bearer`, e `401`/`403` significam "token recusado" (vira
  `401` para o usuário), não falha de integração. `ValidacaoOnlineRbac` usa um `RestClient` próprio
  para tratar cada resposta como o contrato pede e nunca registra o token no log.

A busca de itens continua funcionando sem o serviço de Restaurantes: os itens voltam apenas sem `restauranteNome`/`restauranteStatus`/`restauranteAbertoAgora`. Com o serviço no ar, itens de restaurantes que não existem mais são descartados. A exceção são os filtros que dependem do restaurante (`categoriaRestaurante`, `abertoAgora` e `entregaGratis` em `/api/busca/itens`): sem o serviço não há como aplicá-los, e a busca responde `503`.

### Staging da Identidade

A Equipe 1 publicou a Identidade no Render. Para rodar o Catálogo integrado a ela:

```bash
cp .env.staging.example .env
docker compose up -d --build
```

| Item | Staging |
|---|---|
| Emissor (`iss`) | `https://identidade-auth-staging.onrender.com` |
| JWKS | `https://identidade-auth-staging.onrender.com/.well-known/jwks.json` |
| RBAC | `https://identidade-rbac-staging.onrender.com` |
| `aud` | `delivery-api` (aguardando a Equipe 1 confirmar) |
| Cliente OAuth do front | `delivery-app` |
| Cadastro de conta LOJA | <https://front-delivery-identidade.pages.dev/cadastro?tipo=loja> |

- **Render parado:** os serviços do staging dormem sem uso e a primeira chamada pode levar perto
  de 1 minuto. A primeira escrita depois disso responde `503`, mas acorda o RBAC; tente de novo em
  instantes. **Não aumente `CATALOGO_IDENTIDADE_TIMEOUT`** (padrão `3s`, no máximo `4s`): o front
  desiste de cada requisição em 10 s, e o JWKS e o RBAC podem ser chamados em sequência na mesma
  escrita. Com um limite maior, o front mostra erro, o back grava quando a Identidade responde e a
  nova tentativa duplica o restaurante ou o produto.
- **Login pelo nosso front:** o cliente `delivery-app` do staging precisa ter os callbacks
  `http://localhost:3000/oauth/callback` e `http://localhost:5173/oauth/callback` registrados, e o
  CORS do Auth precisa aceitar essas origens. Enquanto não estiverem, a página de login da Identidade
  responde `400 Cliente ou endereço de retorno inválido`.
- **Token pelo terminal:** para testar as escritas (curl, Postman, Swagger) ou preencher o
  `SEED_TOKEN` sem depender do front, use o script abaixo. Ele faz o mesmo fluxo PKCE do front e
  pede a senha no terminal, sem gravá-la. O script mostra `sub`, `role` e `aud` no stderr e imprime
  só o token no stdout:

  ```bash
  TOKEN=$(python3 scripts/token_identidade.py loja@exemplo.com)
  curl -X POST http://localhost:8004/api/restaurantes -H "Authorization: Bearer $TOKEN" \
       -H "Content-Type: application/json" -d @restaurante.json
  ```

Os valores de produção (`iss`, `aud` e URLs com HTTPS) serão enviados pela Equipe 1 no deploy.

## Executando

Pré-requisito: apenas Docker. Não é preciso instalar Java, Maven nem Postgres.

```bash
docker compose up -d --build      # sobe os 3 serviços, os 2 bancos, a seed e o front (http://localhost:3000)
docker compose logs -f cardapio busca   # acompanha as integrações
docker compose down               # para tudo (adicione -v para apagar os dados)
```

Nenhum `.env` é necessário. Para trocar portas ou credenciais, copie `.env.example` para `.env`.

### Dados de exemplo

No Compose local, o contêiner `seed` espera Restaurantes e Cardápio ficarem
saudáveis e cadastra, pelas APIs, dois restaurantes pensados para exercitar
os filtros da Busca:

| Restaurante | Cidade | Status | Categoria | Produtos |
|---|---|---|---|---|
| Pizzaria Exemplo | Recife | `ABERTO` | `PIZZARIA` | Pizza Margherita (R$ 25,90), Pizza Calabresa (R$ 28,90), Pizza Quatro Queijos (R$ 32,90, **indisponível**), Refrigerante Lata (R$ 6,00) |
| Açaí Exemplo | Olinda | `FECHADO` | `ACAI` | Açaí 500 ml (R$ 18,00), Água Mineral (R$ 3,50) |

As pizzas Margherita e Calabresa recebem **Queijo extra** (R$ 3,50) e
**Borda recheada** (R$ 6,00). O Açaí recebe **Leite em pó** (R$ 2,50)
e **Granola extra** (R$ 1,50, indisponível).

A seed termina após o cadastro e não duplica registros: restaurantes, produtos
e adicionais que já existem (mesmo nome no respectivo contexto) são mantidos;
só o que falta é cadastrado. Os dados ficam nos volumes dos bancos. Os dados
o dono de exemplo estão em `scripts/seed.py`. Como as escritas exigem token, a seed só
cadastra no modo mock (ela gera um token de dev da conta `5eed0000-0000-4000-8000-000000000001`)
ou com `SEED_TOKEN` (token de uma conta `LOJA` real); sem nenhum dos dois, ela avisa e não faz nada.

```bash
docker compose logs seed                  # confere o resultado da seed
curl http://localhost:8004/api/restaurantes
curl http://localhost:8005/api/produtos
curl "http://localhost:8006/api/busca/restaurantes?status=ABERTO"
curl "http://localhost:8006/api/busca/itens?nome=acai"          # ignora acentos
curl "http://localhost:8006/api/busca/itens?disponivel=false"
curl "http://localhost:8006/api/busca/itens?nome=pizza&precoMin=2000&precoMax=3000&sort=preco,desc"
curl "http://localhost:8006/api/busca/restaurantes?abertoAgora=true&page=0&size=10"
curl "http://localhost:8006/api/busca/restaurantes?entregaGratis=true"
curl "http://localhost:8006/api/busca/itens?nome=calabresa&abertoAgora=true&categoriaRestaurante=PIZZARIA"
```

Para desativar a seed, defina `SEED_ENABLED=false` no `.env`. Se algum serviço
apontar para um banco externo, ela é ignorada; `SEED_ALLOW_EXTERNAL=true` no
`.env` permite executar a seed nesse banco explicitamente. Para adicionar os
novos exemplos a volumes já existentes, execute `docker compose run --rm seed`.

### Swagger e especificação OpenAPI

Com `docker compose up -d --build`, cada serviço disponibiliza sua própria documentação:

| Serviço | Swagger UI | OpenAPI (JSON) |
|---|---|---|
| Restaurantes | <http://localhost:8004/swagger-ui.html> | <http://localhost:8004/v3/api-docs> |
| Cardápio | <http://localhost:8005/swagger-ui.html> | <http://localhost:8005/v3/api-docs> |
| Busca | <http://localhost:8006/swagger-ui.html> | <http://localhost:8006/v3/api-docs> |

No Swagger UI, abra uma rota e use **Try it out** para enviar uma requisição.
Para verificar a especificação diretamente, execute, por exemplo,
`curl http://localhost:8004/v3/api-docs`. Se alterar as portas no `.env`, use
as portas configuradas. O healthcheck de cada serviço está em
`http://localhost:{porta}/actuator/health`.

### Rodando um serviço pela IDE

Suba só os bancos com `docker compose up -d db-restaurantes db-cardapio` e rode a classe `*Application` do módulo desejado. Os valores padrão já apontam para `localhost`.

### Build e testes

```bash
./mvnw verify                          # todos os módulos
./mvnw -pl cardapio-service -am package  # um serviço (e o que ele usa)
```

### Relatórios de cobertura

O comando `./mvnw verify` também gera um relatório HTML do JaCoCo em cada módulo.
Abra o `index.html` do módulo que deseja consultar:

- `catalogo-common/target/site/jacoco/index.html`
- `restaurantes-service/target/site/jacoco/index.html`
- `cardapio-service/target/site/jacoco/index.html`
- `busca-service/target/site/jacoco/index.html`

O `verify` falha se algum módulo, ou qualquer classe de service, ficar abaixo de
75% de cobertura de linhas.

No front, `npm run test:coverage` (em `frontend/`) roda os testes com cobertura do
Vitest e gera o relatório HTML em `frontend/coverage/index.html` (e o `lcov.info`).
O comando falha se linhas, statements, funções ou branches ficarem abaixo de 75%.
A conta inclui os arquivos que nenhum teste importa; ficam de fora só `main.tsx`
(que apenas monta o React), os `*.d.ts` e os próprios testes.

### Integração contínua

O workflow `.github/workflows/ci.yml` roda em todo pull request para `dev` ou `main`
e em todo push nessas duas branches. Ele tem dois jobs:

| Job | O que verifica |
|---|---|
| `Maven verify` | `./mvnw verify` (testes e cobertura mínima do back) |
| `Frontend` | `npm ci`, `npm run lint`, `npm run format:check`, `npm run test:coverage` (testes e cobertura mínima do front) e `npm run build` |

Na página de cada execução (aba **Actions**), o resumo do job `Maven verify` mostra a
cobertura de linhas e branches de cada módulo. Os relatórios HTML do JaCoCo ficam no
artefato `cobertura-backend`. O job `Frontend` faz o mesmo com a cobertura do Vitest,
no artefato `cobertura-frontend`. Antes de abrir um PR do front, rode `npm run format`
para o job `Frontend` não falhar na formatação.

## Frontend

O front em `frontend/` é **complementar**: a avaliação continua sendo feita pelas
APIs (Postman/Swagger). Ele inclui a Home com a busca, a página somente leitura do
restaurante, o painel do cardápio e o login OAuth de usuário com Authorization Code + PKCE.
A guarda de rotas filtra o acesso pelo papel do token; a validação do token
e a autorização das operações ainda dependem da integração do back-end (#31).

**Stack:** Vite + React + TypeScript (estrito), React Router, TanStack Query para
dados e cache, `fetch` nativo, CSS puro com variáveis (cores, fontes e espaçamentos
do protótipo), Vitest, ESLint e Prettier. Requer Node 22.12 ou mais novo.

```
frontend/src/
├── assets/       # imagens, fontes e arquivos estáticos
├── components/   # componentes compartilhados (Layout, Navbar, Botao, EstadoMensagem, Carregando...)
├── context/      # estado global: notificações, consultas e sessão de autenticação
├── hooks/        # hooks reutilizáveis e de consulta, incluindo useAutenticacao
├── pages/        # Home, Restaurante, PainelCardapio, Login, callback OAuth e NaoEncontrada (404)
├── services/     # client HTTP, OAuth PKCE, consultas e APIs do catálogo
├── styles/       # tema.css (variáveis) e global.css
└── utils/        # preço (centavos e digitado em reais), datas, rótulos, cardápio, horários, filtros da busca e paginação
```

### Variáveis de ambiente

| Variável | Padrão local | Uso |
|---|---|---|
| `VITE_API_RESTAURANTES_URL` | `http://localhost:8004` | Serviço de Restaurantes |
| `VITE_API_CARDAPIO_URL` | `http://localhost:8005` | Serviço de Cardápio |
| `VITE_API_BUSCA_URL` | `http://localhost:8006` | Serviço de Busca |
| `VITE_API_IDENTIDADE_URL` | `http://127.0.0.1:18001` | Emissor OAuth usado para descoberta de metadados |
| `VITE_IDENTIDADE_CLIENT_ID` | `delivery-app` | Cliente público registrado para o front na Identidade |
| `VITE_IDENTIDADE_REDIRECT_URI` | `http://localhost:5173/oauth/callback` | Callback que também precisa estar registrado no serviço |
| `VITE_IDENTIDADE_SCOPES` | vazio | Escopos opcionais de usuário publicados pelo serviço |
| `VITE_IDENTIDADE_CADASTRO_URL` | vazio | Tela de cadastro de conta LOJA da Equipe 1; com ela, o login mostra "Criar conta de loja" |

Para o staging da Identidade, use `cp .env.staging.example .env` (em `frontend/` ou na raiz, para o
Compose). Veja [Staging da Identidade](#staging-da-identidade).

> As `VITE_*` são **gravadas no JavaScript durante o build** e quem chama as APIs
> é o **navegador**. Por isso elas apontam para `localhost` com as portas
> publicadas, e não para os nomes internos do Docker (`restaurantes:8004`). Mudou
> uma URL? Gere o build de novo (`docker compose up -d --build frontend`). No
> Compose, os valores vêm das portas do `.env` (`RESTAURANTES_PORT` etc.).

### Rodando localmente

```bash
docker compose up -d restaurantes cardapio busca   # back-end (ou tudo, com a seed)
cd frontend
cp .env.example .env
npm install
npm run dev            # http://localhost:5173
```

| Comando (em `frontend/`) | O que faz |
|---|---|
| `npm run test` | Testes unitários (Vitest) dos utilitários, dos serviços, do client HTTP e do QueryClient |
| `npm run test:coverage` | Os mesmos testes com cobertura; falha abaixo de 75% (relatório em `coverage/`) |
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier |
| `npm run build` | Checagem de tipos e build de produção em `dist/` |

### Com Docker Compose

`docker compose up -d --build` também gera a imagem do front (Node para o build e
nginx para servir os arquivos, com fallback para `index.html` nas rotas do React).
O contêiner `frontend` só sobe depois que Restaurantes, Cardápio e Busca ficam
saudáveis e responde em <http://localhost:3000>. A porta pode ser trocada com
`FRONTEND_PORT` no `.env`.

O login usa o **cliente público** `delivery-app` da Identidade, com Authorization Code + PKCE
(S256) e sem `client_secret`. Na pilha local da Equipe 1, os callbacks
`http://localhost:3000/oauth/callback` e `http://localhost:5173/oauth/callback` já estão
registrados, e o CORS do Auth libera essas duas origens. O `redirect_uri` configurado no front
precisa ser exatamente um deles. **Não crie nem exponha `client_secret` no front.**
Os valores `VITE_*` são incorporados no JavaScript durante o build; não são segredos.

No deploy, a URL do front publicado precisa ser enviada à Equipe 1 (para o callback e o CORS do
Auth) e incluída em `CATALOGO_CORS_ORIGENS_PERMITIDAS`.

Os tokens ficam apenas em memória no navegador. A renovação usa refresh token
rotativo e o logout revoga a sessão. Um refresh de página encerra a sessão local e
exige novo login.

O painel abre só para contas `LOJA`, o mesmo papel que o back-end exige nas escritas
(comparado sem diferenciar maiúsculas e sem o prefixo `ROLE_`). Um papel desconhecido não
impede o login; ele só não abre o painel.
O papel lido do access token serve somente para mostrar/esconder rotas na interface;
não valida a assinatura no navegador e não substitui a autorização do back-end. As
operações de escrita enviam `Authorization: Bearer <access_token>` quando há sessão.

### Páginas

| Rota | Página | Dados |
|---|---|---|
| `/` | Home: busca de restaurantes e de pratos (somente leitura) | `GET /api/busca/restaurantes` e `GET /api/busca/itens` |
| `/restaurante/:id` | Restaurante e cardápio (somente leitura) | `GET /api/restaurantes/{id}`, `GET /api/restaurantes/{id}/horarios` e `GET /api/restaurantes/{id}/cardapio` |
| `/painel` | Redireciona para `/painel/restaurantes` | — |
| `/painel/restaurantes` | Painel protegido para contas de loja; lista os restaurantes ativos associados à conta (com o link para o cardápio de cada um), cadastra e altera dados, status e horários | `GET/POST /api/restaurantes`, `PUT/PATCH /api/restaurantes/{id}` e `GET/PUT /api/restaurantes/{id}/horarios` |
| `/painel/restaurantes/:restauranteId/cardapio` | Painel protegido para contas de loja; lista e gerencia itens do restaurante indicado na rota | `GET /api/restaurantes/{id}/cardapio`, `GET /api/categorias`, `POST /api/restaurantes/{id}/cardapio`, `PUT /api/produtos/{id}`, `PATCH /api/produtos/{id}/disponibilidade` e `DELETE /api/produtos/{id}` |
| `/login` | Inicia o login hospedado com Authorization Code + PKCE | Metadados OAuth e troca de código |
| `/oauth/callback` | Valida `state`, troca o código e estabelece a sessão | `POST /v1/oauth/tokens` |
| qualquer outra | Página não encontrada | — |

O painel converte o preço digitado em reais para centavos antes de enviar à API.
Como a autorização de proprietário ainda não está integrada, use essa rota somente
no ambiente local/de desenvolvimento; a tela exibe esse estado.

O painel de restaurantes envia o Bearer nas consultas e gravações e usa o identificador
numérico da conta para filtrar a listagem de restaurantes ativos retornada pela API. Essa
filtragem serve somente para apresentar os dados: a autorização precisa ser aplicada pelo
serviço de Restaurantes. A listagem atual omite restaurantes `INDISPONIVEL`; após marcar um
restaurante como indisponível, ele permanece na tela até uma nova carga, mas não pode ser
recuperado pela listagem após recarregar. A integração da #31 precisa fornecer a listagem
autenticada do proprietário (incluindo seus restaurantes indisponíveis) e aplicar a
propriedade em cadastro, edição, status e horários. O front mostra as mensagens `400` e
`403` recebidas da API, mas não substitui essa validação do servidor.

**Tela inicial (busca).** Usa só o serviço de Busca, numa consulta por vez: a aba
**Restaurantes** chama `/api/busca/restaurantes` e a aba **Pratos**, `/api/busca/itens`.
Cada cartão (restaurante ou prato) abre a página do restaurante.

| Na tela | Na URL do front | `/api/busca/restaurantes` | `/api/busca/itens` |
|---|---|---|---|
| Campo de busca (nome) | `nome` | `nome` | `nome` |
| Cartão de categoria do restaurante | `categoria` | `categoria` | `categoriaRestaurante` |
| "Abertos agora" | `abertoAgora=true` | `abertoAgora=true` | `abertoAgora=true` |
| "Entrega grátis" | `entregaGratis=true` | `entregaGratis=true` | `entregaGratis=true` |
| "Só disponíveis", só na aba Pratos | `disponivel=true` | — | `disponivel=true` |
| "Ordenar por: Menor taxa de entrega" (Restaurantes) | `ordem=taxa` | `sort=taxaEntrega,asc` | — |
| "Ordenar por: Menor tempo de entrega" (Restaurantes) | `ordem=tempo` | `sort=tempoEstimado,asc` | — |
| "Ordenar por: Menor preço" / "Maior preço" (Pratos) | `ordem=menor-preco` / `ordem=maior-preco` | — | `sort=preco,asc` / `sort=preco,desc` |
| Preço "De" / "Até" (em reais), só na aba Pratos | `precoMin` / `precoMax` (centavos) | — | `precoMin` / `precoMax` |
| Aba Pratos | `tipo=pratos` | — | — |
| Página | `pagina` (começa em 1) | `page = pagina − 1`, `size=12` | igual |

- **Filtros na URL:** o link pode ser compartilhado e o "voltar" do navegador funciona.
  Valores inválidos na URL são ignorados, para não gerar `400`. "Abertos agora", "Entrega
  grátis" e "Só disponíveis" desligados omitem o parâmetro (a API trataria `false` como "só
  os fechados", "só com taxa" e "só os indisponíveis").
- **Busca por nome:** aplicada 400 ms depois da última tecla (ou na hora, com Enter), sem
  criar uma entrada no histórico por tecla. Ignora acentos e maiúsculas, como a API.
- **Preço:** digitado em reais (`25`, `25,90` ou `25.90`) e convertido para centavos inteiros
  sem ponto flutuante. Limites incluídos. Valor inválido ou "De" maior que "Até" mostra a
  mensagem no campo e não chama a API. Ao voltar para a aba Restaurantes, a faixa e "Só
  disponíveis" são limpos; o termo, a categoria, "Abertos agora" e "Entrega grátis" continuam.
- **Ordenação:** "Ordenar por" fica na linha dos filtros rápidos no computador e abaixo deles no celular.
  As opções variam por aba. A ordem padrão é "Nome (A–Z)", que não
  envia `sort`. A URL guarda uma chave do front (`ordem`), e uma chave inválida ou de outra
  aba é ignorada. Trocar de aba volta para a ordenação padrão. "Limpar filtros" também zera a
  ordenação, mas ordenar sozinho não faz o botão aparecer (não esconde resultados).
- **Paginação:** 12 por página, com "Anterior" e "Próxima". A página anterior continua na
  tela (esmaecida) enquanto a nova carrega, e o foco vai para o título dos resultados.
  Uma página além da última (por exemplo, num link antigo) leva para a última.
- **Estados:** carregando; lista vazia com "Limpar filtros"; Busca fora do ar, ou `503`
  por Restaurantes/Cardápio fora do ar, mostram "A busca está indisponível no momento."
  com "Tentar de novo", sem detalhes técnicos. Em Pratos, um `503` com categoria, "Abertos
  agora" ou "Entrega grátis" avisa que esses filtros podem estar indisponíveis, porque dependem
  do Restaurantes (o Cardápio fora do ar responde o mesmo `503`). "Buscar sem esses filtros"
  remove só eles, e o resto da busca continua; se o erro persistir, aparece a mensagem comum,
  sem repetir a oferta. Se a Busca devolver pratos sem
  `restauranteNome` (Restaurantes fora do ar e nenhum filtro de restaurante), os cartões
  aparecem sem o restaurante e com um aviso. Pratos indisponíveis aparecem esmaecidos.
- **Visual:** as categorias aparecem em cartões roláveis com nomes curtos ("Brasileira",
  "Japonesa") e emojis decorativos. A foto do restaurante aparece no cartão e na página da loja.
  Quando falta ou falha, o emoji da categoria ocupa o lugar. Restaurantes fechados aparecem
  esmaecidos, com cores (e não
  `opacity`) para manter o contraste AA.
- **Diferenças para o protótipo:** o texto não encontra restaurantes pelos pratos nem pela
  categoria (a API procura no nome e na descrição); não há ordenação por nota nem
  "abertos primeiro" (a ordem padrão é por nome); restaurantes sem cardápio também aparecem.
  O seletor "Ordenar por" não existe no protótipo; foi mantido por decisão da #65, e o
  "Só disponíveis" é um chip, e não uma opção do painel "Mais filtros" do protótipo.
  O cartão do restaurante mostra só "Fechado agora", sem "abre amanhã às 11:00", porque a
  Busca não devolve os horários.

**Página do restaurante.** As três consultas correm em paralelo; só a do restaurante
bloqueia a tela.

- **Cabeçalho:** nome, categoria, tempo estimado, taxa de entrega e o selo de situação.
  Aberto ou fechado vem sempre de `abertoAgora` (calculado pelo back); os horários só
  completam o texto, como no protótipo: "Aberto · fecha às 23:30", "Fechado · abre hoje às
  18:00", "abre amanhã às 11:00" ou "abre sexta às 11:00". Com status `FECHADO` (definido
  pelo dono), sem horários ou enquanto eles carregam, o selo mostra "Fechado agora" ou
  "Aberto agora"; `INDISPONIVEL` mostra "Indisponível". Fora do horário ou indisponível
  aparece um aviso, com a previsão de abertura quando houver, mas o cardápio continua
  visível (o restaurante desativado segue acessível pelo id). A previsão usa o instante em
  que o restaurante foi carregado, o mesmo do `abertoAgora`.
- **Informações:** descrição, endereço, telefone e horários. O resumo mostra o dia de
  hoje em `America/Recife` ("Hoje, 18:00 às 23:00" ou "Fechado hoje") e abre a semana
  de domingo a sábado; dias sem horário aparecem como "Fechado".
- **Cardápio:** itens agrupados por categoria numa ordem fixa de exibição (entradas,
  salgados, lanches, pratos principais, pizzas, orientais, vegetarianos, sobremesas e
  bebidas, em `utils/cardapio.ts`); categorias desconhecidas vão para o fim, em ordem
  alfabética. Dentro da categoria, a ordem é a de cadastro (`id`). Preços via
  `formatarPreco`. Itens indisponíveis aparecem esmaecidos, com `aria-disabled` e o
  texto "Indisponível no momento". Sem imagem (ou se ela falhar), aparece a inicial do nome.
  Adicionais e o botão de adicionar à sacola ficam para a issue da sacola.
- **Estados:** carregando; id inválido (ex.: `/restaurante/abc`, sem chamar o back) ou
  404 de Restaurantes mostram "Restaurante não encontrado"; falha de Restaurantes mostra
  erro com "Tentar de novo" ("A página do restaurante está indisponível…", para não parecer o
  status da loja); falha do Cardápio ou dos horários afeta só a respectiva parte. O Cardápio responde `[]` (nunca 404) para restaurante sem itens, e a tela mostra
  "Este restaurante ainda não cadastrou o cardápio."

A seed não cadastra horários; para ver a semana preenchida, use
`PUT /api/restaurantes/{id}/horarios` (veja o Swagger de Restaurantes).

### Erros e convenções

- Todo acesso às APIs passa por `services/http.ts`, que converte o erro padrão
  `{"erro": true, "mensagem": "..."}`, respostas 5xx, falhas de rede e timeout
  (10 s) em `ApiError` (`status` e `message` em português; status `0` sem resposta).
  **Exceção:** `services/acordarServicos.ts` chama o `/actuator/health` dos três serviços com
  `fetch` direto (`no-cors`), ao abrir o site, só para acordá-los no Render gratuito. A resposta
  não é lida e as falhas são ignoradas, então não há erro a converter.
- **Mensagens na tela** saem sempre de `utils/mensagensErro.ts`, nunca direto de `message`, que
  pode citar o serviço ou a falha de rede:
  - **sem resposta ou 5xx** (`ehIndisponivel`): "{O que} está indisponível no momento. Tente
    novamente em instantes.", em que "{O que}" é o que a pessoa tentou ver ("O cardápio"), e não
    o nome do serviço;
  - **4xx:** os painéis e os toasts mostram a explicação do back (validação, permissão); as telas
    públicas mostram uma mensagem genérica, exceto no 404 do restaurante;
  - **resposta ilegível ou erro desconhecido:** mensagem genérica;
  - **ao salvar ou excluir, sem resposta, com 5xx ou com resposta ilegível:** o back pode ter
    salvado (ex.: timeout), então a mensagem pede para conferir antes de tentar de novo. As consultas afetadas
    são marcadas como desatualizadas e refeitas ao reabrir o painel. A tela em edição preserva
    o formulário durante a reconexão.
- O `QueryClient` mostra os erros num toast automaticamente, com essas mesmas mensagens. Uma tela
  que trata o erro por conta própria passa `meta: { silenciarErro: true }` na consulta.
  Erros 4xx não são repetidos; falhas de rede e 5xx são tentadas mais duas vezes.
- Preços chegam em centavos: use `formatarPreco(2590)` → `R$ 25,90`. Datas e horas
  usam `formatarDataHora` / `formatarHorario` (fuso `America/Recife`).

### CORS

Os três serviços aceitam chamadas do navegador vindas das origens em
`catalogo.cors.origens-permitidas` (variável `CATALOGO_CORS_ORIGENS_PERMITIDAS`,
lista separada por vírgula). O padrão é `http://localhost:5173,http://localhost:3000`.
A configuração fica no `catalogo-common` e vale para as rotas `/api/**`, com os
métodos `GET`, `POST`, `PUT`, `PATCH` e `DELETE`, sem credenciais (cookies).

## Endpoints

### Valores monetários

Todos os valores monetários da API são inteiros em centavos: `2590` representa
R$ 25,90. Os campos `preco` (produto, busca e validação para Checkout) e
`taxaEntrega` (restaurante) mantêm os nomes atuais, mas agora recebem e retornam
inteiros não negativos. Requisições com preço decimal ou negativo são recusadas.
`taxaEntrega` representa somente uma taxa fixa informada pelo restaurante;
o cálculo de frete pertence ao serviço de Despacho. A permanência dessa taxa
no contrato do Catálogo ainda depende do alinhamento com a Equipe 4 e da issue #20.

`pedidoMinimo` (restaurante, #79) também é em centavos: é o valor mínimo dos itens
do pedido, sem a taxa de entrega, e fica `null` quando o restaurante não exige
mínimo. No acordo com a Identidade, o Catálogo é a fonte oficial desse valor; o
Perfis não o guarda mais. A migração Flyway `V3__pedido_minimo.sql` cria a coluna
em bancos existentes, e os restaurantes antigos ficam sem mínimo.

**Bancos que já existiam antes dessa mudança:**

- **Cardápio:** nada a fazer. A migração Flyway
  `V2__preco_produto_em_centavos.sql` converte `produto.preco` de reais para
  centavos automaticamente ao subir o serviço.
- **Restaurantes:** o serviço ainda não usa Flyway, então converta
  `taxa_entrega` uma vez, **antes** de subir a nova versão (com as credenciais
  padrão do Compose; se mudou no `.env`, ajuste o usuário):

  ```bash
  docker compose stop restaurantes
  docker compose exec -T db-restaurantes psql -v ON_ERROR_STOP=1 -U catalogo -d restaurantes < docs/migrations/issue-23-restaurantes-centavos.sql
  docker compose up -d --build
  ```

Em bancos novos não é preciso fazer nada. Se você já subiu a versão em centavos
sobre um banco antigo sem converter, os valores ficaram misturados (reais e
centavos) e não há como separá-los: recrie os bancos locais com
`docker compose down -v`.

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
| Cardápio | `POST /api/produtos/validacao` | Valida existência, disponibilidade, preço e restaurante dos itens para Checkout |
| Busca | `GET /api/busca/restaurantes?nome=&categoria=&status=&abertoAgora=&entregaGratis=&page=&size=&sort=` | Busca de restaurantes |
| Busca | `GET /api/busca/itens?nome=&categoria=&precoMin=&precoMax=&disponivel=&restauranteId=&categoriaRestaurante=&abertoAgora=&entregaGratis=&page=&size=&sort=` | Busca de pratos ("Buscar Prato") |

As respostas de restaurantes incluem endereço, telefone, taxa em centavos, tempo estimado, `ownerUserId` e `abertoAgora`. Este último só é `true` quando o status é `ABERTO` e o horário local de `America/Recife` está dentro do intervalo cadastrado. Os intervalos não podem cruzar a meia-noite.

No cadastro (`POST`) e na atualização (`PUT`) de restaurante, só `complemento`, `urlImagem` e `pedidoMinimo` são opcionais (no `PUT`, `pedidoMinimo` nulo ou ausente remove o mínimo). `estado` é a sigla de 2 letras (gravada em maiúsculas), `cep` segue `00000-000` ou `00000000`, `restauranteTelefone` tem 10 ou 11 dígitos sem máscara (`81999990000`), `taxaEntrega` e `pedidoMinimo` são `>= 0` e os tempos estimados são `> 0`. O cadastro não recebe `statusRestaurante`: todo restaurante nasce `ABERTO`, e outro status é definido pelo `PATCH .../status`. Em `PUT .../horarios`, cada item exige `diaSemana`, `horaAbertura` e `horaFechamento`. Campos inválidos retornam 400 com a lista `campo: mensagem` em `mensagem`.

Cadastro, atualização, status, horários e exclusão lógica exigem o token de uma conta `LOJA`
(veja [Autenticação](#autenticação-identidade)). O dono é a conta do token: nenhuma dessas rotas
recebe `ownerUserId`, nem no JSON nem na URL, e só a conta dona altera o restaurante.

Nas escritas, o token é conferido antes de tudo: sem ele, a resposta é `401` mesmo para um
restaurante inexistente, para não revelar a quem não está logado quais ids existem. Com o token,
nas rotas por id (`/api/restaurantes/{id}`, `/{id}/status` e `/{id}/horarios`), um restaurante
inexistente responde `404 {"erro": true, "mensagem": "Restaurante {id} não encontrado."}` antes
das outras verificações: corpo inválido ou conta que não é a dona não viram `400` nem `403`.
Um id não numérico (ex.: `/api/restaurantes/abc`) responde `400`.

A busca ignora maiúsculas/minúsculas e acentos (`acai` encontra `Açaí`).
O parâmetro `nome` procura no nome **e na descrição** (do prato ou do
restaurante). Todos os filtros são opcionais e combináveis; `precoMin`/`precoMax`
são em centavos e inclusivos. `entregaGratis=true` traz só restaurantes com
`taxaEntrega` igual a `0` (`false`, só os com taxa). Em `/api/busca/itens`,
`categoriaRestaurante`, `abertoAgora` e `entregaGratis` filtram pelo restaurante
do item, e `categoria` continua sendo a categoria do produto. Cada item volta com o restaurante (`restauranteId`,
`restauranteNome`, `restauranteStatus`, `restauranteAbertoAgora`), o preço e a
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
os outros serviços.

`GET /api/produtos/{id}` agora consulta um **produto**. A antiga listagem
`GET /api/produtos/{restauranteId}` foi removida, pois teria o mesmo caminho;
use `GET /api/restaurantes/{restauranteId}/cardapio`. Busca continua usando
`GET /api/produtos`, e a seed usa a nova rota do cardápio.

O produto retornado inclui `restauranteId`, `urlImagem` e `adicionais`.
Cada adicional tem `id`, `nome`, `preco` em centavos e `disponivel`;
seu restaurante é determinado pelo produto, sem campo duplicado. Nomes iguais
são permitidos no mesmo produto. Ao excluir o produto, os adicionais são
excluídos. Cardápios logicamente excluídos não podem receber escritas e seus
produtos e adicionais não aparecem nas consultas (404 por ID). As categorias
são os valores fixos de `CategoriaProduto`; acrescentar uma categoria exige
alterar o enum e publicar uma nova versão.

Restaurante desativado (`INDISPONIVEL`, exclusão lógica do serviço de
Restaurantes) não recebe novos produtos: o cadastro responde `409`. Ele também
sai de `GET /api/restaurantes` e, por consequência, da Busca, junto com seus
itens. O cardápio é preservado, então o restaurante pode ser reativado com
`PATCH /api/restaurantes/{id}/status`.

**PENDENTE (#31): as escritas do Cardápio estão sem controle de propriedade.**
Não há autenticação neste repositório, então qualquer chamador pode criar,
alterar ou excluir produtos e adicionais. Isso afeta:

- `POST /api/restaurantes/{id}/cardapio` e o antigo `POST /api/produtos/{restauranteId}`;
- `PUT/PATCH/DELETE /api/produtos/{id}` e `PATCH /api/produtos/{id}/disponibilidade`;
- `POST /api/produtos/{produtoId}/adicionais`;
- `PUT/PATCH/DELETE /api/produtos/{produtoId}/adicionais/{adicionalId}`;
- `PATCH /api/produtos/{produtoId}/adicionais/{adicionalId}/disponibilidade`.
Todas essas operações chamam `AutorizacaoRestauranteService.validarPermissao`,
atualmente vazio. A #31 deverá implementar ali a checagem do usuário
autenticado contra o dono mantido em Restaurantes.

Exemplos para validar o fluxo local:

```bash
curl http://localhost:8005/api/categorias
curl http://localhost:8005/api/restaurantes/1/cardapio
curl -X POST http://localhost:8005/api/restaurantes/1/cardapio \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Pizza exemplo","descricao":"Massa fina","preco":2590,"disponivel":true,"categoria":"PIZZA"}'
curl http://localhost:8005/api/produtos/7
curl -X PUT http://localhost:8005/api/produtos/7 \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Pizza exemplo","descricao":"Massa fina","preco":2790,"disponivel":true,"categoria":"PIZZA"}'
curl -X PATCH http://localhost:8005/api/produtos/7/disponibilidade \
  -H 'Content-Type: application/json' -d '{"disponivel":false}'
curl -X POST http://localhost:8005/api/produtos/7/adicionais \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Queijo extra","preco":350,"disponivel":true}'
curl http://localhost:8005/api/produtos/7/adicionais
curl -X PATCH http://localhost:8005/api/produtos/7/adicionais/3/disponibilidade \
  -H 'Content-Type: application/json' -d '{"disponivel":false}'
curl -X DELETE http://localhost:8005/api/produtos/7/adicionais/3
```

Substitua os IDs `7` e `3` pelos IDs retornados no seu banco.

---

# Requisitos Funcionais

| **ID** | **Requisito**                              | **Descrição**                                                                                                                                                            |
| ------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RF01   | Cadastro de restaurantes                   | O sistema deve permitir cadastrar restaurantes com suas informações básicas, como nome, endereço, telefone e descrição, associando o restaurante ao usuário responsável. |
| RF02   | Consulta de restaurantes                   | O sistema deve permitir consultar as informações de um restaurante.                                                                                                      |
| RF03   | Atualização de restaurantes                | O sistema deve permitir ao proprietário alterar as informações cadastradas de seu restaurante.                                                                           |
| RF04   | Gerenciamento do status do restaurante     | O sistema deve permitir alterar e consultar o status de funcionamento de um restaurante.                                                                                 |
| RF05   | Gerenciamento de horários                  | O sistema deve permitir cadastrar, consultar e atualizar os horários de funcionamento de um restaurante.                                                                 |
| RF06   | Cadastro de itens do cardápio              | O sistema deve permitir cadastrar itens vinculados a um restaurante, contendo informações como nome, descrição, preço e disponibilidade.                                 |
| RF07   | Consulta de itens do cardápio              | O sistema deve permitir consultar e listar os itens disponíveis no cardápio de um restaurante.                                                                           |
| RF08   | Atualização de itens do cardápio           | O sistema deve permitir ao proprietário alterar as informações de um item do cardápio de seu restaurante.                                                                |
| RF09   | Gerenciamento da disponibilidade dos itens | O sistema deve permitir alterar e consultar a disponibilidade de um item do cardápio.                                                                                    |
| RF10   | Gerenciamento de categorias                | O sistema deve permitir cadastrar, consultar e associar categorias aos itens do cardápio.                                                                                |
| RF11   | Busca de restaurantes                      | O sistema deve permitir realizar buscas por restaurantes utilizando critérios de pesquisa.                                                                               |
| RF12   | Busca de itens                             | O sistema deve permitir realizar buscas por itens do cardápio.                                                                                                           |
| RF13   | Filtragem do catálogo                      | O sistema deve permitir filtrar restaurantes e itens utilizando critérios como categoria, status, disponibilidade e faixa de preço.                                      |
| RF14   | Consulta de cardápio por restaurante       | O sistema deve permitir consultar o cardápio completo associado a determinado restaurante.                                                                               |
| RF15   | Disponibilização dos dados do catálogo     | O sistema deve disponibilizar os dados de restaurantes, cardápios e itens por meio de APIs para os demais serviços da plataforma.                                        |
| RF16   | Validação de propriedade                   | O sistema deve verificar se o usuário autenticado é proprietário do restaurante antes de permitir operações de gerenciamento sobre o restaurante ou seu cardápio.        |
| RF17   | Validação de itens para Checkout           | O sistema deve permitir que o Checkout consulte informações atualizadas de itens, incluindo preço e disponibilidade.                                                     |
| RF18   | Validação de restaurante para Checkout     | O sistema deve permitir que o Checkout consulte o status e os horários de funcionamento de um restaurante.                                                               |

---

# Requisitos Não Funcionais

| **ID** | **Requisito**         | **Descrição**                                                                                                                     |
| ------ | --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| RNF01  | Desempenho            | O sistema deve responder às requisições da API em tempo adequado, considerando as operações normalmente realizadas no catálogo.   |
| RNF02  | Disponibilidade       | O serviço deve permanecer disponível durante o funcionamento da plataforma, salvo situações de manutenção ou falhas externas.     |
| RNF03  | Segurança             | O acesso às operações de gerenciamento deve ser protegido por mecanismos de autenticação e autorização.                           |
| RNF04  | Usabilidade           | As APIs devem possuir respostas claras e padronizadas, facilitando seu entendimento e utilização.                                 |
| RNF05  | Manutenibilidade      | O código deve ser organizado de forma que alterações e correções possam ser realizadas sem comprometer as demais funcionalidades. |
| RNF06  | Integridade dos dados | O sistema deve garantir que os dados armazenados sejam válidos e consistentes.                                                    |

---

# Requisitos de Integração

| **ID** | **Requisito**                   | **Descrição**                                                                                                                                                  |
| ------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RI01   | Padronização dos endpoints      | Os endpoints devem seguir um padrão de nomenclatura e estrutura definido pela equipe.                                                                          |
| RI02   | Padronização dos erros          | As APIs devem retornar erros utilizando o formato e os códigos HTTP definidos pela plataforma.                                                                 |
| RI03   | Comunicação via API             | O sistema deve disponibilizar APIs HTTP/REST para comunicação com os demais microsserviços.                                                                    |
| RI04   | Documentação da API             | Os endpoints devem ser documentados utilizando Swagger/OpenAPI.                                                                                                |
| RI05   | Tratamento de indisponibilidade | O serviço deve tratar falhas de comunicação com outros serviços e retornar respostas adequadas.                                                                |
| RI06   | Integração com Identidade       | O serviço deve utilizar as informações de identidade disponibilizadas pelo mecanismo de autenticação para identificar o usuário responsável pelas requisições. |
| RI07   | Integração com Checkout         | O serviço deve fornecer ao Checkout informações atualizadas sobre restaurantes, itens, preços e disponibilidade.                                               |

---

# Fronteiras do Microsserviço

O Catálogo é responsável exclusivamente pelas informações pertencentes ao domínio de restaurantes e cardápios.

Informações relacionadas à autenticação e às permissões gerais dos usuários pertencem ao serviço de **Identidade**, enquanto carrinho, subtotal, promoções e pedidos pertencem ao serviço de **Checkout**.

O Catálogo mantém apenas a referência necessária para relacionar um restaurante ao seu proprietário, utilizando o identificador do usuário fornecido pelo mecanismo de autenticação.

## Entradas e Saídas

| **Entra no Catálogo**                   | **Vem de**            | **Uso no Catálogo**                                                          | **Sai do Catálogo**                       | **Vai para**     |
| --------------------------------------- | --------------------- | ---------------------------------------------------------------------------- | ----------------------------------------- | ---------------- |
| JWT (`sub`, `role`)                     | Identidade            | Identificar o usuário e verificar suas permissões gerais                     | Autorização da operação ou erro de acesso | Cliente/Frontend |
| Dados para criação de restaurante       | Cliente/Frontend      | Receber `ownerUserId` no DTO nesta etapa; a #31 irá obtê-lo do JWT validado  | Restaurante criado                        | Cliente/Frontend |
| Dados para atualização, horário e status | Proprietário/Frontend | Comparar `ownerUserId` informado com o cadastrado; validar JWT na #31        | Restaurante/horário/status atualizado    | Cliente/Frontend |
| Dados de itens do cardápio              | Proprietário/Frontend | Criar ou atualizar itens pertencentes ao restaurante                         | Item criado/atualizado                    | Cliente/Frontend |
| Solicitação de listagem de restaurantes | Cliente/Frontend      | Buscar restaurantes disponíveis                                              | Lista de restaurantes                     | Cliente/Frontend |
| Termos e filtros de busca               | Cliente/Frontend      | Filtrar por nome, categoria, status, disponibilidade ou preço                | Resultados filtrados                      | Cliente/Frontend |
| Solicitação de cardápio                 | Cliente/Frontend      | Consultar o cardápio de determinado restaurante                              | Itens, preços e disponibilidade           | Cliente/Frontend |
| IDs dos itens selecionados              | Checkout              | Consultar e validar informações atuais dos itens                             | Itens, preços e disponibilidade           | Checkout         |
| ID do restaurante                       | Checkout              | Consultar status, horário de funcionamento e pedido mínimo                   | Status, funcionamento e pedido mínimo     | Checkout         |

---

# Propriedade dos Restaurantes

O serviço de Identidade é responsável por identificar o usuário, enquanto o Catálogo é responsável por determinar quais restaurantes pertencem a esse usuário.

O Catálogo armazena somente o identificador do proprietário em `ownerUserId`, sem copiar nome,
e-mail ou CPF da Identidade. Esse identificador é o `sub` do access token: o UUID da conta
(`conta_id`), o mesmo usado em Perfis e no Auth.

Claims do access token usadas pelo Catálogo:

```json
{
  "sub": "6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01",
  "role": "LOJA"
}
```

Restaurante armazenado (resumo):

```json
{
  "restauranteId": 10,
  "restauranteNome": "Pizzaria do João",
  "ownerUserId": "6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01",
  "statusRestaurante": "ABERTO"
}
```

No cadastro, o `ownerUserId` é preenchido com o `sub` do token. Nas alterações, o Catálogo compara
a conta validada com a dona do restaurante:

```text
token.sub == restaurante.ownerUserId   →   permitido
caso contrário                         →   403
```

O Cardápio não guarda o dono: antes de cada escrita, ele consulta `GET /api/restaurantes/{id}` no
serviço de Restaurantes e faz a mesma comparação.

Bancos criados antes desta mudança guardavam `ownerUserId` como número. A migração Flyway
`V2__owner_user_id_uuid.sql` converte a coluna para texto; para que a dona real consiga
gerenciar esses restaurantes, atualize `owner_user_id` com o UUID da conta `LOJA`.

Dessa forma, o serviço de Identidade não precisa conhecer os restaurantes existentes e o Catálogo não precisa armazenar os dados completos dos usuários.

---

# Integração com Checkout

O Catálogo funciona como a **fonte de verdade** para informações relacionadas aos restaurantes e seus cardápios.

Antes de fechar um pedido, o Checkout consulta dois endpoints. O contrato abaixo é a
proposta da #30 e **ainda depende da aprovação da Equipe 3**. Os dois endpoints estão
no Swagger, com exemplos.

### Validação de itens: `POST /api/produtos/validacao` (Cardápio)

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

### Funcionamento do restaurante: `GET /api/restaurantes/{id}/funcionamento` (Restaurantes)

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

### Logs da integração

Além do log de requisições (veja "Logs de integração", em Resiliência), cada consulta do Checkout
gera uma linha própria, que serve de prova da integração:

```text
[Cardápio] <= POST /api/produtos/validacao -> 200 em 37 ms (origem: <User-Agent do Checkout>, <IP do Checkout>)
[Cardápio] Checkout consultou itens [101, 102] do restaurante 10
[Restaurantes] Checkout consultou o funcionamento do restaurante 10: status=ABERTO, abertoAgora=true, pedidoMinimo=2000
```

O Catálogo é responsável por fornecer informações atualizadas sobre esses itens, como:

* existência do item;
* preço atual;
* disponibilidade;
* restaurante ao qual pertence;
* status, horário de funcionamento e pedido mínimo do restaurante, consultados pelo endpoint próprio de Restaurantes.

O cálculo do subtotal, aplicação de promoções e criação do pedido permanecem sob responsabilidade do **Microsserviço de Checkout**.

## Fluxo Simplificado

A sequência completa da validação de itens e da consulta de funcionamento está em
[Sequência: Checkout](docs/diagramas/06-sequencia-checkout.md).

---

# Fora do Escopo

Não são responsabilidades do Microsserviço de Catálogo:

* autenticação de usuários;
* armazenamento de credenciais;
* gerenciamento global de usuários e permissões;
* gerenciamento do carrinho;
* cálculo do subtotal do pedido;
* aplicação de cupons e promoções;
* criação e gerenciamento de pedidos;
* processamento de pagamentos;
* cálculo de frete;
* gerenciamento de entregadores;
* rastreamento de entregas;
* notificações;
* avaliações.

Essas funcionalidades pertencem aos demais microsserviços da plataforma.
