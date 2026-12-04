import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Botao } from '../../components/Botao';
import { Carregando } from '../../components/Carregando';
import { useAutenticacao } from '../../hooks/useAutenticacao';
import { useTituloPagina } from '../../hooks/useTituloPagina';
import { ehContaDeLoja, urlCadastroLoja } from '../../services/oauth';
import { iniciarFluxoLogin } from '../../services/oauthFlow';
import { ehEntradaPeloPerfil } from '../../utils/caminhos';
import './styles.css';

/** Inicia o fluxo interativo hospedado pelo serviço de autenticação. */
export function Login() {
  useTituloPagina('Entrar');
  const localizacao = useLocation();
  const { sessao, erro, entrar, sair, limparErro } = useAutenticacao();
  const cadastro = urlCadastroLoja();
  const returnTo =
    typeof localizacao.state === 'object' &&
    localizacao.state !== null &&
    'returnTo' in localizacao.state &&
    typeof localizacao.state.returnTo === 'string'
      ? localizacao.state.returnTo
      : '/';

  if (sessao) {
    return (
      <section className="cartao login" aria-labelledby="login-titulo">
        <h1 id="login-titulo">Sessão ativa</h1>
        <p className="mudo">Você entrou com uma conta do tipo {sessao.tipo}.</p>
        {ehContaDeLoja(sessao) ? <Link to="/painel/restaurantes">Abrir painel da loja</Link> : null}
        {erro ? <p role="alert">{erro}</p> : null}
        <Botao variante="contorno" onClick={() => void sair()}>
          Sair
        </Botao>
      </section>
    );
  }

  return (
    <section className="cartao login" aria-labelledby="login-titulo">
      <h1 id="login-titulo">Entrar</h1>
      <p className="mudo">Você será direcionado à página segura de autenticação.</p>
      {erro ? (
        <p className="login__erro" role="alert">
          {erro}
        </p>
      ) : null}
      <Botao
        larguraTotal
        onClick={() => {
          limparErro();
          void entrar(returnTo);
        }}
      >
        Entrar com sua conta
      </Botao>
      {cadastro ? (
        <p className="login__cadastro mudo">
          Ainda não tem conta de loja? <a href={cadastro}>Criar conta de loja</a>
        </p>
      ) : null}
    </section>
  );
}

export function EntradaOAuth() {
  const localizacao = useLocation();
  return ehEntradaPeloPerfil(localizacao) ? <LoginPeloPerfil /> : <Navigate to="/login" replace />;
}

function LoginPeloPerfil() {
  useTituloPagina('Entrar no Catálogo');
  const { sessao } = useAutenticacao();
  const navegar = useNavigate();
  const iniciado = useRef(false);
  const emAndamento = useRef(false);
  const [tentando, setTentando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const iniciar = useCallback(() => {
    if (emAndamento.current) return;
    emAndamento.current = true;
    void iniciarFluxoLogin('/', { substituir: true }).catch((falha: unknown) => {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível iniciar o login.');
      emAndamento.current = false;
      setTentando(false);
    });
  }, []);

  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;

    if (sessao && sessao.expiraEm > Date.now()) {
      void navegar('/', { replace: true });
      return;
    }

    void iniciar();
  }, [sessao, iniciar, navegar]);

  if (erro) {
    return (
      <section className="cartao login" aria-labelledby="entrada-titulo">
        <h1 id="entrada-titulo">Não foi possível entrar</h1>
        <p className="login__erro" role="alert">
          {erro}
        </p>
        <Botao
          disabled={tentando}
          onClick={() => {
            setTentando(true);
            void iniciar();
          }}
        >
          {tentando ? 'Tentando novamente…' : 'Tentar novamente'}
        </Botao>
      </section>
    );
  }

  return <Carregando mensagem="Abrindo o Catálogo…" />;
}

/** Callback do Authorization Code: valida state e finaliza a sessão antes de navegar. */
export function RetornoOAuth() {
  useTituloPagina('Concluindo login');
  const localizacao = useLocation();
  const navegar = useNavigate();
  const { concluirCallback } = useAutenticacao();
  const [erro, setErro] = useState<string | null>(null);
  const iniciado = useRef(false);

  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    void concluirCallback(localizacao.search)
      .then((returnTo) => navegar(returnTo, { replace: true }))
      .catch((falha: unknown) => {
        setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir o login.');
      });
  }, [concluirCallback, localizacao.search, navegar]);

  if (erro) {
    return (
      <section className="cartao login" aria-labelledby="callback-titulo">
        <h1 id="callback-titulo">Não foi possível entrar</h1>
        <p className="login__erro" role="alert">
          {erro}
        </p>
        <Botao onClick={() => navegar('/login', { replace: true })}>Voltar ao login</Botao>
      </section>
    );
  }

  return <Carregando mensagem="Concluindo seu login…" />;
}
