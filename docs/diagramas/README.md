# Diagramas do Catálogo

Diagramas como código, em [Mermaid](https://mermaid.js.org/), renderizados pelo próprio GitHub.
Eles refletem a arquitetura atual (três serviços, um banco por serviço, Identidade e Render) e
complementam os [ADRs](../adr/), que explicam o porquê de cada decisão.

| Diagrama | O que mostra |
|---|---|
| [Contexto (C4 nível 1)](01-contexto.md) | O Catálogo, quem o usa (cliente e loja) e as equipes com que ele conversa |
| [Contêineres (C4 nível 2)](02-conteineres.md) | Front, as 3 APIs, os 2 bancos e o `catalogo-common`, com protocolos e portas |
| [Implantação](03-implantacao.md) | Render, Neon, GitHub Actions e a Identidade publicada (Render e Cloudflare Pages) |
| [Sequência: login e cadastro](04-sequencia-login-cadastro.md) | OAuth com PKCE e o cadastro de restaurante validado por JWKS e RBAC |
| [Sequência: Busca](05-sequencia-busca.md) | A Busca juntando Restaurantes e Cardápio, inclusive com um deles fora do ar |
| [Sequência: Checkout](06-sequencia-checkout.md) | Validação de itens e consulta do funcionamento do restaurante |
| [ER: banco `restaurantes`](07-er-restaurantes.md) | Tabelas `restaurante` e `horario_funcionamento` |
| [ER: banco `cardapio`](08-er-cardapio.md) | Tabelas `cardapio`, `produto` e `adicional` |

## Legenda dos diagramas C4

Os diagramas de contexto, contêineres e implantação usam `flowchart` no estilo C4. A sintaxe
`C4Context` do Mermaid ainda é experimental e fica pouco legível no GitHub.

| Cor | Significado |
|---|---|
| Azul escuro | Pessoa (cliente ou loja) |
| Azul | Parte do Catálogo |
| Verde | Banco de dados |
| Cinza | Sistema de outra equipe |
| Borda tracejada | Biblioteca (não é um serviço) |

Linhas tracejadas indicam chamadas de apoio (validação de token na Identidade) ou referências sem
chamada direta.

## Como manter

- Ao mudar rotas, chamadas entre serviços, entidades ou a hospedagem, atualize o diagrama no
  mesmo PR.
- Os diagramas ER seguem o esquema real: as entidades JPA (o Hibernate cria tabelas e colunas
  novas) e as migrações do Flyway. Para conferir, suba um banco novo com
  `docker compose up -d --build` e liste as colunas no `psql`.
- Para pré-visualizar fora do GitHub, use o [Mermaid Live Editor](https://mermaid.live) ou a
  extensão de Markdown do seu editor.
