# ADR 0002: Um banco por serviço, sem JOIN entre bancos

- **Status:** Aceita
- **Data:** 2026-11-16

## Contexto

Com a separação em três serviços ([ADR 0001](0001-tres-microsservicos.md)), era preciso decidir onde ficam os dados. O documento da turma exige *database per service*: nenhum serviço lê o banco de outro. No monólito, `Cardapio` e `Restaurante` estavam no mesmo banco, ligados por chave estrangeira.

## Decisão

Cada serviço com dados tem o seu PostgreSQL, e nenhum outro serviço tem as credenciais dele:

| Serviço | Banco local (Compose) | Banco publicado |
|---|---|---|
| Restaurantes | `db-restaurantes`, porta 5433 | Neon, projeto próprio |
| Cardápio | `db-cardapio`, porta 5434 | Neon, outro projeto |
| Busca | nenhum ([ADR 0003](0003-busca-sem-banco.md)) | nenhum |

A ligação entre produto e restaurante é só o valor `restauranteId`, sem chave estrangeira. Quando o Cardápio precisa de algo do restaurante (se existe, se está ativo, quem é o dono), ele pergunta ao serviço de Restaurantes por `GET /api/restaurantes/{id}`.


## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Cada serviço evolui o próprio schema (Flyway, [ADR 0010](0010-flyway-com-ddl-auto.md)) sem coordenar com o outro | Sem integridade referencial entre serviços: um produto pode apontar para um restaurante que não existe mais |
| Uma falha ou lentidão em um banco afeta só o serviço dono dele | Dois bancos para criar, migrar e fazer backup |
| Isolamento verificável: nenhum `application.properties` aponta para o banco de outro serviço | O Cardápio faz uma chamada HTTP a Restaurantes em cada escrita, para validar o restaurante e o dono |

**Mitigação:** o restaurante tem exclusão lógica, e a Busca descarta itens de restaurantes ausentes.

## Referências

- `compose.yaml`, `*/src/main/resources/application.properties`
- `cardapio-service/.../clients/RestauranteClient.java`
- `docs/deploy-render.md`, seção "Recriar os bancos no Neon"
