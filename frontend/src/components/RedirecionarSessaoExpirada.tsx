import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ehEntradaPeloPerfil } from '../utils/caminhos';

/** Envia qualquer tela ao login após 401 ou falha de renovação e preserva o destino. */
export function RedirecionarSessaoExpirada() {
  const navegar = useNavigate();
  const localizacao = useLocation();

  const entradaPeloPerfil = ehEntradaPeloPerfil(localizacao);

  useEffect(() => {
    const voltarAoLogin = () => {
      if (localizacao.pathname === '/login' || entradaPeloPerfil) return;
      navegar('/login', {
        replace: true,
        state: {
          returnTo: `${localizacao.pathname}${localizacao.search}${localizacao.hash}`,
        },
      });
    };
    window.addEventListener('auth:unauthorized', voltarAoLogin);
    window.addEventListener('auth:session-expired', voltarAoLogin);
    return () => {
      window.removeEventListener('auth:unauthorized', voltarAoLogin);
      window.removeEventListener('auth:session-expired', voltarAoLogin);
    };
  }, [entradaPeloPerfil, localizacao.hash, localizacao.pathname, localizacao.search, navegar]);

  return null;
}
