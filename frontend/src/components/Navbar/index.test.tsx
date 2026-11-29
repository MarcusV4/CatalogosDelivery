// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContextoAutenticacao } from '../../context/autenticacaoContexto';
import { Login } from '../../pages/Login';
import type { SessaoOAuth } from '../../services/oauth';
import { RotaProtegida } from '../RotaProtegida';
import { Navbar } from './index';

function montarNavbar(tipo?: string) {
  const sessao: SessaoOAuth | null = tipo
    ? {
        accessToken: 'access',
        refreshToken: 'refresh',
        tipo,
        usuarioId: 'usuario-1',
        expiraEm: Date.now() + 60_000,
      }
    : null;
  const entrar = vi.fn().mockResolvedValue(undefined);

  render(
    <ContextoAutenticacao.Provider
      value={{
        sessao,
        erro: null,
        entrar,
        concluirCallback: vi.fn(),
        sair: vi.fn(),
        limparErro: vi.fn(),
      }}
    >
      <MemoryRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<h1>Busca do catálogo</h1>} />
          <Route path="/login" element={<Login />} />
          <Route element={<RotaProtegida />}>
            <Route path="/painel/restaurantes" element={<h1>Meus restaurantes</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ContextoAutenticacao.Provider>,
  );

  return { entrar, usuario: userEvent.setup() };
}

afterEach(cleanup);

describe('atalhos do menu principal', () => {
  it('expõe um link para a busca pública de restaurantes', () => {
    montarNavbar();

    expect(screen.getByRole('link', { name: 'Restaurantes' }).getAttribute('href')).toBe('/');
  });

  it('mantém o painel como destino após iniciar o login pela Área da loja', async () => {
    const { entrar, usuario } = montarNavbar();

    await usuario.click(screen.getByRole('link', { name: 'Área da loja' }));
    await usuario.click(screen.getByRole('button', { name: 'Entrar com sua conta' }));

    expect(entrar).toHaveBeenCalledWith('/painel/restaurantes');
  });

  it('abre Meus restaurantes para uma conta LOJA', async () => {
    const { usuario } = montarNavbar('LOJA');

    await usuario.click(screen.getByRole('link', { name: 'Área da loja' }));

    expect(screen.getByRole('heading', { name: 'Meus restaurantes' })).toBeTruthy();
  });

  it('omite o atalho da área da loja para uma conta CLIENTE', () => {
    montarNavbar('CLIENTE');

    expect(screen.queryByRole('link', { name: 'Área da loja' })).toBeNull();
  });
});
