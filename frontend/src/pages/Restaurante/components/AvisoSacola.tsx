import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { caminhos } from '../../../utils/caminhos';

/** Tempo que o aviso fica na tela antes de sumir sozinho. */
export const DURACAO_AVISO_SACOLA_MS = 4000;

interface AvisoSacolaProps {
  nome: string;
  onFechar: () => void;
}

/** Aviso flutuante depois de "Adicionar": confirma o item e leva à sacola. Some sozinho. */
export function AvisoSacola({ nome, onFechar }: AvisoSacolaProps) {
  useEffect(() => {
    const temporizador = window.setTimeout(onFechar, DURACAO_AVISO_SACOLA_MS);
    return () => window.clearTimeout(temporizador);
  }, [onFechar]);

  return (
    <div className="aviso-sacola" role="status">
      <span className="aviso-sacola__texto">{nome} adicionado à sacola</span>
      <Link to={caminhos.sacola} className="aviso-sacola__link">
        Ver sacola
      </Link>
      <button
        type="button"
        className="aviso-sacola__fechar"
        onClick={onFechar}
        aria-label="Fechar aviso da sacola"
      >
        ×
      </button>
    </div>
  );
}
