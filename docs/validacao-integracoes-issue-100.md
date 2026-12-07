# Validação das integrações — Issue #100

**Data da validação:** 07/12/2026  
**Equipe responsável:** Equipe 2 — Catálogo  
**Equipes integradas:** Equipe 1 — Identidade; Equipe 3 — Checkout.

## 1. Objetivo

Registrar a validação das integrações do Catálogo com os serviços das demais equipes no ambiente publicado, verificando os contratos das APIs, o fluxo de autenticação, a comunicação entre serviços e os registros de logs.

Os testes foram realizados em dois ambientes:
- **Produção:** chamadas realizadas diretamente às APIs publicadas no Render e testes do fluxo de autenticação pelo front publicado.
- **Local:** testes complementares realizados com Docker Compose, incluindo cenários de disponibilidade e análise dos logs.

É importante distinguir chamadas diretas às APIs de chamadas efetivamente originadas pelo backend de outra equipe.

## 2. Ambiente publicado

| Componente | URL |
|---|---|
| Front do Catálogo | https://catalogo-delivery.onrender.com |
| Serviço de Restaurantes | https://catalogo-restaurantes.onrender.com |
| Serviço de Cardápio | https://catalogo-cardapio.onrender.com |
| Serviço de Busca | https://catalogo-busca.onrender.com |

Durante a validação, os serviços de Restaurantes, Cardápio e Busca responderam com status `UP` no endpoint `/actuator/health`.

## 3. Integração com a Identidade — Equipe 1

### 3.1. Cadastro e autenticação

Foi realizado o seguinte fluxo no ambiente publicado:

1. Criação de uma nova conta com perfil `LOJA` pelo cadastro da Identidade.
2. Confirmação do cadastro e da ativação da conta.
3. Entrada na área da loja pela aplicação da Identidade.
4. Acesso ao front do Catálogo.
5. Seleção da opção de entrar com a conta da Identidade.
6. A aplicação do Catálogo reconheceu a sessão já existente, sem solicitar novamente as credenciais.

**Resultado:** fluxo de autenticação entre as aplicações aprovado.

### 3.2. Pré-preenchimento dos dados do restaurante

Após a autenticação, foi iniciado o cadastro de um restaurante pelo Catálogo.

O formulário apresentou os dados correspondentes à conta LOJA autenticada, demonstrando o funcionamento do pré-preenchimento.

O procedimento foi repetido com uma segunda conta LOJA. Nessa segunda execução, o formulário apresentou os dados da nova conta, e não os dados da conta anterior.

**Resultado:** pré-preenchimento e isolamento dos dados entre contas diferentes aprovados.

### 3.3. Revogação de token após logout

A revogação foi verificada utilizando o mesmo access token antes e depois do logout.

**Antes do logout:**
- Foi realizada uma requisição `POST /api/restaurantes` com o token válido e corpo vazio.
- A API respondeu HTTP `400`, indicando que a requisição chegou à validação do corpo, sem criar um restaurante.

**Depois do logout na Identidade:**
- O mesmo token foi utilizado novamente.
- A API respondeu HTTP `401`.

**Resultado:** o token que anteriormente era aceito passou a ser recusado após o logout, comprovando a validação online da sessão revogada.

### 3.4. Compatibilidade do token

O payload do token foi decodificado localmente, sem compartilhar ou registrar o token completo.

Valores observados:

- `iss`: `https://identidade-auth-staging.onrender.com`
- `aud`: `delivery-api`

A audiência `delivery-api` corresponde à audiência esperada pela configuração do Catálogo.

**Resultado:** compatibilidade do emissor e da audiência confirmada para o token utilizado no teste.

### 3.5. Alinhamentos com a Equipe 1

A validação funcional acima foi realizada. Entretanto, não temos confirmação registrada nesta rodada sobre:
- A configuração do `VITE_OAUTH_REDIRECT_URI` do front da Identidade apontando para o callback do Catálogo.
- A confirmação pela Equipe 1 dos campos e dados utilizados no cadastro de loja, incluindo categoria, taxa de entrega e tempos estimados.

Esses alinhamentos devem ser confirmados diretamente com a Equipe 1 antes de serem considerados concluídos.

