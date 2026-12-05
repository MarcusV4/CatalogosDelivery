# ADR 0001: Separar o Catálogo em 3 microsserviços

- **Status:** Aceita
- **Data:** 2026-11-16

## Contexto

O documento de arquitetura da turma divide a plataforma de delivery em 15 microsserviços, 3 por equipe, cada um com porta própria, banco isolado e comunicação só por HTTP. A nossa equipe ficou com o Catálogo.

## Decisão

O Catálogo é um projeto Maven multi-módulo com três serviços Spring Boot independentes:

| Serviço | Módulo | Porta | Responsabilidade |
|---|---|---|---|
| Restaurantes | `restaurantes-service` | 8004 | Dados do restaurante, status, horários e dono |
| Cardápio | `cardapio-service` | 8005 | Produtos, adicionais, preços, categorias e disponibilidade |
| Busca | `busca-service` | 8006 | Filtros, ordenação e paginação sobre restaurantes e produtos |

A fronteira entre Restaurantes e Cardápio segue o agregado: o produto guarda só o
`restauranteId`, sem `@ManyToOne` para outra base. Os domínios das outras equipes saíram do
repositório; a lógica de validação do antigo `PedidoService` virou o
`POST /api/produtos/validacao`, consumido pelo Checkout.

As portas seguem a regra `8000 + 3 × (equipe − 1) + n` e podem ser trocadas pelo `.env`. Uma imagem Docker única (`Dockerfile`, build arg `SERVICE`) gera qualquer um dos três.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Cada domínio com dono claro, cumprindo o requisito da turma | Consultas que eram JOIN viraram chamadas HTTP, com latência e falhas parciais ([ADR 0009](0009-resiliencia-sem-circuit-breaker.md)) |
| Cada serviço sobe, cai e é implantado sozinho: uma falha do Cardápio não derruba Restaurantes | Três serviços para operar: três deploys, três healthchecks e três *cold starts* no Render ([ADR 0012](0012-hospedagem-render-gratuito.md)) |
| Serviços menores, com rotas estáveis para as outras equipes integrarem | Sem transação entre serviços: excluir um restaurante não remove o cardápio, por isso a exclusão é lógica (`INDISPONIVEL`) |
| Código separado por domínio | A infraestrutura comum precisou de uma biblioteca compartilhada ([ADR 0005](0005-biblioteca-catalogo-common.md)) |

## Referências

- `pom.xml` (módulos), `compose.yaml`, `Dockerfile`
- README, seção "Arquitetura"
