# ADR 0009: Resiliência com timeouts, respostas parciais e 503 amigável, sem *circuit breaker*

- **Status:** Aceita
- **Data:** 2026-11-16 (`ClienteHttp`); logs e origem em 2026-11-30; front no Render em 2026-12-04

## Contexto

Com comunicação síncrona ([ADR 0004](0004-comunicacao-sincrona-http.md)), um serviço fora do ar
afeta quem depende dele. O documento da turma (seção 4) pede que derrubar um serviço não
derrube os outros, que respondem com erro amigável no formato padrão (RI05). A avaliação derruba
contêineres durante a demonstração e observa o que acontece.

## Decisão

Três mecanismos, todos no código do projeto, sem biblioteca de resiliência:

1. **Timeout em toda chamada.** O `ClienteHttp` usa 3 s para conectar e 3 s para ler
   (`SERVICOS_TIMEOUT`); as chamadas à Identidade usam `CATALOGO_IDENTIDADE_TIMEOUT` (3 s).
2. **Falhas viram respostas padronizadas.** Queda, timeout ou 5xx do outro serviço → 503
   ("O serviço de X está indisponível no momento..."); 404 → 404 com a mensagem do recurso;
   outro 4xx ou resposta ilegível → 502. Quem chama continua no ar.
3. **Resposta parcial na Busca.** Sem Restaurantes, `/api/busca/itens` devolve os pratos sem
   `restauranteNome`, `restauranteStatus` e `restauranteAbertoAgora`. Só os filtros que dependem
   do restaurante (`categoriaRestaurante`, `abertoAgora`, `entregaGratis`) respondem 503, porque
   não há como aplicá-los.

Cada chamada e cada falha aparece no log (`->`, `<-`, `xx`). No front, as consultas da Busca são
repetidas com espera crescente por até cerca de 3 minutos, com o aviso de que os serviços estão
iniciando, para cobrir o *cold start* do Render.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Um serviço fora do ar nunca derruba outro; o usuário recebe uma mensagem clara, não um erro genérico | Sem *circuit breaker*, um serviço lento faz cada requisição esperar o timeout inteiro antes do 503. Com tráfego real, isso prenderia threads |
| Nenhuma dependência nova: o comportamento cabe em uma classe (`ClienteHttp`), testada, e os logs mostram onde a cadeia falhou | O 503 pode levar mais que 3 s: com o contêiner parado, a consulta ao DNS do Docker demora mais |
| A Busca de pratos continua útil sem Restaurantes | O front precisa lidar com itens sem restaurante (cartão com aviso) |
| A primeira busca depois do *cold start* chega aos resultados | A repetição de cerca de 3 minutos no front esconde por um tempo uma falha que não é *cold start* |

**Quando rever:** com tráfego de produção, adotar *circuit breaker* e *bulkhead* nas chamadas da
Busca.

## Referências

- `catalogo-common/.../http/ClienteHttp.java` e `excecoes/GlobalExceptionHandler.java`
- `busca-service/.../services/BuscaService.java` (`restaurantesPorId`)
- `frontend/src/services/consultas.ts`
- README, seção "Resiliência"
