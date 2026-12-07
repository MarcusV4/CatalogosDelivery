import { ImagemComFallback } from '../../../components/ImagemComFallback';
import { SeletorQuantidade } from '../../../components/SeletorQuantidade';
import { useSacola } from '../../../hooks/useSacola';
import type { Produto } from '../../../services/cardapio';
import type { Restaurante } from '../../../services/restaurantes';
import { formatarPreco } from '../../../utils/preco';
import { quantidadeDoProduto } from '../../../utils/sacola';

interface CartaoProdutoProps {
  produto: Produto;
  restaurante: Restaurante;
  /** Id do aviso de restaurante fechado, que explica por que "Adicionar" está bloqueado. */
  idAvisoFechado?: string;
  /** Chamado quando o item entra na sacola, para a página mostrar o aviso. */
  onAdicionado?: (nome: string) => void;
}

/**
 * Item do cardápio. Indisponível: esmaecido, `aria-disabled` e o texto "Indisponível no momento".
 * "Adicionar" põe uma unidade na sacola; depois, a quantidade muda com − e +. Item indisponível
 * ou restaurante fechado (`abertoAgora`) bloqueiam a compra.
 */
export function CartaoProduto({
  produto,
  restaurante,
  idAvisoFechado,
  onAdicionado,
}: CartaoProdutoProps) {
  const { nome, descricao, preco, disponivel, urlImagem } = produto;
  const { sacola, adicionar, alterarQuantidade } = useSacola();
  const quantidade = quantidadeDoProduto(sacola, restaurante.restauranteId, produto.id);
  const fechado = !restaurante.abertoAgora;
  const bloqueado = !disponivel || fechado;

  return (
    <article
      className={`item${disponivel ? '' : ' item--indisponivel'}`}
      aria-disabled={disponivel ? undefined : true}
    >
      <div className="item__texto">
        <h3 className="item__nome">{nome}</h3>
        {descricao?.trim() ? <p className="item__desc">{descricao}</p> : null}
        <p className="item__preco">{formatarPreco(preco)}</p>
        {disponivel ? null : <p className="item__tag">Indisponível no momento</p>}
        {quantidade > 0 && !bloqueado ? (
          <SeletorQuantidade
            nome={nome}
            quantidade={quantidade}
            onAlterar={(nova) => alterarQuantidade(produto.id, nova)}
            className="item__acoes"
          />
        ) : (
          <button
            type="button"
            className="item__adicionar item__acoes"
            aria-label={`Adicionar ${nome} à sacola`}
            disabled={bloqueado}
            aria-describedby={fechado && disponivel ? idAvisoFechado : undefined}
            onClick={() => {
              if (adicionar(restaurante, produto)) onAdicionado?.(nome);
            }}
          >
            Adicionar
          </button>
        )}
      </div>
      <ImagemComFallback
        src={urlImagem}
        alt={`Foto de ${nome}`}
        className="item__imagem"
        fallback={
          <span className="item__imagem item__imagem--vazia" aria-hidden="true">
            {nome.charAt(0).toUpperCase()}
          </span>
        }
      />
    </article>
  );
}
