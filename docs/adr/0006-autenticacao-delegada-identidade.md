# ADR 0006: Autenticação delegada à Identidade, com JWKS + RBAC e falha fechada

- **Status:** Aceita
- **Data:** 2026-11-27

## Contexto

As escritas do Catálogo (cadastrar restaurante, alterar cardápio) precisam saber quem é o usuário
e se ele pode fazer aquilo (RF16, RNF03). Login, senha e contas são da Identidade (Equipe 1). O
contrato publicado por ela:

- o access token é um JWT RS256 (`typ: at+jwt`), com `sub` (UUID da conta) e `role`;
- as chaves públicas ficam em `/.well-known/jwks.json`;
- o serviço de RBAC tem `POST /v1/tokens/validar`, que diz se o token ainda vale e qual é o papel
  atual, e o contrato pede essa validação online para tokens de usuário.

Um JWT validado só pela assinatura continua aceito até expirar, mesmo depois do logout ou de uma
troca de papel.

## Decisão

O Catálogo não autentica ninguém: ele só valida o token que o front recebe da Identidade. O
`AutenticacaoInterceptor` do `catalogo-common` exige `Authorization: Bearer` em
`POST/PUT/PATCH/DELETE`; leituras, o preflight de CORS e rotas com `@RotaPublica` (a validação de
itens do Checkout) ficam públicas. A validação tem duas etapas, nesta ordem:

1. **Local, pelo JWKS** (`VerificadorJwtLocal`): assinatura, `typ`, `iss`, `aud`, `exp`, `sub` e
   `role`. As chaves ficam em cache, então tokens forjados ou vencidos são recusados sem chamar
   ninguém.
2. **Online, no RBAC** (`ValidacaoOnlineRbac`): detecta token revogado e papel alterado. O papel
   usado é o que o RBAC devolve.

**Falha fechada:** se o JWKS ou o RBAC não respondem, ou se a integração não está configurada, a
escrita responde 503 e não acontece. Leituras continuam funcionando.

Só contas `LOJA` escrevem, e só no que é seu: o dono é o `sub` do token, nunca um campo do corpo
([ADR 0007](0007-divisao-dados-perfis.md)). O token é conferido antes de qualquer outra
validação, para não revelar a quem não está logado quais ids existem.

Para desenvolver sem a Identidade, `CATALOGO_IDENTIDADE_MODO=mock` aceita um JWT sem assinatura.
O serviço avisa no log, e o modo não é usado fora da máquina local.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| O Catálogo não guarda senha nem dado pessoal (LGPD) | Toda escrita depende da Identidade estar no ar: com o RBAC fora, ninguém altera o catálogo |
| Logout e mudança de papel valem na hora, não só quando o token expira | Cada escrita faz pelo menos uma chamada a mais (RBAC); o Cardápio ainda consulta Restaurantes para conferir o dono |
| Falha fechada: um token revogado nunca passa porque a Identidade não respondeu | No Render, o JWKS e o RBAC podem estar dormindo: a primeira escrita depois disso responde 503 |
| Respostas previsíveis (401 sem token ou com token inválido, 403 sem permissão, 503 quando não dá para conferir), com a regra num lugar só | Configuração obrigatória (`EMISSOR`, `AUDIENCIAS`, `RBAC_URL`); sem ela, as escritas dão 503 |

**Por que o timeout fica em 3 s (no máximo 4 s):** o front desiste em 10 s, e o JWKS e o RBAC
podem ser chamados em sequência. Um limite maior faria o back gravar depois que o front já mostrou
erro, e a nova tentativa duplicaria o registro.

## Referências

- `catalogo-common/.../seguranca/`
- README, seção "Autenticação (Identidade)"
