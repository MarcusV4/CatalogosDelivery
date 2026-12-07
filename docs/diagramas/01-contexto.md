# Contexto (C4 nível 1)

Quem usa o Catálogo e com quais sistemas da turma ele conversa.

```mermaid
flowchart TB
    cliente["<b>Cliente</b><br/>[Pessoa]<br/>Procura restaurantes e pratos"]
    loja["<b>Loja</b><br/>[Pessoa, conta LOJA]<br/>Cadastra o restaurante,<br/>os horários e o cardápio"]

    catalogo["<b>Catálogo</b><br/>[Equipe 2]<br/>Restaurantes, cardápios e busca"]

    identidade["<b>Identidade</b><br/>[Equipe 1]<br/>Autenticação (OAuth + JWT),<br/>Perfis e Autorização (RBAC)"]
    checkout["<b>Checkout</b><br/>[Equipe 3]<br/>Carrinho, pedidos e promoções"]

    cliente -- "Busca restaurantes e pratos,<br/>vê o cardápio [HTTPS]" --> catalogo
    loja -- "Mantém restaurante e cardápio [HTTPS]" --> catalogo
    loja -- "Cria a conta e entra [HTTPS]" --> identidade
    catalogo -- "Valida o token: JWKS e RBAC [HTTPS/JSON]" --> identidade
    checkout -- "Valida itens e consulta o<br/>funcionamento do restaurante [HTTPS/JSON]" --> catalogo

    classDef pessoa fill:#08427b,stroke:#052e56,color:#fff
    classDef nosso fill:#1168bd,stroke:#0b4884,color:#fff
    classDef externo fill:#999,stroke:#6b6b6b,color:#fff
    class cliente,loja pessoa
    class catalogo nosso
    class identidade,checkout externo
```

- **Identidade:** o Catálogo não guarda senha nem dado pessoal. Ele só valida o token que o front
  recebe dela ([ADR 0006](../adr/0006-autenticacao-delegada-identidade.md)). O único elo com o
  Perfis é o `ownerUserId` do restaurante, igual ao `sub` do token
  ([ADR 0007](../adr/0007-divisao-dados-perfis.md)).
- **Checkout:** usa dois contratos públicos, `POST /api/produtos/validacao` e
  `GET /api/restaurantes/{id}/funcionamento` ([sequência](06-sequencia-checkout.md)).
- Logística e Financeiro (Equipes 4 e 5) não chamam o Catálogo diretamente: dependem do pedido
  criado pelo Checkout.
