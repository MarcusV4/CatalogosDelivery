# Modelo de dados: banco `restaurantes`

Banco do serviço Restaurantes. As tabelas são criadas pelo Hibernate (`ddl-auto=update`) e
ajustadas pelas migrações do Flyway em
`restaurantes-service/src/main/resources/db/migration`
([ADR 0010](../adr/0010-flyway-com-ddl-auto.md)). O diagrama mostra o esquema real, lido de um
banco criado do zero pelo código atual.

```mermaid
erDiagram
    restaurante ||--o{ horario_funcionamento : "tem"

    restaurante {
        bigint restaurante_id PK
        varchar restaurante_nome
        varchar restaurante_desc
        varchar categoria_restaurante "enum CategoriaRestaurante"
        varchar status_restaurante "ABERTO, FECHADO ou INDISPONIVEL"
        varchar logradouro
        varchar numero
        varchar complemento
        varchar bairro
        varchar cidade
        varchar estado
        varchar cep
        varchar restaurante_telefone
        bigint taxa_entrega "centavos"
        bigint pedido_minimo "centavos, nulo = sem mínimo"
        integer tempo_estimado_min "minutos"
        integer tempo_estimado_max "minutos"
        varchar url_imagem
        varchar owner_user_id "NOT NULL, 36 caracteres: sub (UUID) da Identidade"
    }

    horario_funcionamento {
        bigint id PK
        bigint id_restaurante_restaurante_id FK "restaurante"
        varchar dia_semana "DOMINGO a SABADO"
        time hora_abertura "hora local de America/Recife"
        time hora_fechamento "não cruza a meia-noite"
    }
```

- **Tipos:** `varchar` é `character varying(255)`, exceto `owner_user_id` (36). Só as chaves e o
  `owner_user_id` são `NOT NULL`; as demais regras (campos obrigatórios, valores não negativos)
  são validadas na API.
- **Enums como texto:** `categoria_restaurante`, `status_restaurante` e `dia_semana` são gravados
  com o nome do enum. Num banco novo, o Hibernate cria um `CHECK` com os valores aceitos.
- **Exclusão lógica:** `DELETE /api/restaurantes/{id}` não apaga a linha; muda o status para
  `INDISPONIVEL`.
- **`owner_user_id`** liga o restaurante à conta da Identidade, sem FK, porque a conta fica em
  outro sistema ([ADR 0007](../adr/0007-divisao-dados-perfis.md)). Uma conta pode ter vários
  restaurantes.
