# Publicação do Catálogo

O GitHub Actions valida o commit da `main` com Maven e com os checks do frontend. Quando ambos passam, o job de publicação envia o SHA aos quatro deploy hooks do Render. O job consulta o histórico de deploy, aguarda o SHA ficar ativo e verifica os três endpoints `/actuator/health` e a raiz do frontend.

O Blueprint mantém **Auto-Deploy em Off** porque o GitHub Actions dispara os deploys. Mantenha **Auto Sync** do Blueprint desativado e revise e sincronize mudanças de infraestrutura separadamente, após o CI passar.

Para executar o script de publicação localmente na linha Node 24, use a versão 24.2.0 ou posterior, que inclui `import.meta.main`.

## Ativar nos serviços existentes

1. No Render, acesse **Settings → Deploy → Deploy Hook** de cada serviço. Os hooks serão cadastrados no GitHub após a adoção do Blueprint, com estes nomes.

   | Serviço | Secret |
   | --- | --- |
   | `catalogo-delivery` | `RENDER_HOOK_FRONTEND` |
   | `catalogo-restaurantes` | `RENDER_HOOK_RESTAURANTES` |
   | `catalogo-cardapio` | `RENDER_HOOK_CARDAPIO` |
   | `catalogo-busca` | `RENDER_HOOK_BUSCA` |

