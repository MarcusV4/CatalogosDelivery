import { NavLink } from 'react-router-dom';
import { useAutenticacao } from '../../hooks/useAutenticacao';
import { useSacola } from '../../hooks/useSacola';
import { caminhos } from '../../utils/caminhos';
import { rotuloDaSacola } from '../../utils/sacola';
import { ehContaDeLoja } from '../../services/oauth';
import './styles.css';

export function Navbar() {
  const { sessao, erro, sair } = useAutenticacao();
  const { totalDeItens } = useSacola();

  return (
    <header className="topo">
      <div className="topo__interno">
        <NavLink to="/" className="topo__marca" aria-label="Zeppel, página inicial">
          zeppel
        </NavLink>
        <nav className="topo__nav" aria-label="Principal">
          <NavLink to="/" end className="topo__link">
            Restaurantes
          </NavLink>
          {!sessao || ehContaDeLoja(sessao) ? (
            <NavLink to="/painel/restaurantes" className="topo__link">
              Área da loja
            </NavLink>
          ) : null}
          <NavLink
            to={caminhos.sacola}
            className="topo__link"
            aria-label={rotuloDaSacola(totalDeItens)}
          >
            Sacola
            {totalDeItens > 0 ? (
              <span className="topo__contador" aria-hidden="true">
                {totalDeItens}
              </span>
            ) : null}
          </NavLink>
          {sessao ? (
            <button type="button" className="topo__link topo__botao" onClick={() => void sair()}>
              Sair
            </button>
          ) : (
            <NavLink to="/login" className="topo__link topo__link--destaque">
              Entrar
            </NavLink>
          )}
        </nav>
      </div>
      {erro ? (
        <p className="topo__erro" role="alert">
          {erro}
        </p>
      ) : null}
    </header>
  );
}
