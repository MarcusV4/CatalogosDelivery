# ADR 0010: Flyway para as migrações, junto com o `ddl-auto`

- **Status:** Aceita
- **Data:** 2026-11-16 (Cardápio); Restaurantes passou a usar em 2026-11-17

## Contexto

O schema era criado só pelo Hibernate (`spring.jpa.hibernate.ddl-auto=update`), que cria tabelas
e colunas novas, mas não altera nem converte o que já existe. Algumas mudanças precisavam mexer em
dados de bancos que já estavam em uso (inclusive o publicado):

- categoria salva como número ordinal precisava virar texto, e o `CHECK` antigo que o
  Hibernate criou recusaria os novos valores;
- preço em reais (`numeric`) precisava virar centavos (`bigint`);
- `ownerUserId` numérico precisava virar UUID em texto.

O projeto já tinha entidades mapeadas e bancos com dados, sem um script de criação inicial.

## Decisão

Restaurantes e Cardápio usam Flyway, com o `ddl-auto=update` mantido:

- o Flyway roda antes do Hibernate e aplica `src/main/resources/db/migration/V*.sql`;
- `baseline-on-migrate=true` com `baseline-version=0`, para bancos que já existiam sem o Flyway
  também receberem todas as migrações;
- cada migração é idempotente e tolera banco novo: confere se a tabela e a coluna existem e qual é
  o tipo antes de alterar (`to_regclass`, `information_schema`). Em banco novo, ela não faz nada, e
  o Hibernate cria as tabelas já no formato final;
- o Hibernate continua criando tabelas e colunas novas; o Flyway cuida do que o Hibernate não faz:
  conversões de tipo, dados e restrições.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Bancos existentes são convertidos automaticamente ao subir a versão nova, sem passo manual | Dois mecanismos mexem no schema: parte do que existe no banco não está em nenhum SQL, e quem lê as migrações não vê o schema completo |
| Os serviços sobem em banco novo sem script de criação | As migrações precisam de checagens condicionais (PL/pgSQL), mais longas que um `ALTER` simples, e são testadas contra o PostgreSQL (`*MigrationTest`) |
| O histórico (`flyway_schema_history`) mostra o que foi aplicado em cada ambiente | O `ddl-auto=update` não remove colunas nem recria restrições; isso continua precisando de migração |
| Uma migração que falha impede a subida, e o Render mantém a versão anterior no ar | O rollback do Render não desfaz migrações: a versão anterior precisa funcionar com o schema novo |

## Referências

- `*/src/main/resources/db/migration/`
- `cardapio-service/src/test/.../migrations/`
- `docs/deploy-render.md`, seções "Validar os cenários de falha" e "Voltar à versão anterior"
