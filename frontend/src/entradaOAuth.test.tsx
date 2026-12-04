// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { roteador } from './rotas';

import { ContextoAutenticacao } from './context/autenticacaoContexto';
import type { SessaoOAuth } from './services/oauth';

const { iniciarFluxoLogin } = vi.hoisted(() => ({ iniciarFluxoLogin: vi.fn() }));
vi.mock('./services/oauthFlow', () => ({ iniciarFluxoLogin }));

let sessao: SessaoOAuth | null = null;
iniciarFluxoLogin.mockResolvedValue(undefined);
afterEach(() => {
  cleanup();
  iniciarFluxoLogin.mockReset();
  iniciarFluxoLogin.mockResolvedValue(undefined);
  sessao = null;
});

describe('rotas de login', () => {
  function abrirEntrada(url: string) {
    const rotaEntrar = roteador.routes[0]?.children?.find((rota) => rota.path === 'entrar');
    render(
      <StrictMode>
        <ContextoAutenticacao.Provider
          value={{
            sessao,
            erro: 'Sua sessão expirou.',
            entrar: vi.fn(),
            sair: vi.fn(),
            limparErro: vi.fn(),
            concluirCallback: vi.fn(),
          }}
        >
          <MemoryRouter initialEntries={[url]}>
            <Routes>
              <Route path="entrar" element={rotaEntrar?.element} />
              <Route path="login" element={<p>Login manual</p>} />
              <Route index element={<p>Home</p>} />
            </Routes>
          </MemoryRouter>
        </ContextoAutenticacao.Provider>
      </StrictMode>,
    );
  }

  it('envia /entrar sem origem de perfil para o login manual', () => {
    abrirEntrada('/entrar');
    expect(screen.getByText('Login manual')).toBeTruthy();
    expect(iniciarFluxoLogin).not.toHaveBeenCalled();
  });

  it('inicia o OAuth pelo perfil uma única vez e usa a home como destino', () => {
    abrirEntrada('/entrar?origem=perfil');
    expect(iniciarFluxoLogin).toHaveBeenCalledExactlyOnceWith('/', { substituir: true });
  });

  it('abre a home se a sessão local estiver válida', () => {
    sessao = {
      accessToken: 'access',
      refreshToken: 'refresh',
      usuarioId: '1',
      tipo: 'CLIENTE',
      expiraEm: Date.now() + 60_000,
    };
    abrirEntrada('/entrar?origem=perfil');
    expect(screen.getByText('Home')).toBeTruthy();
    expect(iniciarFluxoLogin).not.toHaveBeenCalled();
  });

  it('inicia o OAuth se a sessão local tiver expirado', () => {
    sessao = {
      accessToken: 'access',
      refreshToken: 'refresh',
      usuarioId: '1',
      tipo: 'CLIENTE',
      expiraEm: Date.now() - 60_000,
    };
    abrirEntrada('/entrar?origem=perfil');
    expect(iniciarFluxoLogin).toHaveBeenCalledExactlyOnceWith('/', { substituir: true });
  });

  it('exibe apenas o erro da entrada e impede retentativas simultâneas', async () => {
    let rejeitar!: (erro: Error) => void;
    iniciarFluxoLogin
      .mockRejectedValueOnce(new Error('Serviço indisponível'))
      .mockImplementationOnce(
        () =>
          new Promise<void>((_, reject) => {
            rejeitar = reject;
          }),
      );
    abrirEntrada('/entrar?origem=perfil');
    expect(screen.queryByRole('alert')).toBeNull();
    expect((await screen.findByRole('alert')).textContent).toBe('Serviço indisponível');

    const botao = screen.getByRole<HTMLButtonElement>('button', { name: 'Tentar novamente' });
    fireEvent.click(botao);
    expect(botao.disabled).toBe(true);
    fireEvent.click(botao);
    expect(iniciarFluxoLogin).toHaveBeenCalledTimes(2);

    await act(async () => rejeitar(new Error('Falha na segunda tentativa')));
    expect(botao.disabled).toBe(false);
    expect(screen.getByRole('alert').textContent).toBe('Falha na segunda tentativa');
  });
});
