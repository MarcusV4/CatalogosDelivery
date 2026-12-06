import type { UseQueryResult } from '@tanstack/react-query';
import { useEffect, useRef, type ReactNode } from 'react';
import { Carregando } from '../../../components/Carregando';
import { Botao } from '../../../components/Botao';
import { EstadoMensagem } from '../../../components/EstadoMensagem';
import type { Pagina } from '../../../services/busca';
import {
  AVISO_SERVICOS_INICIANDO,
  mensagemDeErroDaBusca,
  mensagemDeVazio,
} from '../../../utils/mensagensBusca';
import type { Mensagem } from '../../../utils/mensagensErro';
import { corrigirPagina, textoTotal } from '../../../utils/paginacao';
import { Paginacao } from './Paginacao';

export interface OpcoesNavegacao {
  /** Troca a entrada atual do histórico em vez de criar outra. */
  substituir?: boolean;
}

/** Troca a mensagem de erro e oferece outra busca (ex.: sem os filtros indisponíveis). */
export interface AlternativaAoErro {
  mensagem: Mensagem;
  rotulo: string;
  aoEscolher: () => void;
}

interface ResultadosBuscaProps<T> {
  titulo: string;
  singular: string;
  plural: string;
  consulta: UseQueryResult<Pagina<T>>;
  /** Página da URL, começando em 1. */
  pagina: number;
  aoMudarPagina: (pagina: number, opcoes?: OpcoesNavegacao) => void;
  chave: (item: T) => number;
  renderizar: (item: T) => ReactNode;
  /** Se há filtros aplicados: muda o texto do vazio e mostra "Limpar filtros". */
  comFiltros: boolean;
  aoLimpar: () => void;
  /** Aviso acima da lista (ex.: dados parciais). */
  aviso?: string | null;
  alternativaAoErro?: AlternativaAoErro | null;
}

/**
 * Lista paginada de uma aba. Enquanto a próxima página carrega, a atual continua na tela
 * (esmaecida, `aria-busy`); o total é anunciado num `role="status"`.
 */
export function ResultadosBusca<T>({
  titulo,
  singular,
  plural,
  consulta,
  pagina,
  aoMudarPagina,
  chave,
  renderizar,
  comFiltros,
  aoLimpar,
  aviso,
  alternativaAoErro,
}: ResultadosBuscaProps<T>) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const { data, error, failureCount, isFetching, isPending, isError, isPlaceholderData, refetch } =
    consulta;
  const atualizando = isPlaceholderData;
  /** Já falhou e está tentando de novo: provavelmente um serviço acordando (issue #95). */
  const iniciando = isFetching && failureCount > 0;
  const paginaCorrigida = data && !atualizando ? corrigirPagina(pagina, data.totalPaginas) : null;

  useEffect(() => {
    if (paginaCorrigida !== null) {
      aoMudarPagina(paginaCorrigida, { substituir: true });
    }
  }, [paginaCorrigida, aoMudarPagina]);

  const mudarPagina = (nova: number) => {
    aoMudarPagina(nova);
    tituloRef.current?.focus();
  };

  // Com resultados na tela (página anterior ou cache), o aviso de "iniciando" fica no status e a
  // lista continua visível; sem resultados, quem mostra o aviso é o Carregando.
  const status = isError
    ? ''
    : iniciando && data
      ? AVISO_SERVICOS_INICIANDO
      : atualizando
        ? 'Atualizando resultados…'
        : data
          ? textoTotal(data.totalElementos, singular, plural)
          : '';

  const botaoLimpar = comFiltros ? (
    <Botao variante="contorno" onClick={aoLimpar}>
      Limpar filtros
    </Botao>
  ) : null;

  let conteudo: ReactNode;
  if (isPending || paginaCorrigida !== null) {
    conteudo = (
      <Carregando mensagem={iniciando ? AVISO_SERVICOS_INICIANDO : `Buscando ${plural}…`} />
    );
  } else if (isError) {
    const { titulo: tituloErro, descricao } =
      alternativaAoErro?.mensagem ?? mensagemDeErroDaBusca(error);
    const escolherAlternativa = () => {
      alternativaAoErro?.aoEscolher();
      tituloRef.current?.focus(); // o botão some: o foco não pode se perder
    };
    conteudo = (
      <EstadoMensagem
        tipo="erro"
        titulo={tituloErro}
        descricao={descricao}
        onTentarDeNovo={() => void refetch()}
        acoes={
          <>
            {alternativaAoErro ? (
              <Botao variante="contorno" onClick={escolherAlternativa}>
                {alternativaAoErro.rotulo}
              </Botao>
            ) : null}
            {botaoLimpar}
          </>
        }
      />
    );
  } else if (data.conteudo.length === 0) {
    const { titulo: tituloVazio, descricao } = mensagemDeVazio(singular, comFiltros);
    conteudo = (
      <EstadoMensagem tipo="vazio" titulo={tituloVazio} descricao={descricao} acoes={botaoLimpar} />
    );
  } else {
    conteudo = (
      <>
        {aviso ? <p className="aviso">{aviso}</p> : null}
        <ul className={`resultados__grade${atualizando ? ' resultados__grade--atualizando' : ''}`}>
          {data.conteudo.map((item) => (
            <li key={chave(item)}>{renderizar(item)}</li>
          ))}
        </ul>
        <Paginacao pagina={pagina} totalPaginas={data.totalPaginas} aoMudar={mudarPagina} />
      </>
    );
  }

  return (
    <section className="resultados" aria-labelledby="resultados-titulo" aria-busy={atualizando}>
      <div className="resultados__topo">
        <h2 id="resultados-titulo" ref={tituloRef} tabIndex={-1}>
          {titulo}
        </h2>
        <p className="mudo pequeno" role="status">
          {status}
        </p>
      </div>
      {conteudo}
    </section>
  );
}
