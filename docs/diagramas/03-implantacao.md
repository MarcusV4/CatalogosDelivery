# Implantação

Onde cada parte roda no ambiente publicado e como o código chega lá
([ADR 0012](../adr/0012-hospedagem-render-gratuito.md), `render.yaml` e
[deploy no Render](../deploy-render.md)).

```mermaid
flowchart TB
    navegador["<b>Navegador</b><br/>Cliente ou Loja"]

    subgraph github["GitHub"]
        repo["Repositório<br/>(branch main)"]
        actions["<b>GitHub Actions</b><br/>CI: Maven verify + Frontend<br/>Deploy: só se o CI passar"]
    end

    subgraph render["Render: plano gratuito, região Oregon"]
        front["<b>catalogo-delivery</b><br/>[Static site]<br/>dist/ do front"]
        subgraph apis["Web services Docker"]
            busca["<b>catalogo-busca</b>"]
            cardapio["<b>catalogo-cardapio</b>"]
            restaurantes["<b>catalogo-restaurantes</b>"]
            checkout["<b>catalogo-checkout-mock</b><br/>Checkout simulado, em memória"]
        end
    end

    subgraph neon["Neon: plano gratuito"]
        dbc[("<b>Banco de Cardápio</b><br/>[PostgreSQL, projeto próprio]")]
        dbr[("<b>Banco de Restaurantes</b><br/>[PostgreSQL, projeto próprio]")]
    end

    subgraph eq1["Identidade (Equipe 1): staging"]
        frontid["<b>front-delivery-identidade</b><br/>[Cloudflare Pages]<br/>Cadastro de contas"]
        auth["<b>identidade-auth-staging</b><br/>[Render]<br/>Login OAuth e JWKS"]
        rbac["<b>identidade-rbac-staging</b><br/>[Render]<br/>POST /v1/tokens/validar"]
    end

    repo -- "push / merge" --> actions
    actions -- "deploy hooks com o SHA aprovado,<br/>depois confere /actuator/health" --> render

    navegador -- "HTTPS" --> front
    navegador -- "HTTPS + CORS" --> apis
    navegador -- "cadastro da conta LOJA" --> frontid
    navegador -- "tela de login e troca<br/>do código pelo token (PKCE)" --> auth

    busca -- "HTTPS" --> cardapio
    busca -- "HTTPS" --> restaurantes
    cardapio -- "HTTPS" --> restaurantes
    checkout -- "HTTPS" --> cardapio
    checkout -- "HTTPS" --> restaurantes

    cardapio -- "JDBC + TLS" --> dbc
    restaurantes -- "JDBC + TLS" --> dbr

    apis -. "JWKS (todas menos a Busca)" .-> auth
    apis -. "RBAC (todas menos a Busca)" .-> rbac

    classDef app fill:#1168bd,stroke:#0b4884,color:#fff
    classDef banco fill:#2f7a3f,stroke:#1f5129,color:#fff
    classDef externo fill:#999,stroke:#6b6b6b,color:#fff
    classDef ferramenta fill:#fff,stroke:#333,color:#333
    class front,restaurantes,cardapio,busca,checkout app
    class dbr,dbc banco
    class auth,rbac,frontid externo
    class repo,actions,navegador ferramenta
```

| Componente | URL publicada |
|---|---|
| Front | <https://catalogo-delivery.onrender.com> |
| Restaurantes | <https://catalogo-restaurantes.onrender.com> |
| Cardápio | <https://catalogo-cardapio.onrender.com> |
| Busca | <https://catalogo-busca.onrender.com> |
| Checkout simulado | <https://catalogo-checkout-mock.onrender.com> |

- **APIs:** as quatro usam o mesmo `Dockerfile` (build arg `SERVICE`) e têm healthcheck em
  `/actuator/health`. O auto-deploy do Render fica desligado: só o GitHub Actions publica, e só
  commits da `main` que passaram no CI.
- **Bancos:** ficam no Neon, não no Render, um projeto por serviço. A conexão usa SSL
  (`sslmode=require`).
- **Identidade:** é da Equipe 1. O login acontece na tela dela; o nosso front só recebe o código
  e troca pelo token ([sequência](04-sequencia-login-cadastro.md)).