## 4. Integração com o Checkout — Equipe 3

O Catálogo disponibiliza dois contratos públicos para apoiar a finalização de pedidos pelo Checkout.

### 4.1. Endpoints disponibilizados

| Serviço | Endpoint | Finalidade |
|---|---|---|
| Cardápio | `POST /api/produtos/validacao` | Validar existência, disponibilidade, preço atual e vínculo dos produtos ao restaurante. |
| Restaurantes | `GET /api/restaurantes/{id}/funcionamento` | Consultar status do restaurante, abertura atual, horários do dia e pedido mínimo. |

O Catálogo fornece as informações necessárias. A decisão de aceitar ou recusar o pedido pertence ao Checkout.

### 4.2. Campo `pedidoMinimo`

O endpoint de funcionamento disponibiliza o campo `pedidoMinimo`, expresso em centavos.

Esse campo representa o valor mínimo exigido para os itens do pedido, sem incluir a taxa de entrega.

Cabe ao Checkout utilizar essa informação na validação do pedido.

### 4.3. Testes realizados nas APIs publicadas

**Consulta de restaurantes**

Requisição:

`GET https://catalogo-restaurantes.onrender.com/api/restaurantes`

Resultado:
- HTTP 200.
- Restaurante de exemplo Sabor do Sertão, ID 1.
- Dados de localização e informações comerciais retornados.
- Status `ABERTO`.

**Consulta de funcionamento**

Requisição:

`GET https://catalogo-restaurantes.onrender.com/api/restaurantes/1/funcionamento`

Resultado:
- HTTP 200.
- `status: ABERTO`.
- `diaSemana: SEGUNDA`.
- Horários retornados para o dia consultado.
- `pedidoMinimo: 2000`.

**Consulta de produtos**

Requisição:

`GET https://catalogo-cardapio.onrender.com/api/produtos`

Resultado:
- HTTP 200.
- Produto Buchada, ID 1.
- Preço de 2700 centavos.
- Produto disponível.
- Associado ao restaurante 1.

**Validação de produto disponível**

Requisição:

`POST https://catalogo-cardapio.onrender.com/api/produtos/validacao`

Corpo utilizado:

```json
{
  "restauranteId": 1,
  "itens": [
    {
      "itemId": 1,
      "quantidade": 2
    }
  ]
}
```

Resultado:
- HTTP 200.
- Produto existente.
- Produto disponível.
- Preço de 2700 centavos.
- Restaurante associado: ID 1.
- Nome retornado: Buchada.

**Validação de produto pertencente a outro restaurante**

Foi repetida a requisição informando o restaurante 2, mantendo o item 1.

Resultado:
- HTTP 400.
- A API rejeitou a associação incorreta entre o produto e o restaurante.

### 4.4. Testes complementares locais

Foram realizados testes adicionais com Docker Compose e dados de seed.

**Produto indisponível:**
- Produto Pizza Quatro Queijos, ID 3, associado ao restaurante 1.
- A validação retornou `existe=true` e `disponivel=false`.
- Preço retornado: 3290 centavos.

**Restaurante fechado:**
- Restaurante ID 2.
- Consulta de funcionamento retornou `status=FECHADO`.
- `abertoAgora=false`.
- Nenhum horário disponível para o dia consultado.

Esses dois cenários foram validados localmente, não no ambiente publicado.

### 4.5. URLs para integração com a Equipe 3

- Front: https://catalogo-delivery.onrender.com
- Restaurantes: https://catalogo-restaurantes.onrender.com
- Cardápio: https://catalogo-cardapio.onrender.com
- Busca: https://catalogo-busca.onrender.com

Os endpoints e contratos acima estão disponíveis para consulta pelas equipes consumidoras.

**Pendência de comunicação:** a documentação registra as URLs e o campo `pedidoMinimo`, mas não temos confirmação registrada de que a Equipe 3 recebeu formalmente essas informações.

### 4.6. Limite dos testes de integração

As requisições descritas nesta seção foram feitas diretamente às APIs publicadas para verificar o funcionamento dos contratos.

Elas comprovam que os endpoints estão acessíveis e retornam os dados esperados, mas não comprovam que as chamadas foram originadas pelo backend do Checkout da Equipe 3.

