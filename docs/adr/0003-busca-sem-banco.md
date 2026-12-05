# ADR 0003: Busca sem banco, agregando por HTTP em tempo real

- **Status:** Aceita
- **Data:** 2026-11-18

## Contexto

A Busca filtra e ordena restaurantes e pratos e combina dados dos dois domínios: cada prato volta com o nome e a situação do restaurante. Como cada serviço é dono do próprio banco, a Busca não pode fazer JOIN nos bancos de Restaurantes e
Cardápio. 

O volume é pequeno: uma turma, dezenas de restaurantes e centenas de produtos.

## Decisão

A Busca não tem banco. A cada requisição, ela lê as listas completas por HTTP
(`GET /api/restaurantes` e `GET /api/produtos`), filtra, ordena e pagina em memória
(`BuscaService`).

Em `/api/busca/itens`, os restaurantes só são consultados se houver produtos depois dos filtros do Cardápio. Itens de restaurantes inexistentes ou desativados são descartados.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Resultados sempre atuais: um produto marcado como indisponível some da busca na hora | Cada busca traz todos os restaurantes e produtos: o custo cresce com o catálogo inteiro, não com o resultado. Funciona no volume da disciplina, não em produção real |
| Nada para sincronizar, nenhum banco a mais e nenhuma consistência eventual para explicar | A Busca depende dos dois serviços estarem no ar |
| A lógica de busca fica toda em um lugar e é testada sem banco | Busca textual simples (contém, sem acento e sem maiúsculas), sem relevância nem tolerância a erros de digitação |
| A Busca é o serviço que mais mostra a integração nos logs (`[Busca] -> GET ...`) | A latência é a soma de duas chamadas em sequência, e no Render elas ainda podem esperar um *cold start* ([ADR 0012](0012-hospedagem-render-gratuito.md)) |

**Mitigação:** resposta parcial. Sem Restaurantes, os itens voltam sem os dados do restaurante
([ADR 0009](0009-resiliencia-sem-circuit-breaker.md)).

**Quando rever:** se o catálogo passar de alguns milhares de itens ou a latência da busca ficar
acima do aceitável, a evolução natural é uma réplica alimentada por eventos.

## Referências

- `busca-service/.../services/BuscaService.java`
- README, seção "Endpoints" (parâmetros da Busca)
