# ADR 0005: Biblioteca compartilhada `catalogo-common`

- **Status:** Aceita
- **Data:** 2026-11-16 (segurança acrescentada em 2026-11-27)

## Contexto

Depois da separação ([ADR 0001](0001-tres-microsservicos.md)), os três serviços precisavam do
mesmo comportamento em vários pontos:

- o formato de erro da turma, `{"erro": true, "mensagem": "..."}`, com o código HTTP certo (RI02);
- o cliente HTTP entre serviços, com timeout, log e tradução de falhas em 404, 502 ou 503;
- a validação do token da Identidade nas escritas de Restaurantes e Cardápio;
- o log das requisições recebidas, o CORS e a documentação dos erros no OpenAPI.

Copiar esse código em cada serviço faria as respostas divergirem com o tempo: um 503 com texto
diferente em cada serviço, ou uma correção de segurança aplicada em um só.

## Decisão

O módulo Maven `catalogo-common` é uma biblioteca (não é um serviço e não tem `main`), usada como
dependência pelos três serviços. Ele contém:

| Pacote | Conteúdo |
|---|---|
| `excecoes` | `GlobalExceptionHandler`, `ErroResponse` e as exceções padrão (404, 401, 403, 502, 503) |
| `http` | `ClienteHttp` |
| `seguranca` | `AutenticacaoInterceptor`, validação JWKS + RBAC, `UsuarioAtual`, `@RotaPublica` |
| `logs` | `LogRequisicoesFilter` e `IdentificadorServico` |
| `cors`, `openapi` | Configuração de CORS e dos erros e do cadeado no Swagger |

A biblioteca só tem infraestrutura transversal. Nenhuma entidade, DTO ou regra de domínio fica
nela: o `RestauranteDTO` que a Busca lê é declarado na própria Busca, não é um tipo
compartilhado com Restaurantes.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Os três serviços respondem erros, logs e 401/403/503 do mesmo jeito | Acoplamento de build: uma mudança no `catalogo-common` exige recompilar e reimplantar os três serviços. Como ficam no mesmo repositório e no mesmo pipeline, isso acontece junto |
| A segurança fica em um lugar só, com testes próprios (cobertura mínima de 75% também no módulo) | Quem lê um serviço precisa conhecer o módulo para entender de onde vêm os 503 e os logs |
| Um serviço novo ganha erro padrão, log e CORS só por depender do módulo | Risco de a biblioteca virar depósito de código de domínio; a regra é aceitar só infraestrutura |

## Referências

- `catalogo-common/`
- README, seções "Arquitetura", "Resiliência" e "Autenticação"
