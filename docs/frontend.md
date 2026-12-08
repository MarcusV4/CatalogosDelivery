# Frontend

O front em `frontend/` é **complementar**: a avaliação continua sendo feita pelas APIs
(Postman/Swagger). Ele inclui a Home com a busca, a página do restaurante, a sacola e o
fechamento do pedido pelo [Checkout da Equipe 3](integracao-checkout.md#checkout-da-equipe-3-publicado)
(no Compose local, pelo [Checkout simulado](integracao-checkout.md#checkout-simulado-compose-local-e-plano-de-volta)),
o painel da loja (restaurantes e cardápio) e o login OAuth de usuário com Authorization Code + PKCE. A
decisão pela SPA com a sessão em memória está no [ADR 0011](adr/0011-front-spa-sessao-em-memoria.md).

A guarda de rotas mostra o painel só para contas `LOJA`, mas isso é só interface: quem valida o
token e a propriedade de cada escrita é o back-end ([Autenticação](autenticacao.md)).

**Stack:** Vite + React + TypeScript (estrito), React Router, TanStack Query para
dados e cache, `fetch` nativo, CSS puro com variáveis (cores, fontes e espaçamentos
do protótipo), Vitest, ESLint e Prettier. Requer Node 22.12 ou mais novo.

```
frontend/src/
├── assets/       # imagens, fontes e arquivos estáticos
├── components/   # componentes compartilhados (Layout, Navbar, Botao, EstadoMensagem, Carregando...)
├── context/      # estado global: notificações, consultas, sessão de autenticação e sacola
├── hooks/        # hooks reutilizáveis e de consulta, incluindo useAutenticacao
├── pages/        # Home, Restaurante, Sacola, Pedido, PainelRestaurantes, PainelCardapio, Login (e callback OAuth) e NaoEncontrada (404)
├── services/     # client HTTP, OAuth PKCE, consultas e APIs do catálogo, do Perfis e do Checkout
├── styles/       # tema.css (variáveis) e global.css
└── utils/        # preço (centavos e digitado em reais), datas, rótulos, cardápio, horários, filtros da busca, paginação, sacola e pedido
```

## Variáveis de ambiente

| Variável | Padrão local | Uso |
|---|---|---|
| `VITE_API_RESTAURANTES_URL` | `http://localhost:8004` | Serviço de Restaurantes |
| `VITE_API_CARDAPIO_URL` | `http://localhost:8005` | Serviço de Cardápio |
| `VITE_API_BUSCA_URL` | `http://localhost:8006` | Serviço de Busca |
| `VITE_API_CARRINHO_URL` | `http://localhost:8007` | URL base do Carrinho: Checkout simulado no local; no Render, `https://carrinho-cw71.onrender.com` (Equipe 3) |
| `VITE_API_PEDIDOS_URL` | `http://localhost:8007` | URL base do Pedidos: Checkout simulado no local; no Render, `https://pedidos-s7yv.onrender.com` (Equipe 3) |
| `VITE_API_IDENTIDADE_URL` | `http://127.0.0.1:18001` | Emissor OAuth usado para descoberta de metadados |
| `VITE_API_PERFIS_URL` | vazio | API de Perfis, usada só para pré-preencher o cadastro do restaurante; vazia, o formulário começa em branco |
| `VITE_IDENTIDADE_CLIENT_ID` | `delivery-app` | Cliente público registrado para o front na Identidade |
| `VITE_IDENTIDADE_REDIRECT_URI` | `http://localhost:5173/oauth/callback` | Callback que também precisa estar registrado no serviço |
| `VITE_IDENTIDADE_SCOPES` | vazio | Escopos opcionais de usuário publicados pelo serviço |
| `VITE_IDENTIDADE_CADASTRO_URL` | vazio | Tela de cadastro de conta LOJA da Equipe 1; com ela, o login mostra "Criar conta de loja" |

Para o staging da Identidade, use `cp .env.staging.example .env` (em `frontend/` ou na raiz, para o
Compose). Veja [Staging da Identidade](autenticacao.md#staging-da-identidade). Os valores do
ambiente publicado estão em [Publicação](deploy-render.md#variáveis-de-ambiente-no-render).

> As `VITE_*` são **gravadas no JavaScript durante o build** e quem chama as APIs
> é o **navegador**. Por isso elas apontam para `localhost` com as portas
> publicadas, e não para os nomes internos do Docker (`restaurantes:8004`). Mudou
> uma URL? Gere o build de novo (`docker compose up -d --build frontend`). No
> Compose, os valores vêm das portas do `.env` (`RESTAURANTES_PORT` etc.).

## Rodando localmente

```bash
docker compose up -d restaurantes cardapio busca checkout-mock   # back-end (ou tudo, com a seed)
cd frontend
cp .env.example .env
npm install
npm run dev            # http://localhost:5173
```

| Comando (em `frontend/`) | O que faz |
|---|---|
| `npm run test` | Testes unitários (Vitest) dos utilitários, dos serviços, do client HTTP, das páginas e do QueryClient |
| `npm run test:coverage` | Os mesmos testes com cobertura; falha abaixo de 75% (relatório em `coverage/`) |
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier |
| `npm run build` | Checagem de tipos e build de produção em `dist/` |

## Com Docker Compose

`docker compose up -d --build` também gera a imagem do front (Node para o build e
nginx para servir os arquivos, com fallback para `index.html` nas rotas do React).
O contêiner `frontend` só sobe depois que Restaurantes, Cardápio e Busca ficam
saudáveis e responde em <http://localhost:3000>. A porta pode ser trocada com
`FRONTEND_PORT` no `.env`.

## Login e sessão

O login usa o **cliente público** `delivery-app` da Identidade, com Authorization Code + PKCE
(S256) e sem `client_secret`. Na pilha local da Equipe 1, os callbacks
`http://localhost:3000/oauth/callback` e `http://localhost:5173/oauth/callback` já estão
registrados, e o CORS do Auth libera essas duas origens. O `redirect_uri` configurado no front
precisa ser exatamente um deles. **Não crie nem exponha `client_secret` no front.**
Os valores `VITE_*` são incorporados no JavaScript durante o build; não são segredos.

No deploy, a URL do front publicado precisa ser enviada à Equipe 1 (para o callback e o CORS do
Auth) e incluída em `CATALOGO_CORS_ORIGENS_PERMITIDAS`.

Os tokens ficam apenas em memória no navegador. A renovação usa refresh token
rotativo e o logout revoga a sessão. Um refresh de página encerra a sessão local e
exige novo login.

O painel abre só para contas `LOJA`, o mesmo papel que o back-end exige nas escritas
(comparado sem diferenciar maiúsculas e sem o prefixo `ROLE_`). Um papel desconhecido não
impede o login; ele só não abre o painel. Pedidos são só de contas `CLIENTE`, o papel que o
Checkout exige.
O papel lido do access token serve somente para mostrar/esconder rotas na interface;
não valida a assinatura no navegador e não substitui a autorização do back-end. As
operações de escrita enviam `Authorization: Bearer <access_token>` quando há sessão.

## Páginas

| Rota | Página | Dados |
|---|---|---|
| `/` | Home: busca de restaurantes e de pratos (somente leitura) | `GET /api/busca/restaurantes` e `GET /api/busca/itens` |
| `/restaurante/:id` | Restaurante e cardápio, com "Adicionar" à sacola | `GET /api/restaurantes/{id}`, `GET /api/restaurantes/{id}/horarios` e `GET /api/restaurantes/{id}/cardapio` |
| `/sacola` | Itens, quantidades, cupom, resumo e "Finalizar pedido"; pede login para o cupom e para finalizar | `GET /api/restaurantes/{id}` e, com conta `CLIENTE`, as rotas `/carrinhos` e `POST /pedidos/checkout` do Checkout |
| `/pedido/:id` | Status e total do pedido; pede login se a sessão não existir | `GET /pedidos/{id}` do Checkout e `GET /api/restaurantes/{id}` (nome) |
| `/painel` | Redireciona para `/painel/restaurantes` | — |
| `/painel/restaurantes` | Painel protegido para contas de loja; lista os restaurantes da conta (com o link para o cardápio de cada um), cadastra, edita e exclui restaurantes, e gerencia status e horários | `GET/POST /api/restaurantes`, `PUT/DELETE /api/restaurantes/{id}`, `PATCH /api/restaurantes/{id}/status`, `GET/PUT /api/restaurantes/{id}/horarios` e, no cadastro, o Perfis |
| `/painel/restaurantes/:restauranteId/cardapio` | Painel protegido para contas de loja; lista e gerencia itens do restaurante indicado na rota | `GET /api/restaurantes/{id}/cardapio`, `GET /api/categorias`, `POST /api/restaurantes/{id}/cardapio`, `PUT /api/produtos/{id}`, `PATCH /api/produtos/{id}/disponibilidade` e `DELETE /api/produtos/{id}` |
| `/login` | Inicia o login hospedado com Authorization Code + PKCE | Metadados OAuth e troca de código |
| `/entrar` | Entrada vinda do front da Identidade (depois do cadastro ou do "Entrar" no perfil): inicia o login direto; sem essa origem, leva para `/login` | Metadados OAuth |
| `/oauth/callback` | Valida `state`, troca o código e estabelece a sessão | `POST /v1/oauth/tokens` |
| qualquer outra | Página não encontrada | — |

**Painel de restaurantes.** Lista os restaurantes de `GET /api/restaurantes` cujo `ownerUserId` é
igual ao `sub` do token (o UUID da conta). Esse filtro só organiza a tela: quem impede outra conta
de alterar ou excluir o restaurante é o serviço de Restaurantes, que responde `403`. O seletor
de status oferece **Aberto** e **Fechado**. Ao confirmar **Excluir restaurante**, o painel envia
`DELETE /api/restaurantes/{id}` com o token da conta. A exclusão é lógica (`INDISPONIVEL`):
o restaurante sai do painel, da vitrine e da Busca, e o cardápio é preservado.
A reativação pode ser feita pela API com `PATCH /api/restaurantes/{id}/status`.
O painel mostra a mensagem recebida quando a API recusa a exclusão. Em caso de falha de rede ou
erro 5xx, reabra o painel para conferir a lista antes de repetir a exclusão.

O cadastro pré-preenche os dados comerciais com a `Loja` do Perfis quando
`VITE_API_PERFIS_URL` está definida. A taxa de entrega é digitada em reais e precisa ser de no
mínimo R$ 5,00 (`TAXA_ENTREGA_MINIMA_CENTAVOS` em `utils/restaurante.ts`, a mesma regra do back):
um valor menor mostra a mensagem no formulário e não chama a API. O formulário salva os dados que
a loja confirma e mostra as mensagens `400` e `403` recebidas da API.

**Painel do cardápio.** O preço é digitado em reais e convertido para centavos antes de enviar à
API.

**Tela inicial (busca).** Usa só o serviço de Busca, numa consulta por vez: a aba
**Restaurantes** chama `/api/busca/restaurantes` e a aba **Pratos**, `/api/busca/itens`.
Cada cartão (restaurante ou prato) abre a página do restaurante.

| Na tela | Na URL do front | `/api/busca/restaurantes` | `/api/busca/itens` |
|---|---|---|---|
| Campo de busca (nome) | `nome` | `nome` | `nome` |
| Cartão de categoria do restaurante | `categoria` | `categoria` | `categoriaRestaurante` |
| "Abertos agora" | `abertoAgora=true` | `abertoAgora=true` | `abertoAgora=true` |
| "Só disponíveis", só na aba Pratos | `disponivel=true` | — | `disponivel=true` |
| "Ordenar por: Menor taxa de entrega" (Restaurantes) | `ordem=taxa` | `sort=taxaEntrega,asc` | — |
| "Ordenar por: Menor tempo de entrega" (Restaurantes) | `ordem=tempo` | `sort=tempoEstimado,asc` | — |
| "Ordenar por: Menor preço" / "Maior preço" (Pratos) | `ordem=menor-preco` / `ordem=maior-preco` | — | `sort=preco,asc` / `sort=preco,desc` |
| Preço "De" / "Até" (em reais), só na aba Pratos | `precoMin` / `precoMax` (centavos) | — | `precoMin` / `precoMax` |
| Aba Pratos | `tipo=pratos` | — | — |
| Página | `pagina` (começa em 1) | `page = pagina − 1`, `size=12` | igual |

- **Filtros na URL:** o link pode ser compartilhado e o "voltar" do navegador funciona.
  Valores inválidos na URL são ignorados, para não gerar `400`, assim como o antigo
  `entregaGratis` (a entrega grátis deixou de existir, veja a #130). "Abertos agora" e "Só
  disponíveis" desligados omitem o parâmetro (a API trataria `false` como "só os fechados" e
  "só os indisponíveis").
- **Busca por nome:** aplicada 400 ms depois da última tecla (ou na hora, com Enter), sem
  criar uma entrada no histórico por tecla. Ignora acentos e maiúsculas, como a API.
- **Preço:** digitado em reais (`25`, `25,90` ou `25.90`) e convertido para centavos inteiros
  sem ponto flutuante. Limites incluídos. Valor inválido ou "De" maior que "Até" mostra a
  mensagem no campo e não chama a API. Ao voltar para a aba Restaurantes, a faixa e "Só
  disponíveis" são limpos; o termo, a categoria e "Abertos agora" continuam.
- **Ordenação:** "Ordenar por" fica na linha dos filtros rápidos no computador e abaixo deles no celular.
  As opções variam por aba. A ordem padrão é "Nome (A–Z)", que não
  envia `sort`. A URL guarda uma chave do front (`ordem`), e uma chave inválida ou de outra
  aba é ignorada. Trocar de aba volta para a ordenação padrão. "Limpar filtros" também zera a
  ordenação, mas ordenar sozinho não faz o botão aparecer (não esconde resultados).
- **Paginação:** 12 por página, com "Anterior" e "Próxima". A página anterior continua na
  tela (esmaecida) enquanto a nova carrega, e o foco vai para o título dos resultados.
  Uma página além da última (por exemplo, num link antigo) leva para a última.
- **Estados:** carregando; lista vazia com "Limpar filtros"; Busca fora do ar, ou `503`
  por Restaurantes/Cardápio fora do ar, mostram "A busca está indisponível no momento."
  com "Tentar de novo", sem detalhes técnicos. Em Pratos, um `503` com categoria ou "Abertos
  agora" avisa que esses filtros podem estar indisponíveis, porque dependem
  do Restaurantes (o Cardápio fora do ar responde o mesmo `503`). "Buscar sem esses filtros"
  remove só eles, e o resto da busca continua; se o erro persistir, aparece a mensagem comum,
  sem repetir a oferta. Se a Busca devolver pratos sem
  `restauranteNome` (Restaurantes fora do ar e nenhum filtro de restaurante), os cartões
  aparecem sem o restaurante e com um aviso. Pratos indisponíveis aparecem esmaecidos.
- **Visual:** as categorias aparecem em cartões roláveis com nomes curtos ("Brasileira",
  "Japonesa") e emojis decorativos. A foto do restaurante aparece no cartão e na página da loja.
  Quando falta ou falha, o emoji da categoria ocupa o lugar. Restaurantes fechados aparecem
  esmaecidos, com cores (e não `opacity`) para manter o contraste AA.
- **Diferenças para o protótipo:** o texto não encontra restaurantes pelos pratos nem pela
  categoria (a API procura no nome e na descrição); não há ordenação por nota nem
  "abertos primeiro" (a ordem padrão é por nome); restaurantes sem cardápio também aparecem.
  O seletor "Ordenar por" não existe no protótipo; foi mantido por decisão da #65, e o
  "Só disponíveis" é um chip, e não uma opção do painel "Mais filtros" do protótipo.
  O cartão do restaurante mostra só "Fechado agora", sem "abre amanhã às 11:00", porque a
  Busca não devolve os horários.

**Página do restaurante.** As três consultas correm em paralelo; só a do restaurante
bloqueia a tela.

- **Cabeçalho:** nome, categoria, tempo estimado, taxa de entrega e o selo de situação.
  Aberto ou fechado vem sempre de `abertoAgora` (calculado pelo back); os horários só
  completam o texto, como no protótipo: "Aberto · fecha às 23:30", "Fechado · abre hoje às
  18:00", "abre amanhã às 11:00" ou "abre sexta às 11:00". Com status `FECHADO` (definido
  pelo dono), sem horários ou enquanto eles carregam, o selo mostra "Fechado agora" ou
  "Aberto agora"; `INDISPONIVEL` mostra "Indisponível". Fora do horário ou indisponível
  aparece um aviso, com a previsão de abertura quando houver, mas o cardápio continua
  visível (o restaurante desativado segue acessível pelo id). A previsão usa o instante em
  que o restaurante foi carregado, o mesmo do `abertoAgora`.
- **Informações:** descrição, endereço, telefone e horários. O resumo mostra o dia de
  hoje em `America/Recife` ("Hoje, 18:00 às 23:00" ou "Fechado hoje") e abre a semana
  de domingo a sábado; dias sem horário aparecem como "Fechado".
- **Cardápio:** itens agrupados por categoria numa ordem fixa de exibição (entradas,
  salgados, lanches, pratos principais, pizzas, orientais, vegetarianos, sobremesas e
  bebidas, em `utils/cardapio.ts`); categorias desconhecidas vão para o fim, em ordem
  alfabética. Dentro da categoria, a ordem é a de cadastro (`id`). Preços via
  `formatarPreco`. Itens indisponíveis aparecem esmaecidos, com `aria-disabled` e o
  texto "Indisponível no momento". Sem imagem (ou se ela falhar), aparece a inicial do nome.
  Cada item tem "Adicionar"; depois de adicionado, a quantidade muda com − e +. Item
  indisponível ou restaurante fechado (`abertoAgora`) deixam o botão bloqueado, e com o
  restaurante fechado um aviso no cardápio explica o motivo. Os adicionais não aparecem: o
  Checkout não os recebe.
- **Estados:** carregando; id inválido (ex.: `/restaurante/abc`, sem chamar o back) ou
  404 de Restaurantes mostram "Restaurante não encontrado"; falha de Restaurantes mostra
  erro com "Tentar de novo" ("A página do restaurante está indisponível…", para não parecer o
  status da loja); falha do Cardápio ou dos horários afeta só a respectiva parte. O Cardápio
  responde `[]` (nunca 404) para restaurante sem itens, e a tela mostra
  "Este restaurante ainda não cadastrou o cardápio."

A seed não cadastra horários; para ver a semana preenchida, use
`PUT /api/restaurantes/{id}/horarios` (veja o Swagger de Restaurantes).

## Sacola e pedido

A sacola fica no front e só vai para o Checkout quando é preciso: ao aplicar o cupom e ao
finalizar. As chamadas seguem o contrato do Checkout da Equipe 3 (`/carrinhos` e `/pedidos`);
no site publicado, as duas URLs apontam para o
[Checkout da Equipe 3](integracao-checkout.md#checkout-da-equipe-3-publicado), e no Compose local,
para o [Checkout simulado](integracao-checkout.md#checkout-simulado-compose-local-e-plano-de-volta).

- **Onde fica:** `utils/sacola.ts` tem as funções puras (adicionar, quantidade, subtotal, mínimo,
  total) e o `SacolaProvider`/`useSacola` guarda o resultado no `sessionStorage`. Assim a sacola
  continua depois do redirecionamento do login e de um recarregamento, mas some ao fechar a aba
  e ao clicar em **Sair**, para a próxima conta da aba não herdar os itens (a sessão expirada
  não esvazia a sacola).
  Os tokens continuam só na memória ([ADR 0011](adr/0011-front-spa-sessao-em-memoria.md)).
- **Um restaurante por sacola:** adicionar um item de outro restaurante pergunta (com
  `window.confirm`, como a exclusão do painel) se deve esvaziar a sacola e começar uma nova.
  Cada produto vai até 99 unidades, o limite do Checkout simulado.
- **Contador:** a Navbar mostra "Sacola" com o número de unidades (lido também pelo leitor de
  tela: "Sacola, 3 itens").
- **Resumo:** subtotal, desconto do cupom, taxa de entrega e total
  (subtotal − desconto + taxa, como no protótipo). A taxa e o pedido mínimo vêm de
  `GET /api/restaurantes/{id}`; até ele responder, valem os guardados ao adicionar o item.
  Abaixo do mínimo, um aviso diz quanto falta, mas o botão continua ativo: quem recusa é o
  Checkout, e a recusa aparece na tela. Com o restaurante fechado, outro aviso explica que o
  pedido só fecha quando ele abrir.
- **Cupom:** só com conta `CLIENTE`. O front não conhece as regras dos cupons: aplicar sincroniza
  o carrinho do Checkout e mostra o desconto que ele devolve. Com o cupom aplicado, cada mudança
  na sacola sincroniza de novo para recalcular o desconto. Cupom inválido mostra a mensagem do
  Checkout e não é guardado. Sem login, o cupom guardado aparece como "Calculado ao entrar".
- **Sincronizar o carrinho:** `services/checkout.ts` consulta o carrinho (`GET /carrinhos`) e
  esvazia os itens existentes (`DELETE /carrinhos/itens`). Reaproveita o carrinho do mesmo
  restaurante e cria outro (`POST /carrinhos`) se não houver carrinho ou se o restaurante mudou.
  Se o cupom do carrinho difere do da sacola, remove o anterior (`DELETE /carrinhos/cupom`). Depois,
  adiciona os itens um por um (`POST /carrinhos/itens`) e aplica o cupom da sacola, se houver
  (`PUT /carrinhos/cupom`). Se o Checkout recusar a troca de restaurante com `409` na criação
  do carrinho, a sacola orienta a resolver o pedido anterior ou entrar com outra conta.
  As sincronizações da aba rodam em fila para preservar a ordem.
- **Finalizar:** sem login, o botão vira "Entrar para finalizar" e volta para `/sacola` depois
  do login. Contas que não são `CLIENTE` veem um aviso no lugar do botão. Com conta `CLIENTE`,
  o front sincroniza o carrinho e chama `POST /pedidos/checkout` com `{"metodo": "pix"}`, sem
  pedir dados de cartão: o pagamento é do Financeiro (Equipe 5). Deu certo, a sacola é esvaziada
  e o front abre `/pedido/{pedidoId}`.
- **Erros:** os `4xx` mostram a mensagem do Checkout (restaurante fechado, pedido mínimo, item
  indisponível, cupom inválido). Sem resposta ou com `5xx`, aparece "O fechamento do pedido está
  indisponível no momento. Tente novamente em instantes." A sacola não muda quando o pedido falha.
- **Pedido:** `/pedido/:id` mostra o status ("Aguardando pagamento" para `pendente_pagamento`), o
  restaurante, os itens, o subtotal, o desconto, a taxa, o total e o método. Itens, subtotal,
  desconto, taxa e método são extras do Checkout simulado; sem eles (como no Checkout da
  Equipe 3, usado no site publicado), a tela mostra só o status e o total. Com a Equipe 3, o
  status pode ser "Pago" (pagamento aprovado pelo Financeiro) ou "Aguardando pagamento". Como a sessão fica na memória, depois de
  recarregar a página é preciso entrar de novo para ver o pedido. Um id que não é UUID ou o `404`
  mostram "Pedido não encontrado" (a simulação perde os pedidos quando reinicia).

## Erros e convenções

- Todo acesso às APIs passa por `services/http.ts`, que converte o erro padrão
  `{"erro": true, "mensagem": "..."}`, respostas 5xx, falhas de rede e timeout
  (10 s) em `ApiError` (`status` e `message` em português; status `0` sem resposta).
  **Exceção:** `services/acordarServicos.ts` chama o `/actuator/health` dos três serviços e do
  Carrinho e do Pedidos com `fetch` direto (`no-cors`), uma vez por origem, ao abrir o site, só para acordá-los no Render gratuito. A resposta
  não é lida e as falhas são ignoradas, então não há erro a converter.
- **Mensagens na tela** saem sempre de `utils/mensagensErro.ts`, nunca direto de `message`, que
  pode citar o serviço ou a falha de rede:
  - **sem resposta ou 5xx** (`ehIndisponivel`): "{O que} está indisponível no momento. Tente
    novamente em instantes.", em que "{O que}" é o que a pessoa tentou ver ("O cardápio"), e não
    o nome do serviço;
  - **4xx:** os painéis e os toasts mostram a explicação do back (validação, permissão); as telas
    públicas mostram uma mensagem genérica, exceto no 404 do restaurante;
  - **resposta ilegível ou erro desconhecido:** mensagem genérica;
  - **ao salvar ou excluir, sem resposta, com 5xx ou com resposta ilegível:** o back pode ter
    salvado (ex.: timeout), então a mensagem pede para conferir antes de tentar de novo. As consultas afetadas
    são marcadas como desatualizadas e refeitas ao reabrir o painel. A tela em edição preserva
    o formulário durante a reconexão.
- O `QueryClient` mostra os erros num toast automaticamente, com essas mesmas mensagens. Uma tela
  que trata o erro por conta própria passa `meta: { silenciarErro: true }` na consulta.
  Erros 4xx não são repetidos; falhas de rede e 5xx são tentadas mais duas vezes.
- Os limites de texto dos painéis ficam em `utils/limitesTexto.ts` e são os mesmos do back: nome
  com `TAMANHO_MAXIMO_NOME` (120) e descrição com `TAMANHO_MAXIMO_DESCRICAO` (200). As descrições de
  produto e de restaurante usam `CampoDescricao`, com o contador "45/200" abaixo do campo, como no
  protótipo.
- Preços chegam em centavos: use `formatarPreco(2590)` → `R$ 25,90`. Datas e horas
  usam `formatarDataHora` / `formatarHorario` (fuso `America/Recife`).

## CORS

Os três serviços e o Checkout simulado aceitam chamadas do navegador vindas das origens em
`catalogo.cors.origens-permitidas` (variável `CATALOGO_CORS_ORIGENS_PERMITIDAS`,
lista separada por vírgula). O padrão é `http://localhost:5173,http://localhost:3000`.
A configuração fica no `catalogo-common` e vale para as rotas `/api/**` (no Checkout simulado,
`/carrinhos/**` e `/pedidos/**`), com os métodos `GET`, `POST`, `PUT`, `PATCH` e `DELETE`, sem
credenciais (cookies).
