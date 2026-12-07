# Sequência: Checkout validando o pedido

Antes de fechar um pedido, o Checkout (Equipe 3) consulta o Catálogo por dois contratos públicos,
sem token. As duas chamadas são independentes: o Cardápio não consulta Restaurantes para validar
itens. Os contratos completos estão no README, em "Integração com Checkout".

```mermaid
sequenceDiagram
    autonumber
    participant K as Checkout (Equipe 3)
    participant CA as Cardápio
    participant DBC as db-cardapio
    participant R as Restaurantes
    participant DBR as db-restaurantes

    K->>CA: POST /api/produtos/validacao<br/>{"restauranteId": 10, "itens": [{"itemId": 101, "quantidade": 2}, ...]}
    alt Corpo inválido ou item de outro restaurante
        CA-->>K: 400 {"erro": true, "mensagem": ...}
    else Corpo válido
        CA->>DBC: Busca os produtos pelos ids
        DBC-->>CA: produtos
        CA-->>K: 200 [{"itemId": 101, "existe": true, "disponivel": true,<br/>"preco": 2590, "restauranteId": 10, "nome": ...}, ...]
    end
    Note over K: Recusa item com existe=false ou disponivel=false<br/>e usa o preço em centavos devolvido

    K->>R: GET /api/restaurantes/10/funcionamento
    alt Restaurante inexistente
        R-->>K: 404 "Restaurante 10 não encontrado."
    else Restaurante existe
        R->>DBR: Restaurante e horários
        DBR-->>R: dados
        Note over R: abertoAgora = status ABERTO e hora atual<br/>(America/Recife) dentro de um horário de hoje
        R-->>K: 200 {"status": "ABERTO", "abertoAgora": true, "diaSemana": "SEGUNDA",<br/>"horarios": [...], "pedidoMinimo": 2000}
    end
    Note over K: Recusa o pedido se abertoAgora=false ou se o<br/>total dos itens ficar abaixo do pedidoMinimo
```

- O Catálogo só informa os dados.
- Item de cardápio excluído volta com `existe: false`. Valores em centavos, datas e horários em
  ISO 8601 ([ADR 0008](../adr/0008-centavos-e-iso-8601.md)).
- Cada consulta aparece no log dos serviços com a origem da chamada (README, "Logs da integração").
