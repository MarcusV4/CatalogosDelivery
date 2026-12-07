# Sequência: Busca agregando Restaurantes e Cardápio

A Busca não tem banco. A cada consulta, ela pede as listas a Restaurantes e Cardápio, filtra e
pagina em memória ([ADR 0003](../adr/0003-busca-sem-banco.md)). Toda chamada passa pelo
`ClienteHttp`, com timeout de 3 s ([ADR 0009](../adr/0009-resiliencia-sem-circuit-breaker.md)).

## 1. Busca de pratos, com Restaurantes fora do ar

```mermaid
sequenceDiagram
    autonumber
    actor C as Cliente
    participant F as Front do Catálogo
    participant S as Busca
    participant CA as Cardápio
    participant R as Restaurantes

    C->>F: Digita "pizza" na aba Pratos
    F->>S: GET /api/busca/itens?nome=pizza&page=0&size=12
    S->>CA: GET /api/produtos
    alt Cardápio fora do ar (timeout ou 5xx)
        CA--xS: sem resposta
        S-->>F: 503 "O serviço de Cardápio está indisponível no momento..."
    else Cardápio responde
        CA-->>S: 200 [produtos]
        Note over S: Filtra por nome, categoria, preço e disponibilidade
        S->>R: GET /api/restaurantes
        alt Restaurantes responde
            R-->>S: 200 [restaurantes]
            Note over S: Junta restauranteNome, restauranteStatus<br/>e restauranteAbertoAgora. Itens de restaurante<br/>inexistente ou desativado ficam de fora
            S-->>F: 200 página de itens completa
        else Restaurantes fora do ar, sem filtro de restaurante
            R--xS: sem resposta
            Note over S: Log: "Restaurantes indisponível:<br/>retornando itens sem os dados do restaurante"
            S-->>F: 200 itens sem os campos do restaurante (resposta parcial)
        else Restaurantes fora do ar, com filtro categoriaRestaurante,<br/>abertoAgora ou entregaGratis
            R--xS: sem resposta
            S-->>F: 503 (não há como aplicar o filtro)
        end
    end
    F-->>C: Resultados ou aviso de serviço indisponível
```

## 2. Busca de restaurantes

```mermaid
sequenceDiagram
    autonumber
    actor C as Cliente
    participant F as Front do Catálogo
    participant S as Busca
    participant R as Restaurantes

    C->>F: Abre a Home ou filtra por categoria
    F->>S: GET /api/busca/restaurantes?categoria=PIZZARIA&abertoAgora=true
    S->>R: GET /api/restaurantes
    alt Restaurantes responde
        R-->>S: 200 [restaurantes ativos, com abertoAgora]
        Note over S: Filtra (sem acento e sem diferenciar<br/>maiúsculas), ordena e pagina
        S-->>F: 200 página de restaurantes
    else Restaurantes fora do ar
        R--xS: sem resposta
        S-->>F: 503 {"erro": true, "mensagem": ...}
    end
    F-->>C: Cartões dos restaurantes ou aviso
```

- Restaurantes desativados (`INDISPONIVEL`) não vêm em `GET /api/restaurantes`, então não aparecem
  na Busca.
- **Cold start:** no Render, se a Busca ou um dos serviços estiver dormindo, o front repete a
  consulta com espera crescente por até cerca de 3 minutos, avisando que os serviços estão
  iniciando.
