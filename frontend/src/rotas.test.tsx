// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StrictMode, isValidElement, type ReactNode } from 'react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RotaProtegida } from './components/RotaProtegida';
import { PainelCardapio } from './pages/PainelCardapio';
import { PainelRestaurantes } from './pages/PainelRestaurantes';
import { roteador } from './rotas';

describe('rotas do painel', () => {
  it('coloca a tela de gerenciamento do cardápio dentro da guarda de contas LOJA', () => {
    const rotaPainel = roteador.routes[0]?.children?.find((rota) => rota.path === 'painel');
    const rotaCardapio = rotaPainel?.children?.find(
      (rota) => rota.path === 'restaurantes/:restauranteId/cardapio',
    );

    expect(tipoDoElemento(rotaPainel?.element)).toBe(RotaProtegida);
    expect(tipoDoElemento(rotaCardapio?.element)).toBe(PainelCardapio);
  });

  it('coloca a tela de restaurantes na rota protegida do painel da loja', () => {
    const rotaPainel = roteador.routes[0]?.children?.find((rota) => rota.path === 'painel');
    const rotaRestaurantes = rotaPainel?.children?.find((rota) => rota.path === 'restaurantes');

    expect(tipoDoElemento(rotaPainel?.element)).toBe(RotaProtegida);
    expect(tipoDoElemento(rotaRestaurantes?.element)).toBe(PainelRestaurantes);
  });

  it('redireciona /painel para a lista de restaurantes', () => {
    const rotaPainel = roteador.routes[0]?.children?.find((rota) => rota.path === 'painel');
    const rotaInicial = rotaPainel?.children?.find((rota) => rota.index);

    expect(tipoDoElemento(rotaInicial?.element)).toBe(Navigate);
    expect(
      isValidElement<{ to: string }>(rotaInicial?.element) && rotaInicial.element.props.to,
    ).toBe('restaurantes');
  });
});

const autenticacao = vi.hoisted(() => ({
  entrar: vi.fn(),
  sessao: null as null | { expiraEm: number },
  erro: null as string | null,
}));

vi.mock('./hooks/useAutenticacao', () => ({ useAutenticacao: () => autenticacao }));

afterEach(() => {
  cleanup();
  autenticacao.entrar.mockReset();
  autenticacao.sessao = null;
  autenticacao.erro = null;
});

describe('rotas de login', () => {
  function abrirEntrada(url: string) {
    const rotaEntrar = roteador.routes[0]?.children?.find((rota) => rota.path === 'entrar');
    render(
      <StrictMode>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path="entrar" element={rotaEntrar?.element} />
            <Route path="login" element={<p>Login manual</p>} />
            <Route index element={<p>Home</p>} />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );
  }

  it('envia /entrar sem origem de perfil para o login manual', () => {
    abrirEntrada('/entrar');
    expect(screen.getByText('Login manual')).toBeTruthy();
    expect(autenticacao.entrar).not.toHaveBeenCalled();
  });

  it('inicia o OAuth pelo perfil uma única vez e usa a home como destino', () => {
    abrirEntrada('/entrar?origem=perfil');
    expect(autenticacao.entrar).toHaveBeenCalledExactlyOnceWith('/');
  });

  it('abre a home se a sessão local estiver válida', () => {
    autenticacao.sessao = { expiraEm: Date.now() + 60_000 };
    abrirEntrada('/entrar?origem=perfil');
    expect(screen.getByText('Home')).toBeTruthy();
    expect(autenticacao.entrar).not.toHaveBeenCalled();
  });

  it('inicia o OAuth se a sessão local tiver expirado', () => {
    autenticacao.sessao = { expiraEm: Date.now() - 60_000 };
    abrirEntrada('/entrar?origem=perfil');
    expect(autenticacao.entrar).toHaveBeenCalledExactlyOnceWith('/');
  });

  it('mostra a falha e só inicia outra tentativa após o clique', () => {
    autenticacao.erro = 'Serviço indisponível';
    abrirEntrada('/entrar?origem=perfil');
    expect(screen.getByRole('alert').textContent).toBe('Serviço indisponível');
    expect(autenticacao.entrar).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(autenticacao.entrar).toHaveBeenCalledTimes(2);
  });
});

function tipoDoElemento(elemento: ReactNode | undefined): unknown {
  return isValidElement(elemento) ? elemento.type : null;
}
