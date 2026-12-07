# Contêineres (C4 nível 2)

Os componentes do Catálogo, as portas locais (Docker Compose) e como se comunicam. Toda a
comunicação é HTTP/JSON síncrona ([ADR 0004](../adr/0004-comunicacao-sincrona-http.md)), e
cada serviço com dados tem o seu banco ([ADR 0002](../adr/0002-banco-por-servico.md)).

```mermaid
flowchart TB
    usuario["<b>Cliente ou Loja</b><br/>[Pessoa]"]
    checkout["<b>Checkout</b><br/>[Equipe 3]"]

    subgraph catalogo["Catálogo (Equipe 2)"]
        front["<b>Front</b><br/>[React + Vite, servido pelo nginx]<br/>Busca, página do restaurante<br/>e painel da loja<br/>:3000"]

        subgraph apis["APIs: Spring Boot 4, Java 21 (cada uma inclui o catalogo-common)"]
            busca["<b>Busca</b><br/>Filtros e paginação,<br/>sem banco<br/>:8006"]
            cardapio["<b>Cardápio</b><br/>Cardápios, produtos<br/>e adicionais<br/>:8005"]
            restaurantes["<b>Restaurantes</b><br/>Dados, status<br/>e horários<br/>:8004"]
            common["<b>catalogo-common</b><br/>[Biblioteca Java, não é serviço]<br/>Erro padrão, ClienteHttp,<br/>validação de token, CORS"]
        end

        dbc[("<b>db-cardapio</b><br/>[PostgreSQL 17]<br/>:5434")]
        dbr[("<b>db-restaurantes</b><br/>[PostgreSQL 17]<br/>:5433")]
    end

    identidade["<b>Identidade</b><br/>[Equipe 1]<br/>OAuth, JWKS e RBAC"]

    usuario -- "HTTPS" --> front
    front -- "REST/JSON nas 3 APIs<br/>(escritas com Bearer token)" --> apis
    front -- "OAuth 2.0 Authorization<br/>Code + PKCE" --> identidade

    busca -- "GET /api/produtos" --> cardapio
    busca -- "GET /api/restaurantes" --> restaurantes
    cardapio -- "GET /api/restaurantes/{id}<br/>(dono e status)" --> restaurantes

    cardapio -- "JDBC" --> dbc
    restaurantes -- "JDBC" --> dbr

    checkout -- "POST /api/produtos/validacao" --> cardapio
    checkout -- "GET /api/restaurantes/{id}/funcionamento" --> restaurantes

    apis -. "Restaurantes e Cardápio validam o token:<br/>JWKS + POST /v1/tokens/validar" .-> identidade

    classDef pessoa fill:#08427b,stroke:#052e56,color:#fff
    classDef app fill:#1168bd,stroke:#0b4884,color:#fff
    classDef banco fill:#2f7a3f,stroke:#1f5129,color:#fff
    classDef lib fill:#fff,stroke:#1168bd,color:#1168bd,stroke-dasharray:4 3
    classDef externo fill:#999,stroke:#6b6b6b,color:#fff
    class usuario pessoa
    class front,restaurantes,cardapio,busca app
    class dbr,dbc banco
    class common lib
    class identidade,checkout externo
```

- **Portas:** são as locais do `compose.yaml` (banco na porta do host). No Render, cada serviço
  tem a sua URL HTTPS ([implantação](03-implantacao.md)).
- **Escritas** (`POST`, `PUT`, `PATCH` e `DELETE`) exigem o token da Identidade. Leituras e a
  validação de itens do Checkout são públicas
  ([sequência do login e cadastro](04-sequencia-login-cadastro.md)).
- **Busca** não tem banco: junta as listas de Restaurantes e Cardápio em memória a cada consulta
  ([ADR 0003](../adr/0003-busca-sem-banco.md), [sequência](05-sequencia-busca.md)).
- **Cardápio** não guarda o dono do restaurante: consulta Restaurantes antes de cada escrita.
- **`catalogo-common`** não é um serviço: é um JAR incluído em cada API
  ([ADR 0005](../adr/0005-biblioteca-catalogo-common.md)). Toda chamada entre serviços passa
  pelo `ClienteHttp`, com timeout de 3 s.
