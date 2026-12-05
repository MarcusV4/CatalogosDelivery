# ADR 0012: Hospedagem no Render, no plano gratuito

- **Status:** Aceita
- **Data:** 2026-12-01 (primeiro deploy); deploy pelo CI em 2026-12-03

## Contexto

O Catálogo precisa estar publicado para a integração com as outras equipes e para a demonstração
final. São quatro componentes: Restaurantes, Cardápio, Busca e o front, mais dois bancos
PostgreSQL. A equipe não tem orçamento, e a Identidade (Equipe 1) já publicou o staging dela no
Render.

## Decisão

Os quatro componentes ficam no Render, no plano gratuito, descritos no Blueprint `render.yaml`:

- as três APIs como *web services* Docker, todas a partir do mesmo `Dockerfile` (build arg
  `SERVICE`), com healthcheck em `/actuator/health`;
- o front como site estático (`npm ci && npm run build`, publicando `dist/`);
- os dois bancos no Neon (plano gratuito), um projeto por serviço
  ([ADR 0002](0002-banco-por-servico.md)).

O deploy automático do Render fica desligado. O GitHub Actions publica só depois de o CI passar na
`main`: chama os *deploy hooks*, espera o commit ficar ativo e confere os healthchecks
(`.github/scripts/render-deploy.mjs`).

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Custo zero, com HTTPS e domínio `onrender.com` prontos | ***Cold start*:** depois de cerca de 15 minutos sem uso, o Render desliga o contêiner. Medido em 02/12: Busca cerca de 95 s, Cardápio cerca de 170 s e Restaurantes mais de 3 minutos. Como a Busca só chama os outros depois de acordar, as esperas se somavam e a primeira busca respondia 503 |
| Mesmo provedor do staging da Identidade, o que facilitou combinar URLs e CORS | A Identidade no staging também dorme: a primeira escrita depois de um tempo parado responde 503 ([ADR 0006](0006-autenticacao-delegada-identidade.md)) |
| Infraestrutura descrita em código (`render.yaml`), deploy só de commits que passaram no CI e rollback pelo painel | Pouca CPU e memória (o desempenho publicado não representa o de produção), e o limite de horas do plano é do workspace: muito uso no mês pode suspender os serviços |

**Mitigações do *cold start*:**

- ao abrir o site, o front chama o `/actuator/health` dos três ao mesmo tempo, e a espera passa a
  ser a do mais lento, não a soma;
- as consultas da Busca no front são repetidas por cerca de 3 minutos, com o aviso de que os
  serviços estão iniciando;
- a JVM usa só o compilador C1 (`-XX:TieredStopAtLevel=1`), que sobe e aquece mais rápido;
- antes de uma demonstração, abrir o site uns 3 minutos antes para acordar tudo.

## Referências

- `render.yaml`, `Dockerfile`, `.github/workflows/ci.yml`, `.github/scripts/render-deploy.mjs`
- `docs/deploy-render.md`
- `frontend/src/services/acordarServicos.ts` e `consultas.ts`
