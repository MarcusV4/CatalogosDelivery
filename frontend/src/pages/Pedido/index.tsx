import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Botao } from '../../components/Botao';
import { Carregando } from '../../components/Carregando';
import { EstadoMensagem } from '../../components/EstadoMensagem';
import { useAutenticacao } from '../../hooks/useAutenticacao';
import { useRestaurante } from '../../hooks/useRestaurante';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { buscarPedido, chavesCheckout, type PedidoCheckout } from '../../services/checkout';
import { ApiError } from '../../services/http';
import { caminhos } from '../../utils/caminhos';
import { lerIdDaRota } from '../../utils/identificador';
import { mensagemAoCarregar, mensagemDoErro } from '../../utils/mensagensErro';
import {
  dataDoPedido,
  ehIdDePedido,
  rotuloDoMetodo,
  rotuloDoStatusDoPedido,
} from '../../utils/pedido';
import { formatarPreco } from '../../utils/preco';
import { NaoEncontrada } from '../NaoEncontrada';
import '../../components/Botao/styles.css';
import './styles.css';

const TITULO_NAO_ENCONTRADO = 'Pedido não encontrado';

/** Rota `/pedido/:id`: status e total do pedido, consultados no Checkout. */
export function PaginaPedido() {
  const id = useParams().id;
  if (!ehIdDePedido(id)) {
    return (
      <NaoEncontrada
        titulo={TITULO_NAO_ENCONTRADO}
        descricao="O endereço do pedido está incorreto."
      />
    );
  }
  return <ConteudoPedido key={id} id={id.toLowerCase()} />;
}

function ConteudoPedido({ id }: { id: string }) {
  const { sessao } = useAutenticacao();
  const localizacao = useLocation();
  const navegar = useNavigate();
  const pedido = useQuery({
    queryKey: chavesCheckout.pedido(id),
    queryFn: ({ signal }) => buscarPedido(id, signal),
    enabled: sessao !== null,
    meta: { silenciarErro: true },
  });
  const naoEncontrado = pedido.error instanceof ApiError && pedido.error.ehNaoEncontrado;
  useTituloPagina(naoEncontrado ? TITULO_NAO_ENCONTRADO : 'Pedido');

  if (!sessao) {
    // A sessão fica só na memória: depois de recarregar a página, é preciso entrar de novo.
    return (
      <EstadoMensagem
        tipo="vazio"
        titulo="Entre para ver o pedido."
        descricao="O pedido só aparece para a conta de cliente que o fez."
        acoes={
          <Botao onClick={() => navegar('/login', { state: { returnTo: localizacao.pathname } })}>
            Entrar
          </Botao>
        }
      />
    );
  }
  if (pedido.isPending) {
    return <Carregando mensagem="Carregando pedido…" />;
  }
  if (naoEncontrado) {
    return (
      <NaoEncontrada
        titulo={TITULO_NAO_ENCONTRADO}
        descricao="Os pedidos de demonstração somem quando o Checkout simulado reinicia."
      />
    );
  }
  if (pedido.isError) {
    const erroDoCliente = pedido.error instanceof ApiError && pedido.error.ehErroDoCliente;
    return (
      <EstadoMensagem
        tipo="erro"
        titulo="Não foi possível abrir o pedido."
        descricao={
          erroDoCliente
            ? mensagemDoErro(pedido.error)
            : mensagemAoCarregar(pedido.error, 'O pedido')
        }
        onTentarDeNovo={erroDoCliente ? undefined : () => void pedido.refetch()}
      />
    );
  }
  return <ResumoPedido pedido={pedido.data} />;
}

function ResumoPedido({ pedido }: { pedido: PedidoCheckout }) {
  const idRestaurante = lerIdDaRota(pedido.restaurante_id);
  const data = dataDoPedido(pedido.criado_em);
  const taxa = pedido.taxa_entrega_centavos;

  return (
    <article className="pedido" aria-labelledby="pedido-titulo">
      <header className="cartao pedido__topo">
        <p className="pedido__status">{rotuloDoStatusDoPedido(pedido.status)}</p>
        <h1 id="pedido-titulo">Pedido recebido</h1>
        <p className="mudo">
          Pedido {pedido.id.slice(0, 8)}
          {data ? ` · ${data}` : null}
        </p>
        {idRestaurante ? <NomeDoRestaurante id={idRestaurante} /> : null}
      </header>

      {pedido.itens && pedido.itens.length > 0 ? (
        <section className="cartao" aria-labelledby="pedido-itens">
          <h2 id="pedido-itens">Itens</h2>
          <ul className="pedido__itens">
            {pedido.itens.map((item) => (
              <li key={item.idItem}>
                <span>
                  {item.quantidade}× {item.nomeProduto}
                </span>
                <span>{formatarPreco(item.precoUnitarioCentavos * item.quantidade)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="cartao" aria-labelledby="pedido-resumo">
        <h2 id="pedido-resumo">Resumo</h2>
        <dl className="pedido__resumo">
          {pedido.subtotal_centavos !== undefined ? (
            <div>
              <dt>Subtotal</dt>
              <dd>{formatarPreco(pedido.subtotal_centavos)}</dd>
            </div>
          ) : null}
          {pedido.desconto_centavos ? (
            <div>
              <dt>Desconto{pedido.codigo_cupom ? ` (${pedido.codigo_cupom})` : ''}</dt>
              <dd>− {formatarPreco(pedido.desconto_centavos)}</dd>
            </div>
          ) : null}
          {taxa !== undefined ? (
            <div>
              <dt>Taxa de entrega</dt>
              <dd>{taxa === 0 ? 'Grátis' : formatarPreco(taxa)}</dd>
            </div>
          ) : null}
          <div className="pedido__total">
            <dt>Total</dt>
            <dd>{formatarPreco(pedido.valor_total_centavos)}</dd>
          </div>
          {pedido.metodo ? (
            <div>
              <dt>Pagamento</dt>
              <dd>{rotuloDoMetodo(pedido.metodo)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <p className="aviso">
        O pagamento é processado à parte, pelo Financeiro. Enquanto ele não confirmar, o pedido fica
        aguardando pagamento.
      </p>
      <Link to="/" className="botao botao--contorno pedido__voltar">
        Voltar aos restaurantes
      </Link>
    </article>
  );
}

/** Nome do restaurante, com link; enquanto carrega ou se Restaurantes falhar, nada aparece. */
function NomeDoRestaurante({ id }: { id: number }) {
  const restaurante = useRestaurante(id);
  if (!restaurante.data) return null;
  return (
    <p>
      Restaurante <Link to={caminhos.restaurante(id)}>{restaurante.data.restauranteNome}</Link>
    </p>
  );
}
