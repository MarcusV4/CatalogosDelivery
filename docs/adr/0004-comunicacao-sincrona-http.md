# ADR 0004: Comunicação síncrona por HTTP/REST

- **Status:** Aceita
- **Data:** 2026-11-16

## Contexto

Os três serviços do Catálogo precisam conversar entre si (Cardápio valida o restaurante, a Busca
lê os dois) e com outras equipes (Identidade valida tokens, Checkout valida itens e funcionamento).

Todas as interações do Catálogo são perguntas que precisam de resposta na hora: "este restaurante
existe e é desta conta?", "este item ainda custa isso?".

## Decisão

Toda comunicação é síncrona, por HTTP/REST com JSON. Não há broker de mensagens. Entre os nossos
serviços, as chamadas passam pelo `ClienteHttp` do `catalogo-common`, que tem timeout, registra a
chamada no log e envia o cabeçalho `X-Origem-Servico` para o serviço chamado saber quem perguntou.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Simples de implementar, testar (Postman, Swagger, `curl`) e explicar | Sem fila, não há nova tentativa automática no servidor: quem repete é o cliente (o front faz isso nas consultas da Busca) |
| Consistência forte: a resposta reflete o estado atual do outro serviço | Acoplamento temporal: se o serviço chamado está fora do ar, quem chama não consegue completar a operação |
| Contrato no OpenAPI de cada serviço, que as outras equipes consomem direto, e cada integração visível nos logs | As latências se somam em cadeia (front → Busca → Restaurantes), o que pesa no *cold start* do Render |

**Mitigação:** timeouts, 503 amigável e respostas parciais
([ADR 0009](0009-resiliencia-sem-circuit-breaker.md)).

## Referências

- `catalogo-common/.../http/ClienteHttp.java`
- README, seções "Como os serviços conversam" e "Logs de integração"
