import { buscarSugestaoRestaurante } from '../../services/perfis';
import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao } from '../../components/Botao';
import { Carregando } from '../../components/Carregando';
import { EstadoMensagem } from '../../components/EstadoMensagem';
import { useAutenticacao } from '../../hooks/useAutenticacao';
import { useNotificacao } from '../../hooks/useNotificacao';
import { useRestaurantesAdmin } from '../../hooks/useRestaurantesAdmin';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import {
  type Restaurante,
  type StatusRestaurante,
  type HorarioFuncionamento,
  type DadosRestaurante,
  chavesRestaurantes,
  listarHorariosGerenciamento,
  substituirHorarios,
} from '../../services/restaurantes';
import { mensagemDoErro, mensagemDoErroAoSalvar } from '../../utils/mensagensErro';
import { ROTULOS_CATEGORIA_RESTAURANTE, ROTULOS_STATUS_RESTAURANTE } from '../../utils/rotulos';
import { FormularioHorarios } from './FormularioHorarios';
import { FormularioRestaurante } from './FormularioRestaurante';
import './styles.css';

const STATUS_OPERACIONAIS = ['ABERTO', 'FECHADO'] as const;

/** Painel da conta LOJA para cadastrar e administrar seus restaurantes. */
export function PainelRestaurantes() {
  useTituloPagina('Meus restaurantes');
  const { sessao } = useAutenticacao();
  const usuarioId = lerUsuarioId(sessao?.usuarioId);
  const [mostrarCadastro, setMostrarCadastro] = useState(false);
  const [restauranteEditando, setRestauranteEditando] = useState<Restaurante | null>(null);
  const [horariosDoRestaurante, setHorariosDoRestaurante] = useState<Restaurante | null>(null);
  const [errosStatus, setErrosStatus] = useState<Record<number, string>>({});

  if (usuarioId === null) {
    return (
      <section className="painel-restaurantes">
        <EstadoMensagem
          tipo="erro"
          titulo="Não foi possível carregar seus restaurantes."
          descricao="O token da sua conta não traz um identificador válido. Entre novamente."
        />
      </section>
    );
  }

  return (
    <ConteudoPainel
      usuarioId={usuarioId}
      mostrarCadastro={mostrarCadastro}
      setMostrarCadastro={setMostrarCadastro}
      restauranteEditando={restauranteEditando}
      setRestauranteEditando={setRestauranteEditando}
      horariosDoRestaurante={horariosDoRestaurante}
      setHorariosDoRestaurante={setHorariosDoRestaurante}
      errosStatus={errosStatus}
      setErrosStatus={setErrosStatus}
    />
  );
}

