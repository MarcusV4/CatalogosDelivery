# ADR 0007: Divisão de dados com o Perfis, ligados pelo `ownerUserId`

- **Status:** Aceita
- **Data:** 2026-11-27 (acordo com a Equipe 1); pedido mínimo em 2026-11-28

## Contexto

O serviço de Perfis, da Identidade (Equipe 1), também tinha uma `Loja` com dados parecidos com os
do nosso restaurante: nome, endereço, telefone e valor mínimo do pedido. Com o mesmo dado nos dois
lados, cada equipe poderia mostrar um valor diferente e ninguém saberia qual vale.

Antes da integração, o Catálogo tinha uma entidade `Dono`, com nome, e-mail e CPF, e o
cadastro de restaurante recebia `ownerUserId` no corpo da requisição.

## Decisão

Acordado com a Equipe 1 em 27/11/2026:

| Dado | Fonte oficial |
|---|---|
| Conta e empresa: razão social, CNPJ, e-mail, status da conta | Perfis (Identidade) |
| Dados comerciais: nome de exibição, descrição, imagem, categoria, endereço e telefone do restaurante, taxa, pedido mínimo, tempos, horários, status de funcionamento e cardápio | Catálogo |

- O único elo entre os dois é o `ownerUserId` do restaurante, igual ao `sub` do access token
  (UUID da conta). O Catálogo não copia nome, e-mail nem CPF.
- O `ownerUserId` vem sempre do token validado, nunca do corpo nem da URL.
- Uma conta pode ter vários restaurantes.
- O Catálogo não lê a `Loja` do Perfis, e o cliente encontra restaurantes pela nossa Busca.
- O pedido mínimo passou a ser só do Catálogo: o Perfis deixou de guardar esse valor.
- O Cardápio não guarda o dono: antes de cada escrita, consulta o restaurante e compara
  `token.sub == restaurante.ownerUserId`.

## Trade-offs

| Ganhamos | Em troca de |
|---|---|
| Cada dado tem um dono claro, e nenhuma equipe precisa sincronizar com a outra | A loja informa endereço e telefone duas vezes: os da empresa no Perfis e os do restaurante no Catálogo. |
| A Identidade não precisa saber quais restaurantes existem, e autorizar é comparar dois UUIDs | Se a conta for desativada na Identidade, os restaurantes dela continuam no catálogo até alguém mudar o status; o Catálogo só descobre na próxima escrita (o token deixa de valer) |
| Menos dado pessoal espalhado, e ninguém cadastra restaurante em nome de outra conta | Bancos antigos tinham `ownerUserId` numérico: a migração `V2__owner_user_id_uuid.sql` converte a coluna, mas o UUID da dona real precisa ser preenchido à mão |

## Referências

- README, seções "Autenticação (Identidade)" e "Propriedade dos Restaurantes"
- `restaurantes-service/src/main/resources/db/migration/V2__owner_user_id_uuid.sql` e `V3__pedido_minimo.sql`
- `cardapio-service/.../services/AutorizacaoRestauranteService.java`
