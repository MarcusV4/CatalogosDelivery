# Autenticação e propriedade dos restaurantes

O login é da Identidade (Equipe 1), pelo fluxo OAuth **Authorization Code + PKCE**: o front
redireciona o usuário para a página de login da Identidade e recebe um *access token* (JWT).
O Catálogo não guarda senha nem dados pessoais; ele só valida esse token nas escritas.
A decisão está no [ADR 0006](adr/0006-autenticacao-delegada-identidade.md) e o fluxo completo, no
[diagrama de sequência do login e cadastro](diagramas/04-sequencia-login-cadastro.md).

## Divisão de dados com o Perfis

**Acordo com a Equipe 1** (27/11/2026, [ADR 0007](adr/0007-divisao-dados-perfis.md)). O Perfis
também tem uma `Loja` com dados parecidos com os do nosso restaurante; para não haver duas fontes
de verdade, ficou combinado:

| Dado | Fonte oficial |
|---|---|
| Conta e empresa: razão social, CNPJ, e-mail, status da conta | Perfis (Identidade) |
| Dados comerciais do restaurante: nome de exibição, descrição, imagem, categoria, endereço e telefone do restaurante, taxa, pedido mínimo, tempos, horários, status de funcionamento e cardápio | Catálogo |

A ligação entre os dois é só o `ownerUserId` (o `sub` do token). O Catálogo não lê a `Loja` do
Perfis, e o cliente encontra os restaurantes pela Busca do Catálogo. Uma conta pode ter mais de um
restaurante. O front consulta o Perfis só para pré-preencher o formulário de cadastro do
restaurante (`VITE_API_PERFIS_URL`).

**Fluxo da loja:**

1. A loja cria a conta na tela de cadastro da Equipe 1 (`POST /lojas` no Perfis). A conta fica
   **ativa assim que o CNPJ é validado** (dígitos verificadores); não há aprovação manual.
2. Faz login pelo nosso front, na página hospedada pela Identidade.
3. Cadastra e gerencia restaurantes, horários, status e cardápio pelo nosso painel, com o token.

## Quem precisa de token

Só as escritas (`POST`, `PUT`, `PATCH`, `DELETE`) de Restaurantes e Cardápio, no cabeçalho
`Authorization: Bearer <access token>`. Todas as leituras (`GET`) e a validação de itens do
Checkout (`POST /api/produtos/validacao`) continuam públicas.

Nas escritas, o token é conferido antes de tudo: sem ele, a resposta é `401` mesmo para um
restaurante inexistente, para não revelar a quem não está logado quais ids existem.

## Como o token é validado

A validação fica em `catalogo-common/.../seguranca` e segue o contrato da Identidade:

1. **Localmente, pelo JWKS:** assinatura RS256 com a chave pública publicada em
   `/.well-known/jwks.json`, cabeçalho `typ: at+jwt`, `iss` igual ao emissor, `aud` com uma das
   audiências aceitas, `exp` no futuro, `sub` com o UUID da conta e `role` presente. As chaves
   ficam em cache, então não há chamada à Identidade por requisição nesta etapa.
2. **Online, no RBAC:** `POST /v1/tokens/validar` com o mesmo token. Detecta o que a etapa local
   não vê: token revogado (logout) e papel alterado depois da emissão. O papel usado é o que o
   RBAC devolve.

Se a Identidade não puder ser consultada, a escrita responde `503` (falha fechada).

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

## Propriedade dos restaurantes

A Identidade identifica o usuário; o Catálogo determina quais restaurantes pertencem a ele.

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

**Quem pode escrever:** contas com papel `LOJA`. Ao cadastrar um restaurante, a conta do token
vira a dona (`ownerUserId` = `sub` do token). Nas alterações, o Catálogo compara a conta validada
com a dona do restaurante:

```text
token.sub == restaurante.ownerUserId   →   permitido
caso contrário                         →   403
```

O `ownerUserId` nunca vem do corpo da requisição nem da URL. O Cardápio não guarda o dono: antes de
cada escrita em produtos e adicionais, ele consulta `GET /api/restaurantes/{id}` no serviço de
Restaurantes e faz a mesma comparação (`AutorizacaoRestauranteService`).

Bancos criados antes desta mudança guardavam `ownerUserId` como número. A migração Flyway
`V2__owner_user_id_uuid.sql` converte a coluna para texto; para que a dona real consiga
gerenciar esses restaurantes, atualize `owner_user_id` com o UUID da conta `LOJA`.

## Configuração

Variáveis de Restaurantes e Cardápio; veja `.env.example`:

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

## Staging da Identidade

A Equipe 1 publicou a Identidade no Render. O Catálogo publicado usa esse mesmo ambiente (veja
[Ambiente publicado](../README.md#ambiente-publicado)). Para rodar o Catálogo local integrado a ele:

```bash
cp .env.staging.example .env
docker compose up -d --build
```

| Item | Staging |
|---|---|
| Emissor (`iss`) | `https://identidade-auth-staging.onrender.com` |
| JWKS | `https://identidade-auth-staging.onrender.com/.well-known/jwks.json` |
| RBAC | `https://identidade-rbac-staging.onrender.com` |
| `aud` | `delivery-api` |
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
