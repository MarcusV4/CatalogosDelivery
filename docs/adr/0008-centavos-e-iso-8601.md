# ADR 0008: Valores monetários em centavos (`Long`) e datas em ISO 8601

- **Status:** Aceita
- **Data:** 2026-11-17

## Contexto

O documento da turma define dois padrões de contrato que todas as equipes seguem:

- dinheiro trafega como inteiro em centavos (`2590` = R$ 25,90);
- datas em ISO 8601 (`2026-08-24T14:30:00Z`).

O código não seguia nenhum dos dois: `Produto.preco` era `BigDecimal`, `Restaurante.taxaEntrega`
e `Adicional.preco` eram `float` (com erro de arredondamento), e as datas não tinham formato nem
fuso definidos. O Checkout soma os preços que devolvemos; qualquer diferença de formato vira
erro de valor no pedido.

## Decisão

**Dinheiro:** `preco` (produto, adicional, busca e validação do Checkout), `taxaEntrega` e
`pedidoMinimo` são `Long` em centavos, no Java, no JSON e no banco (`bigint`). Os nomes dos campos
não mudaram; o Swagger diz que são centavos. Valores negativos ou decimais são recusados com 400
(`spring.jackson.deserialization.accept-float-as-int=false`). O front converte o que a pessoa
digita em reais para centavos sem ponto flutuante e formata na exibição (`formatarPreco`).

**Datas:**

- instantes (como `excluidoEm`) em UTC com `Z`; o relógio do Restaurantes (`Clock.systemUTC()`),
  o Jackson (`spring.jackson.time-zone=UTC`) e o Hibernate (`hibernate.jdbc.time_zone=UTC`) usam
  UTC, seja qual for o fuso da máquina;
- horários de funcionamento como `HH:mm:ss`, interpretados na hora local de `America/Recife`
  (fuso usado no cálculo de `abertoAgora`);
- dias da semana pelo enum `DiaSemana` (`DOMINGO` a `SABADO`), sempre na ordem da semana.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Somas exatas em qualquer linguagem, sem arredondamento | O JSON fica menos legível para quem testa pelo Postman (`2590` em vez de `25.90`), e toda tela precisa converter |
| Mesmo contrato das outras equipes: o Checkout usa o `preco` direto | A mudança quebrou bancos existentes: o Cardápio converteu por Flyway (`V2__preco_produto_em_centavos.sql`), mas o Restaurantes, que na época ainda não tinha Flyway, precisou de um script manual (`docs/migrations/issue-23-restaurantes-centavos.sql`). Subir a versão nova sem converter mistura reais e centavos sem como separar |
| Datas comparáveis e sem ambiguidade; `abertoAgora` não depende do fuso do servidor | Horários que cruzam a meia-noite não são aceitos (um intervalo só pode ir até 23:59:59) |

## Referências

- README, seções "Valores monetários" e "Datas e horários"
- `frontend/src/utils/preco.ts` e `precoEntrada.ts`
- `restaurantes-service/.../RestauranteTimeConfig.java`