function ConteudoPainel({
  usuarioId,
  mostrarCadastro,
  setMostrarCadastro,
  restauranteEditando,
  setRestauranteEditando,
  horariosDoRestaurante,
  setHorariosDoRestaurante,
  errosStatus,
  setErrosStatus,
}: {
  usuarioId: string;
  mostrarCadastro: boolean;
  setMostrarCadastro: (mostrar: boolean) => void;
  restauranteEditando: Restaurante | null;
  setRestauranteEditando: (restaurante: Restaurante | null) => void;
  horariosDoRestaurante: Restaurante | null;
  setHorariosDoRestaurante: (restaurante: Restaurante | null) => void;
  errosStatus: Record<number, string>;
  setErrosStatus: Dispatch<SetStateAction<Record<number, string>>>;
}) {
  const { restaurantes, criar, atualizar, status, excluir } = useRestaurantesAdmin(usuarioId);
  const salvandoDados = criar.isPending || atualizar.isPending;

  const [sugestaoRestaurante, setSugestaoRestaurante] = useState<
    Partial<DadosRestaurante> | undefined
  >(undefined);

  const [carregandoSugestao, setCarregandoSugestao] = useState(false);

  const consultaPerfisEmAndamento = useRef(false);
  const abortControllerPerfis = useRef<AbortController | null>(null);

  if (restaurantes.isPending) return <Carregando mensagem="Carregando seus restaurantes…" />;
  if (restaurantes.isLoadingError) {
    return (
      <section className="painel-restaurantes">
        <EstadoMensagem
          tipo="erro"
          titulo="Não foi possível carregar seus restaurantes."
          descricao={mensagemDoErro(restaurantes.error, 'A lista de restaurantes')}
          onTentarDeNovo={() => void restaurantes.refetch()}
        />
      </section>
    );
  }

  const itens = restaurantes.data ?? [];
  // Abrir ou fechar um formulário descarta o erro da API de um envio anterior.
  const abrirCadastro = async () => {
    if (consultaPerfisEmAndamento.current) return;

    consultaPerfisEmAndamento.current = true;

    const controller = new AbortController();
    abortControllerPerfis.current = controller;

    setRestauranteEditando(null);
    criar.reset();
    setSugestaoRestaurante(undefined);
    setCarregandoSugestao(true);

    try {
      const sugestao = await buscarSugestaoRestaurante(usuarioId, controller.signal);

      // se o usuario cancelou nao abre o formulario.
      if (controller.signal.aborted) return;

      setSugestaoRestaurante(sugestao ?? undefined);
      setMostrarCadastro(true);
    } finally {
      // só libera os controles se esta ainda for a consulta atual.
      if (abortControllerPerfis.current === controller) {
        abortControllerPerfis.current = null;
        consultaPerfisEmAndamento.current = false;
        setCarregandoSugestao(false);
      }
    }
  };
  const fecharCadastro = () => {
    abortControllerPerfis.current?.abort();
    abortControllerPerfis.current = null;
    consultaPerfisEmAndamento.current = false;

    setCarregandoSugestao(false);
    setSugestaoRestaurante(undefined);
    criar.reset();
    setMostrarCadastro(false);
  };
  const abrirEdicao = (restaurante: Restaurante) => {
    setMostrarCadastro(false);
    setHorariosDoRestaurante(null);
    atualizar.reset();
    setRestauranteEditando(restaurante);
  };
  const fecharEdicao = () => {
    atualizar.reset();
    setRestauranteEditando(null);
  };
  const salvarCadastro = (dados: Parameters<typeof criar.mutate>[0]) => {
    criar.mutate(dados, {
      onSuccess: () => {
        setMostrarCadastro(false);
        setRestauranteEditando(null);
      },
    });
  };
  const salvarEdicao = (dados: Parameters<typeof atualizar.mutate>[0]['dados']) => {
    if (!restauranteEditando) return;
    atualizar.mutate(
      { id: restauranteEditando.restauranteId, dados },
      { onSuccess: () => setRestauranteEditando(null) },
    );
  };

  const solicitarExclusao = (restaurante: Restaurante) => {
    const { restauranteId, restauranteNome } = restaurante;
    if (
      !window.confirm(
        `Excluir “${restauranteNome}”? O restaurante sairá da vitrine e da Busca e não poderá ser reativado pelo painel. O cardápio será preservado.`,
      )
    ) {
      return;
    }

    excluir.mutate(restauranteId, {
      onSuccess: () => {
        if (restauranteEditando?.restauranteId === restauranteId) fecharEdicao();
        if (horariosDoRestaurante?.restauranteId === restauranteId) setHorariosDoRestaurante(null);
      },
    });
  };

  return (
    <section className="painel-restaurantes">
      <header className="painel-cardapio__cabecalho">
        <div>
          <p className="painel-cardapio__sobretitulo">Área da loja</p>
          <h1>Meus restaurantes</h1>
          <p>Atualize os dados, o status e os horários dos seus restaurantes.</p>
        </div>
        <Botao
          tamanho="pequeno"
          disabled={mostrarCadastro || salvandoDados || carregandoSugestao}
          onClick={abrirCadastro}
        >
          Novo restaurante
        </Botao>
      </header>

      {restaurantes.isRefetchError ? (
        <EstadoMensagem
          tipo="erro"
          titulo="Não foi possível atualizar a lista de restaurantes."
          descricao="A lista abaixo mostra os últimos dados carregados."
          onTentarDeNovo={() => void restaurantes.refetch()}
        />
      ) : null}

      {mostrarCadastro ? (
        <FormularioRestaurante
          salvando={criar.isPending}
          erro={criar.error ? mensagemDoErroAoSalvar(criar.error) : null}
          aoSalvar={salvarCadastro}
          aoCancelar={fecharCadastro}
          valoresIniciais={sugestaoRestaurante}
        />
      ) : null}
      {restauranteEditando ? (
        <FormularioRestaurante
          key={restauranteEditando.restauranteId}
          restaurante={restauranteEditando}
          salvando={
            atualizar.isPending ||
            (excluir.isPending && excluir.variables === restauranteEditando.restauranteId)
          }
          erro={atualizar.error ? mensagemDoErroAoSalvar(atualizar.error) : null}
          aoSalvar={salvarEdicao}
          aoCancelar={fecharEdicao}
        />
      ) : null}

      {itens.length === 0 && !mostrarCadastro && !restaurantes.isRefetchError ? (
        <div className="painel-cardapio__vazio cartao">
          <EstadoMensagem
            tipo="vazio"
            titulo="Você ainda não tem restaurantes cadastrados."
            descricao="Sua conta foi criada. Agora cadastre seu restaurante para aparecer no Catálogo."
            acoes={
              <Botao
                tamanho="pequeno"
                disabled={mostrarCadastro || salvandoDados || carregandoSugestao}
                onClick={abrirCadastro}
              >
                Cadastrar restaurante
              </Botao>
            }
          />
        </div>
      ) : null}

      {itens.length > 0 ? (
        <ul className="painel-restaurantes__lista">
          {itens.map((restaurante) => (
            <li key={restaurante.restauranteId}>
              <article className="painel-restaurantes__cartao">
                <div className="painel-restaurantes__dados">
                  <p className="painel-cardapio__sobretitulo">
                    {ROTULOS_CATEGORIA_RESTAURANTE[restaurante.categoriaRestaurante]}
                  </p>
                  <h2>{restaurante.restauranteNome}</h2>
                  <p>{restaurante.restauranteDesc}</p>
                  <p
                    className={`painel-restaurantes__status painel-restaurantes__status--${restaurante.statusRestaurante.toLowerCase()}`}
                  >
                    {ROTULOS_STATUS_RESTAURANTE[restaurante.statusRestaurante]}
                  </p>
                </div>
                <div className="painel-restaurantes__acoes">
                  <Botao
                    tamanho="pequeno"
                    variante="contorno"
                    onClick={() => abrirEdicao(restaurante)}
                    disabled={carregandoSugestao || excluir.isPending}
                  >
                    Editar dados
                  </Botao>
                  <Botao
                    tamanho="pequeno"
                    variante="contorno"
                    disabled={carregandoSugestao || excluir.isPending}
                    onClick={() => {
                      setMostrarCadastro(false);
                      setRestauranteEditando(null);
                      setHorariosDoRestaurante(
                        horariosDoRestaurante?.restauranteId === restaurante.restauranteId
                          ? null
                          : restaurante,
                      );
                    }}
                  >
                    Editar horários
                  </Botao>
                  <Link
                    className="botao botao--contorno botao--pequeno"
                    to={`/painel/restaurantes/${restaurante.restauranteId}/cardapio`}
                  >
                    Gerenciar cardápio
                  </Link>
                  <Botao
                    tamanho="pequeno"
                    variante="contorno"
                    disabled={excluir.isPending || status.isPending || atualizar.isPending}
                    onClick={() => solicitarExclusao(restaurante)}
                    aria-label={`Excluir restaurante ${restaurante.restauranteNome}`}
                  >
                    Excluir restaurante
                  </Botao>
                </div>
                {excluir.error && excluir.variables === restaurante.restauranteId ? (
                  <p role="alert" className="painel-restaurantes__erro">
                    {mensagemDoErroAoSalvar(excluir.error)}
                  </p>
                ) : null}
                <div className="painel-restaurantes__status-form">
                  <label htmlFor={`status-${restaurante.restauranteId}`}>Status</label>
                  <select
                    id={`status-${restaurante.restauranteId}`}
                    value={restaurante.statusRestaurante}
                    disabled={status.isPending || excluir.isPending}
                    onChange={(evento) => {
                      const valor = evento.target.value as StatusRestaurante;
                      setErrosStatus((atuais) => ({ ...atuais, [restaurante.restauranteId]: '' }));
                      status.mutate(
                        { id: restaurante.restauranteId, valor },
                        {
                          onError: (erro) =>
                            setErrosStatus((atuais) => ({
                              ...atuais,
                              [restaurante.restauranteId]: mensagemDoErroAoSalvar(erro),
                            })),
                        },
                      );
                    }}
                  >
                    {STATUS_OPERACIONAIS.map((valor) => (
                      <option key={valor} value={valor}>
                        {ROTULOS_STATUS_RESTAURANTE[valor]}
                      </option>
                    ))}
                  </select>
                  {errosStatus[restaurante.restauranteId] ? (
                    <p role="alert" className="painel-restaurantes__erro">
                      {errosStatus[restaurante.restauranteId]}
                    </p>
                  ) : null}
                  {status.isPending ? (
                    <span className="mudo" role="status">
                      Salvando status…
                    </span>
                  ) : null}
                </div>
                {horariosDoRestaurante?.restauranteId === restaurante.restauranteId ? (
                  <EditorHorarios restaurante={restaurante} />
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function EditorHorarios({ restaurante }: { restaurante: Restaurante }) {
  return <PainelHorarios restaurante={restaurante} />;
}

function PainelHorarios({ restaurante }: { restaurante: Restaurante }) {
  const cliente = useQueryClient();
  const { notificar } = useNotificacao();
  const chaveHorarios = chavesRestaurantes.horarios(restaurante.restauranteId);
  const consulta = useQuery({
    queryKey: chaveHorarios,
    queryFn: ({ signal }) => listarHorariosGerenciamento(restaurante.restauranteId, signal),
    meta: { silenciarErro: true },
    // Uma gravação incerta não deve recarregar o formulário aberto ao reconectar.
    refetchOnReconnect: (consulta) => !consulta.state.isInvalidated,
  });
  const mutacao = useMutation({
    mutationFn: (horarios: HorarioFuncionamento[]) =>
      substituirHorarios(restaurante.restauranteId, horarios),
    meta: { silenciarErro: true, revalidarAoReabrir: [chaveHorarios] },
    onSuccess: async () => {
      await cliente.invalidateQueries({
        queryKey: chaveHorarios,
      });
      notificar('Horários atualizados.', 'sucesso');
    },
  });

  if (consulta.isPending) return <Carregando mensagem="Carregando horários…" />;
  if (consulta.error) {
    return (
      <EstadoMensagem
        tipo="erro"
        titulo="Não foi possível carregar os horários."
        descricao={mensagemDoErro(consulta.error, 'A consulta de horários')}
        onTentarDeNovo={() => void consulta.refetch()}
      />
    );
  }
  return (
    <FormularioHorarios
      key={`${restaurante.restauranteId}-${consulta.dataUpdatedAt}`}
      horarios={consulta.data ?? []}
      salvando={mutacao.isPending}
      erro={mutacao.error ? mensagemDoErroAoSalvar(mutacao.error) : null}
      aoSalvar={(horarios) => mutacao.mutate(horarios)}
    />
  );
}

/** O `sub` do token da Identidade é o UUID da conta (`conta_id`), igual ao `ownerUserId`. */
const UUID_CONTA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function lerUsuarioId(usuarioId?: string): string | null {
  const conta = usuarioId?.trim();
  return conta && UUID_CONTA.test(conta) ? conta.toLowerCase() : null;
}
