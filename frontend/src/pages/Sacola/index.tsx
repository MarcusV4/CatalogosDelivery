import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Botao } from '../../components/Botao';
import { SeletorQuantidade } from '../../components/SeletorQuantidade';
import { useAutenticacao } from '../../hooks/useAutenticacao';
import { useRestaurante } from '../../hooks/useRestaurante';
import { useSacola } from '../../hooks/useSacola';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { chavesCheckout, finalizarPedido, sincronizarCarrinho } from '../../services/checkout';
import { ehContaDeCliente, type SessaoOAuth } from '../../services/oauth';
import { caminhos } from '../../utils/caminhos';
import { mensagemDoErro } from '../../utils/mensagensErro';
import { formatarPreco } from '../../utils/preco';
import {
  faltaParaOMinimo,
  normalizarCupom,
  restauranteDaSacola,
  subtotalCentavos,
  totalDoPedido,
  type Sacola,
} from '../../utils/sacola';
import '../../components/Botao/styles.css';
import './styles.css';

/** Rota `/sacola`: itens, cupom, resumo com a taxa de entrega e "Finalizar pedido". */
export function PaginaSacola() {
  useTituloPagina('Sacola');
  const { sacola } = useSacola();

  if (!sacola) {
    return (
      <section className="cartao sacola-vazia" aria-labelledby="sacola-titulo">
        <h1 id="sacola-titulo">Sua sacola está vazia</h1>
        <p className="mudo">Escolha um restaurante e adicione itens do cardápio.</p>
        <Link to="/" className="botao botao--principal">
          Ver restaurantes
        </Link>
      </section>
    );
  }
  return <ConteudoSacola sacola={sacola} />;
}

