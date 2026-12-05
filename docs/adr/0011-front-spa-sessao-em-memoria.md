# ADR 0011: Front SPA (React + Vite) com a sessão só em memória

- **Status:** Aceita
- **Data:** 2026-11-25 (projeto do front); login OAuth em 2026-11-26

## Contexto

A avaliação é feita pelas APIs (Postman e Swagger), e o front é complementar. Mesmo assim, ele é o
caminho da demonstração: buscar, ver o cardápio, entrar como loja e cadastrar restaurante e itens.

O login é da Identidade, pelo fluxo OAuth Authorization Code + PKCE, com o cliente público
`delivery-app` (sem `client_secret`). O front recebe um access token e um refresh token rotativo e
precisa guardá-los em algum lugar enquanto a pessoa usa o painel.

## Decisão

**Stack:** SPA com Vite + React + TypeScript estrito, React Router, TanStack Query para dados e
cache, `fetch` nativo e CSS puro com variáveis. O build gera arquivos estáticos, servidos por nginx
no Compose e como site estático no Render, com *rewrite* de todas as rotas para `index.html`. O
navegador chama as três APIs direto, com CORS liberado para as origens do front.

**Sessão:** os tokens ficam só em memória, numa variável do módulo `services/oauth.ts`. Nada vai
para `localStorage`, `sessionStorage` ou cookie; só os dados temporários do PKCE (`state` e
`code_verifier`) ficam no `sessionStorage` durante o redirecionamento. O refresh token rotativo
renova a sessão, e o logout a revoga na Identidade. Recarregar a página encerra a sessão local e
pede novo login.

O papel lido do token só mostra ou esconde rotas na interface; quem autoriza é o back
([ADR 0006](0006-autenticacao-delegada-identidade.md)).

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Um script malicioso não acha o token em nenhum armazenamento persistente, e fechar a aba encerra a sessão | Recarregar a página ou abrir o painel em outra aba pede login de novo. Na demonstração, isso aparece como uma limitação |
| Menos exposição do token a XSS | Não elimina o XSS ativo: um script rodando na página ainda pode fazer requisições com a sessão aberta |
| Front estático: hospedagem gratuita, sem servidor para acordar e sem segredo no build (as `VITE_*` são públicas) | As URLs das APIs são gravadas no JavaScript durante o build: mudar uma URL exige novo build |
| Sem servidor de renderização para manter | Sem SSR, o conteúdo depende de JavaScript e não é indexado por buscadores (irrelevante para o painel, aceitável para a vitrine na disciplina) |

## Referências

- `frontend/src/services/oauth.ts` e `oauthFlow.ts`, `frontend/src/context/AutenticacaoProvider.tsx`
- README, seção "Frontend"