A documentação do projeto registra que o Checkout simulado para apresentação não equivale à integração efetiva com o serviço da outra equipe.

## 5. Validação dos logs de integração

Foi utilizada a execução local com Docker Compose para verificar os registros de requisições recebidas pelos serviços.

Os containers de Restaurantes e Cardápio estavam ativos e saudáveis.

### 5.1. Logs do Cardápio

Foi observado o registro:

```text
[Cardápio] Checkout consultou itens [3] do restaurante 1
[Cardápio] <= POST /api/produtos/validacao -> 200 em 57 ms
```

O registro demonstra:
- Identificação da operação de validação.
- Método HTTP.
- Endpoint consumido.
- Status da resposta.
- Tempo de execução.

### 5.2. Logs de Restaurantes

Foi realizada uma chamada manual ao endpoint:

`GET http://localhost:8004/api/restaurantes/1/funcionamento`

O serviço retornou HTTP 200.

Nos logs, foi observado:

```text
[Restaurantes] Checkout consultou o funcionamento do restaurante 1:
status=ABERTO, abertoAgora=false, pedidoMinimo=2000

[Restaurantes] <= GET /api/restaurantes/1/funcionamento
-> 200 em 14 ms (origem: navegador, 172.18.0.1)
```

O registro demonstra que a requisição foi recebida e que o filtro de logs registrou:
- Método: `GET`.
- Rota: `/api/restaurantes/1/funcionamento`.
- Status HTTP: `200`.
- Tempo de resposta: `14 ms`.
- Origem identificada: navegador e IP local.

### 5.3. Conclusão sobre os logs

Os testes locais comprovaram o funcionamento dos registros de requisições recebidas.

Os logs permitem acompanhar o método, a rota, o status, a duração e a origem disponível na requisição.

Como a chamada de funcionamento foi feita manualmente, a origem apareceu como `navegador`. Portanto, não se deve interpretar esse teste como comprovação de uma chamada real originada pelo backend do Checkout.

## 6. Resumo dos resultados

| Integração ou requisito | Resultado |
|---|---|
| Login e SSO com Identidade | Aprovado no ambiente publicado |
| Pré-preenchimento do cadastro de restaurante | Aprovado no ambiente publicado |
| Isolamento de dados entre contas LOJA | Aprovado no ambiente publicado |
| Revogação do token após logout | Aprovado no ambiente publicado |
| Compatibilidade de `iss` e `aud` | Confirmada |
| Consulta pública de restaurantes | Aprovada no ambiente publicado |
| Consulta de funcionamento e `pedidoMinimo` | Aprovada no ambiente publicado |
| Consulta de produtos | Aprovada no ambiente publicado |
| Validação de produto disponível | Aprovada no ambiente publicado |
| Rejeição de produto de outro restaurante | Aprovada no ambiente publicado |
| Produto indisponível | Aprovado localmente |
| Restaurante fechado | Aprovado localmente |
| Registro de requisições nos logs | Aprovado localmente |
| Chamada originada pelo backend real do Checkout | Não comprovada nesta rodada |
| Confirmação formal dos alinhamentos com as equipes | Pendente de confirmação |

## 7. Conclusão

A validação demonstrou o funcionamento do fluxo de autenticação com a Identidade, incluindo o SSO entre aplicações, o pré-preenchimento dos dados da loja, o isolamento entre contas e a revogação de tokens após logout.

Também foram exercitados os contratos públicos destinados ao Checkout no ambiente publicado, incluindo consulta de restaurantes, funcionamento, produtos e validação de itens. Cenários complementares de produto indisponível e restaurante fechado foram testados localmente.

Por fim, os logs locais demonstraram o registro das requisições recebidas pelos serviços, incluindo método, rota, status HTTP, duração e origem disponível.

Permanecem sem comprovação nesta rodada a chamada originada pelo backend real do Checkout no ambiente publicado e a confirmação formal dos alinhamentos de configuração e comunicação com as Equipes 1 e 3.

As evidências devem ser interpretadas conforme o ambiente em que cada teste foi realizado, sem atribuir a produção resultados obtidos apenas localmente.