function ConteudoSacola({ sacola }: { sacola: Sacola }) {
  const { sessao } = useAutenticacao();
  const { alterarQuantidade, remover, esvaziar } = useSacola();
  // Taxa e mínimo atualizados quando Restaurantes responde; até lá, os guardados na sacola.
  const restaurante = useRestaurante(sacola.restaurante.id);
  const dadosRestaurante = restaurante.data
    ? restauranteDaSacola(restaurante.data)
    : sacola.restaurante;
  const cliente = ehContaDeCliente(sessao);

  const subtotal = subtotalCentavos(sacola);
  const falta = faltaParaOMinimo(subtotal, dadosRestaurante.pedidoMinimoCentavos);
  const desconto = useDescontoDoCupom(sacola, cliente ? sessao : null);

  return (
    <article className="sacola" aria-labelledby="sacola-titulo">
      <header className="sacola__topo">
        <h1 id="sacola-titulo">Sacola</h1>
        <p className="mudo">
          Pedido em{' '}
          <Link to={caminhos.restaurante(dadosRestaurante.id)}>{dadosRestaurante.nome}</Link>
        </p>
      </header>

      {restaurante.data && !restaurante.data.abertoAgora ? (
        <p className="aviso">
          O restaurante está fechado agora. O pedido só pode ser finalizado quando ele abrir.
        </p>
      ) : null}

      <section className="cartao" aria-labelledby="sacola-itens">
        <h2 id="sacola-itens" className="sr">
          Itens
        </h2>
        <ul className="sacola__itens">
          {sacola.itens.map((item) => (
            <li key={item.idProduto} className="sacola__item">
              <div className="sacola__item-texto">
                <p className="sacola__item-nome">{item.nome}</p>
                <p className="mudo pequeno">{formatarPreco(item.precoCentavos)} cada</p>
              </div>
              <SeletorQuantidade
                nome={item.nome}
                quantidade={item.quantidade}
                onAlterar={(quantidade) => alterarQuantidade(item.idProduto, quantidade)}
              />
              <p className="sacola__item-total">
                {formatarPreco(item.precoCentavos * item.quantidade)}
              </p>
              <button
                type="button"
                className="sacola__remover"
                aria-label={`Remover ${item.nome}`}
                onClick={() => remover(item.idProduto)}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
        <div className="sacola__acoes-itens">
          <Link to={caminhos.restaurante(dadosRestaurante.id)}>Adicionar mais itens</Link>
          <button
            type="button"
            className="sacola__remover"
            onClick={() => {
              if (window.confirm('Esvaziar a sacola?')) esvaziar();
            }}
          >
            Esvaziar sacola
          </button>
        </div>
      </section>

      <CampoCupom sacola={sacola} sessao={sessao} />

      <section className="cartao sacola__resumo" aria-labelledby="sacola-resumo">
        <h2 id="sacola-resumo">Resumo</h2>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{formatarPreco(subtotal)}</dd>
          </div>
          {sacola.cupom ? (
            <div>
              <dt>Desconto ({sacola.cupom})</dt>
              <dd>
                {desconto.valor === null ? (
                  <span className="mudo">{textoDoDescontoPendente(desconto)}</span>
                ) : (
                  `− ${formatarPreco(desconto.valor)}`
                )}
              </dd>
            </div>
          ) : null}
          <div>
            <dt>Taxa de entrega</dt>
            <dd>
              {dadosRestaurante.taxaEntregaCentavos === 0
                ? 'Grátis'
                : formatarPreco(dadosRestaurante.taxaEntregaCentavos)}
            </dd>
          </div>
          <div className="sacola__total">
            <dt>Total</dt>
            <dd>
              {desconto.carregando && desconto.valor === null
                ? 'Calculando…'
                : formatarPreco(
                    totalDoPedido(
                      subtotal,
                      desconto.valor ?? 0,
                      dadosRestaurante.taxaEntregaCentavos,
                    ),
                  )}
            </dd>
          </div>
        </dl>
        {desconto.erro ? (
          <p className="sacola__erro" role="alert">
            Não foi possível calcular o desconto: {desconto.erro}{' '}
            <button type="button" className="sacola__link" onClick={desconto.tentarDeNovo}>
              Tentar de novo
            </button>
          </p>
        ) : null}
        {falta > 0 && dadosRestaurante.pedidoMinimoCentavos !== null ? (
          <p className="aviso">
            O pedido mínimo deste restaurante é de{' '}
            {formatarPreco(dadosRestaurante.pedidoMinimoCentavos)}. Faltam {formatarPreco(falta)} em
            itens.
          </p>
        ) : null}
        <Finalizar sacola={sacola} sessao={sessao} aguardando={desconto.carregando} />
      </section>
    </article>
  );
}

interface DescontoDoCupom {
  /** Há cupom e uma conta de cliente para o Checkout calcular o desconto. */
  ativo: boolean;
  /** Desconto calculado pelo Checkout; `null` sem cupom, sem login, enquanto calcula ou com erro. */
  valor: number | null;
  carregando: boolean;
  erro: string | null;
  tentarDeNovo: () => void;
}

/**
 * O desconto é do Checkout (o front não conhece as regras dos cupons): com um cupom aplicado,
 * cada mudança na sacola sincroniza o carrinho de novo e usa o desconto que ele devolver.
 */
function useDescontoDoCupom(sacola: Sacola, sessao: SessaoOAuth | null): DescontoDoCupom {
  const ativo = sessao !== null && sacola.cupom !== null;
  const carrinho = useQuery({
    queryKey: chavesCheckout.carrinho(sessao?.usuarioId ?? '', sacola),
    queryFn: ({ signal }) => sincronizarCarrinho(sacola, signal),
    enabled: ativo,
    // Grava no Checkout: não repete sozinha e só refaz quando a sacola muda.
    staleTime: Infinity,
    retry: false,
    meta: { silenciarErro: true },
  });
  return {
    ativo,
    valor: ativo && carrinho.isSuccess ? carrinho.data.descontoCentavos : null,
    carregando: ativo && carrinho.isFetching,
    erro: ativo && carrinho.isError ? mensagemDoErro(carrinho.error, 'O Checkout') : null,
    tentarDeNovo: () => void carrinho.refetch(),
  };
}

function textoDoDescontoPendente(desconto: DescontoDoCupom): string {
  if (!desconto.ativo) return 'Calculado ao entrar';
  return desconto.carregando ? 'Calculando…' : '—';
}

function CampoCupom({ sacola, sessao }: { sacola: Sacola; sessao: SessaoOAuth | null }) {
  const { definirCupom } = useSacola();
  const clienteDaConsulta = useQueryClient();
  const [codigo, setCodigo] = useState('');

  const aplicar = useMutation({
    mutationFn: (comCupom: Sacola) => sincronizarCarrinho(comCupom),
    meta: { silenciarErro: true },
    onSuccess: (carrinho, comCupom) => {
      // O desconto já veio nesta resposta: a consulta da nova sacola não precisa ir ao Checkout.
      clienteDaConsulta.setQueryData(
        chavesCheckout.carrinho(sessao?.usuarioId ?? '', comCupom),
        carrinho,
      );
      definirCupom(comCupom.cupom);
      setCodigo('');
    },
  });

  if (sacola.cupom) {
    return (
      <section className="cartao sacola__cupom" aria-labelledby="sacola-cupom">
        <h2 id="sacola-cupom">Cupom</h2>
        <p>
          Cupom <strong>{sacola.cupom}</strong> aplicado.{' '}
          <button type="button" className="sacola__link" onClick={() => definirCupom(null)}>
            Remover cupom
          </button>
        </p>
      </section>
    );
  }

  if (!ehContaDeCliente(sessao)) {
    return null;
  }

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const normalizado = normalizarCupom(codigo);
    if (normalizado) aplicar.mutate({ ...sacola, cupom: normalizado });
  };

  return (
    <section className="cartao sacola__cupom" aria-labelledby="sacola-cupom">
      <h2 id="sacola-cupom">Cupom</h2>
      <form className="sacola__cupom-form" onSubmit={enviar}>
        <div className="campo">
          <label htmlFor="sacola-cupom-codigo">Código do cupom</label>
          <input
            id="sacola-cupom-codigo"
            value={codigo}
            autoComplete="off"
            onChange={(evento) => {
              setCodigo(evento.target.value);
              aplicar.reset();
            }}
            aria-describedby={aplicar.isError ? 'sacola-cupom-erro' : undefined}
          />
        </div>
        <Botao
          type="submit"
          variante="contorno"
          disabled={aplicar.isPending || !normalizarCupom(codigo)}
        >
          {aplicar.isPending ? 'Aplicando…' : 'Aplicar'}
        </Botao>
      </form>
      {aplicar.isError ? (
        <p id="sacola-cupom-erro" className="sacola__erro" role="alert">
          {mensagemDoErro(aplicar.error, 'O Checkout')}
        </p>
      ) : null}
    </section>
  );
}

interface FinalizarProps {
  sacola: Sacola;
  sessao: SessaoOAuth | null;
  /** O desconto ainda está sendo calculado: finalizar agora disputaria o mesmo carrinho. */
  aguardando: boolean;
}

/** Sem login, leva ao login e volta para a sacola; só conta `CLIENTE` finaliza. */
function Finalizar({ sacola, sessao, aguardando }: FinalizarProps) {
  const navegar = useNavigate();
  const { esvaziar } = useSacola();

  const finalizar = useMutation({
    mutationFn: () => finalizarPedido(sacola),
    meta: { silenciarErro: true },
    onSuccess: (pedido) => {
      void navegar(caminhos.pedido(pedido.pedidoId));
      esvaziar();
    },
  });

  if (!sessao) {
    return (
      <div className="sacola__finalizar">
        <p className="mudo pequeno">Entre com sua conta de cliente para usar cupom e finalizar.</p>
        <Botao
          larguraTotal
          onClick={() => navegar('/login', { state: { returnTo: caminhos.sacola } })}
        >
          Entrar para finalizar
        </Botao>
      </div>
    );
  }

  if (!ehContaDeCliente(sessao)) {
    return (
      <p className="aviso">
        Só contas de cliente fazem pedidos. Saia e entre com uma conta de cliente para finalizar.
      </p>
    );
  }

  return (
    <div className="sacola__finalizar">
      {finalizar.isError ? (
        <p className="sacola__erro" role="alert">
          {mensagemDoErro(finalizar.error, 'O fechamento do pedido')}
        </p>
      ) : null}
      <Botao
        larguraTotal
        disabled={finalizar.isPending || aguardando}
        onClick={() => finalizar.mutate()}
      >
        {finalizar.isPending ? 'Finalizando…' : 'Finalizar pedido'}
      </Botao>
      <p className="mudo pequeno">
        Pagamento por Pix. O pedido fica aguardando o pagamento, que é processado à parte.
      </p>
    </div>
  );
}