2. Em **Account Settings → API Keys**, crie uma chave para o workspace do Catálogo. Nas permissões, selecione **Read** para **Web and private services, static sites, background workers, and cron jobs** e para **Deployment information**. O workflow usa a chave para consultar serviços e deploys. Cadastre-a como `RENDER_API_KEY` nos secrets do GitHub. [Permissões das chaves no Render](https://render.com/docs/api-keys#permissions)
3. Integre a implementação à `dev` e aguarde os checks dessa branch. Antes de promover a release de `dev` para `main`, coloque **Auto-Deploy** em **Off** nos quatro serviços. Para ativar o fluxo pela primeira vez, deixe os hooks indisponíveis ao workflow até concluir o passo seguinte, cadastrando-os no GitHub somente depois da adoção do Blueprint. A execução inicial pode falhar no job de deploy por falta dos secrets.
4. Após a promoção da release e os dois checks verdes na `main`, vincule o Blueprint ao repositório e à branch `main`. Confira na prévia a adoção dos quatro serviços existentes e a preservação dos tipos, planos e conexões. Aplique o Blueprint, mantenha **Auto-Deploy em Off** e desative **Auto Sync**. Em **Environment** de Restaurantes e Cardápio, confira se `CATALOGO_IDENTIDADE_TIMEOUT` ficou em `3s`. O limite mantém a espera do backend abaixo do timeout do frontend.
5. No GitHub, cadastre os hooks em **Settings → Secrets and variables → Actions → New repository secret** e execute novamente o job de deploy do commit atual da `main`, ou valide com o próximo merge. Na aba **Actions**, confira as quatro mensagens de SHA ativo e HTTP 200. As APIs também devem retornar `UP`.

## Recriar os bancos no Neon

O Blueprint descreve as conexões externas de Restaurantes e Cardápio. Os dois bancos atuais são `neondb` na branch `production`, em endpoints diretos distintos.

1. No Neon, prepare dois bancos isolados, um por API. Para reproduzir a configuração atual, use `neondb` em branches `production` com endpoints distintos. Crie ou selecione uma role com permissões para criar e alterar os objetos do schema gerenciados pelo Flyway e pelo Hibernate.
2. Em cada projeto do Neon, abra **Connect**, selecione a branch, o banco e a role e desligue **Connection pooling**. Use host e banco para compor `jdbc:postgresql://<host>/<banco>?sslmode=require&channelBinding=require`.
3. Forneça no Render, para cada API, as três variáveis do respectivo prefixo, `*_DB_URL`, `*_DB_USERNAME` e `*_DB_PASSWORD`. Forneça a role e a senha nas variáveis dedicadas. Em uma instalação nova, os campos `sync: false` são solicitados durante a criação do Blueprint.
4. Aplique o Blueprint. Para uma instalação de teste com nomes e URLs diferentes, ajuste o CORS, as URLs entre serviços, as variáveis `VITE_*` e o callback cadastrado na Identidade. Em Restaurantes e Cardápio, confira as migrações no log de inicialização e o status `UP`.
5. Para recriar com dados existentes, restaure cada backup no banco correspondente antes da primeira subida. Preserve a tabela `flyway_schema_history` quando estiver presente.

## Validar os cenários de falha

Use serviços, hooks, credenciais e bancos de teste isolados. Em um repositório de teste, ajuste o Blueprint e os alvos do script às URLs e aos nomes dos serviços isolados.

- **CI vermelho.** Faça um push de teste na branch `main` do repositório isolado que quebre um check. Confirme que o job de deploy foi ignorado e que o SHA não aparece nos quatro históricos de deploy.
- **Flyway.** Com uma versão saudável ativa, faça um push com os checks passando e uma migração adicional que falhe apenas sob uma condição preparada no banco de teste, por exemplo uma linha incompatível com uma nova restrição. Confirme no Render a falha de inicialização, o erro de migração e o SHA anterior ainda ativo na API afetada. Repita para as duas APIs.
- **Recriação.** Registre um deploy verde dos quatro serviços com os dois bancos novos. Guarde os links do CI e dos históricos de deploy no PR.

## Voltar à versão anterior

1. Em **Deploys** do serviço afetado, identifique o último deploy saudável. Confira se a versão antiga consegue trabalhar com o schema que está no banco. O rollback do Render não reverte migrações já aplicadas.
2. Para recuperação imediata, escolha o deploy saudável e clique em **Rollback**. Se houver publicação em andamento, coordene a recuperação para ela não substituir a versão restaurada.
3. Reverta a mudança na `main` por PR para retomar o fluxo normal. Se o schema estiver incompatível, prepare uma migração corretiva ou restaure um backup conforme a recuperação planejada.
4. Confira o SHA ativo e os quatro endpoints. Mantenha o auto-deploy nativo em **Off**. O GitHub Actions continua responsável pelas publicações seguintes.

## Variáveis de ambiente no Render

### Frontend (`catalogo-delivery`)

| Variável | Finalidade | Configuração publicada |
|---|---|---|
| `NODE_VERSION` | Versão do Node.js usada no build | `24` |
| `VITE_API_RESTAURANTES_URL` | URL base da API de Restaurantes | `https://catalogo-restaurantes.onrender.com` |
| `VITE_API_CARDAPIO_URL` | URL base da API de Cardápio | `https://catalogo-cardapio.onrender.com` |
| `VITE_API_BUSCA_URL` | URL base da API de Busca | `https://catalogo-busca.onrender.com` |
| `VITE_API_IDENTIDADE_URL` | URL base do servidor de autenticação da Identidade | `https://identidade-auth-staging.onrender.com` |
| `VITE_API_PERFIS_URL` | URL base da API de Perfis, usada no pré-preenchimento do cadastro de restaurante | `https://identidade-perfis-staging.onrender.com` |
| `VITE_IDENTIDADE_CADASTRO_URL` | Destino do link **Criar conta de loja** | `https://front-delivery-identidade.pages.dev/cadastro?tipo=loja` |
| `VITE_IDENTIDADE_CLIENT_ID` | Identificador público do cliente OAuth | `delivery-app` |
| `VITE_IDENTIDADE_REDIRECT_URI` | URL de retorno do OAuth | `https://catalogo-delivery.onrender.com/oauth/callback` |
| `VITE_IDENTIDADE_SCOPES` | Escopos OAuth opcionais | Vazio |

`VITE_API_PERFIS_URL` é configurada no painel do Render, em **catalogo-delivery → Environment**. As variáveis `VITE_*` são incorporadas durante o build do frontend.

### APIs (Restaurantes, Cardápio e Busca)

| Serviço | Variável | Finalidade | Configuração publicada |
|---|---|---|---|
| Todas as APIs | `CATALOGO_CORS_ORIGENS_PERMITIDAS` | Origem do frontend permitida pelo CORS | `https://catalogo-delivery.onrender.com` |
| Todas as APIs | `SERVER_PORT` | Porta HTTP dentro do serviço | `10000` |
| Restaurantes | `SERVICE` | Módulo escolhido no build Docker | `restaurantes-service` |
| Cardápio | `SERVICE` | Módulo escolhido no build Docker | `cardapio-service` |
| Busca | `SERVICE` | Módulo escolhido no build Docker | `busca-service` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_MODO` | Modo de autenticação | `identidade` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_EMISSOR` | Emissor dos tokens de acesso | `https://identidade-auth-staging.onrender.com` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_AUDIENCIAS` | Audiência aceita nos tokens | `delivery-api` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_RBAC_URL` | URL do serviço de autorização da Identidade | `https://identidade-rbac-staging.onrender.com` |
| Restaurantes e Cardápio | `CATALOGO_IDENTIDADE_TIMEOUT` | Tempo limite das chamadas à Identidade | `3s` |
| Cardápio e Busca | `RESTAURANTES_URL` | URL base da API de Restaurantes | `https://catalogo-restaurantes.onrender.com` |
| Busca | `CARDAPIO_URL` | URL base da API de Cardápio | `https://catalogo-cardapio.onrender.com` |
| Restaurantes | `RESTAURANTES_DB_URL`, `RESTAURANTES_DB_USERNAME`, `RESTAURANTES_DB_PASSWORD` | URL JDBC, usuário e senha do banco de Restaurantes | Preenchidos em **catalogo-restaurantes → Environment** |
| Cardápio | `CARDAPIO_DB_URL`, `CARDAPIO_DB_USERNAME`, `CARDAPIO_DB_PASSWORD` | URL JDBC, usuário e senha do banco de Cardápio | Preenchidos em **catalogo-cardapio → Environment** |

Restaurantes e Cardápio usam bancos separados no Neon. As chaves de conexão são declaradas com `sync: false` no [Blueprint](../render.yaml). Busca consulta Restaurantes e Cardápio por HTTP e não usa banco próprio.

Mantenha `CATALOGO_IDENTIDADE_TIMEOUT` em `3s`. O frontend desiste da requisição após `10s`. Um limite maior na API pode deixar uma gravação pendente depois que o frontend já exibiu um erro, levando o usuário a repetir a operação.
