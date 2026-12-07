# Sequência: login e cadastro de restaurante

A loja entra pela Identidade (OAuth 2.0 Authorization Code + PKCE) e cadastra um restaurante. A
API valida o token em duas etapas, JWKS e RBAC, e falha fechada quando não consegue conferir
([ADR 0006](../adr/0006-autenticacao-delegada-identidade.md),
[ADR 0011](../adr/0011-front-spa-sessao-em-memoria.md)).

## 1. Login

```mermaid
sequenceDiagram
    autonumber
    actor L as Loja
    participant F as Front do Catálogo
    participant A as Identidade: Autenticação

    L->>F: Clica em "Entrar"
    F->>A: GET /.well-known/oauth-authorization-server
    A-->>F: authorization_endpoint e token_endpoint
    Note over F: Gera state e code_verifier e guarda os dois<br/>no sessionStorage só durante o redirecionamento
    F->>A: Redireciona para o authorization_endpoint<br/>(client_id=delivery-app, code_challenge S256, state)
    L->>A: Informa e-mail e senha na tela da Identidade
    A-->>F: Redireciona para /oauth/callback?code=...&state=...
    Note over F: Confere o state
    F->>A: POST token_endpoint<br/>(grant_type=authorization_code, code, code_verifier)
    A-->>F: access_token (JWT RS256, sub e role) e refresh_token
    Note over F: Tokens só em memória. Sem papel LOJA,<br/>o painel não abre
    F-->>L: Abre o painel da loja
```

## 2. Cadastro de restaurante

```mermaid
sequenceDiagram
    autonumber
    actor L as Loja
    participant F as Front do Catálogo
    participant R as Restaurantes
    participant A as Identidade: Autenticação (JWKS)
    participant B as Identidade: RBAC
    participant DB as db-restaurantes

    L->>F: Preenche "Novo restaurante" e salva
    F->>R: POST /api/restaurantes<br/>Authorization: Bearer <access_token>

    Note over R: AutenticacaoInterceptor (catalogo-common)
    alt Sem token
        R-->>F: 401 {"erro": true, "mensagem": ...}
    end

    opt Chaves fora do cache (primeira escrita ou kid novo)
        R->>A: GET /.well-known/jwks.json (timeout 3 s)
        A-->>R: Chaves públicas
    end
    Note over R: Valida assinatura, typ, iss, aud, exp, sub e role
    alt Token inválido ou vencido
        R-->>F: 401
    end

    R->>B: POST /v1/tokens/validar (timeout 3 s)
    alt Token ativo
        B-->>R: {"ativo": true, "role": "LOJA"}
    else Token revogado (logout)
        B-->>R: {"ativo": false}
        R-->>F: 401 "Sua sessão expirou ou foi encerrada"
    else Timeout ou 5xx (por exemplo, RBAC dormindo)
        R-->>F: 503 (falha fechada: nada é gravado)
    end

    Note over R: Papel diferente de LOJA: 403
    R->>DB: INSERT restaurante (owner_user_id = sub do token)
    DB-->>R: ok
    R-->>F: 201 Created
    F-->>L: Restaurante cadastrado
```

- O dono do restaurante vem sempre do `sub` do token validado, nunca do corpo da requisição
  ([ADR 0007](../adr/0007-divisao-dados-perfis.md)).
- As escritas do Cardápio seguem a mesma validação. Depois dela, o Cardápio consulta
  `GET /api/restaurantes/{id}` em Restaurantes e compara o `ownerUserId` com o `sub`; se forem
  diferentes, responde 403.
