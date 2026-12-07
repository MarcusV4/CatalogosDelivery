# Modelo de dados: banco `cardapio`

Banco do serviço Cardápio. As tabelas `cardapio` e `produto` são criadas pelo Hibernate
(`ddl-auto=update`); a tabela `adicional` é criada pela migração `V3__adicional.sql`. As
migrações ficam em `cardapio-service/src/main/resources/db/migration`
([ADR 0010](../adr/0010-flyway-com-ddl-auto.md)). O diagrama mostra o esquema real, lido de um
banco criado do zero pelo código atual.

```mermaid
erDiagram
    RESTAURANTE_EXTERNO ||..o| cardapio : "restaurante_id, sem FK"
    cardapio ||--o{ produto : "tem"
    produto ||--o{ adicional : "tem"

    RESTAURANTE_EXTERNO {
        bigint restaurante_id "no banco restaurantes, outro serviço"
    }

    cardapio {
        bigint id_cardapio PK
        bigint restaurante_id UK "NOT NULL, um cardápio por restaurante"
        timestamptz excluido_em "nulo = ativo (exclusão lógica)"
    }

    produto {
        bigint id PK
        bigint cardapio_id FK "cardapio"
        varchar nome
        varchar descricao
        varchar categoria "enum CategoriaProduto"
        bigint preco "centavos"
        boolean disponivel "NOT NULL"
        varchar url_imagem
    }

    adicional {
        bigint id PK
        bigint produto_id FK "NOT NULL, ON DELETE CASCADE"
        varchar nome "NOT NULL"
        bigint preco "NOT NULL, centavos, CHECK preco >= 0"
        boolean disponivel "NOT NULL"
    }
```

- **Sem FK para o restaurante:** o restaurante fica no banco de outro serviço, e não há JOIN entre
  bancos ([ADR 0002](../adr/0002-banco-por-servico.md)). A ligação é o valor de `restaurante_id`;
  o Cardápio confere o restaurante por HTTP (`GET /api/restaurantes/{id}`). A linha tracejada
  indica essa referência lógica.
- **Exclusão lógica:** um cardápio excluído recebe `excluido_em` e continua no banco. Ele recusa
  escritas, e os produtos e adicionais dele respondem 404.
- **Adicionais** são apagados junto com o produto (`ON DELETE CASCADE` no banco e
  `orphanRemoval` na entidade).
- **Tipos:** `varchar` é `character varying(255)`; `timestamptz` é `timestamp with time zone`
  (instante em UTC). `categoria` é gravada com o nome do enum; num banco novo, o Hibernate cria
  um `CHECK` com os valores aceitos.
