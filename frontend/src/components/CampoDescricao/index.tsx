import { contadorDeCaracteres, TAMANHO_MAXIMO_DESCRICAO } from '../../utils/limitesTexto';

interface CampoDescricaoProps {
  id: string;
  valor: string;
  onAlterar: (valor: string) => void;
  desabilitado: boolean;
  obrigatorio?: boolean;
}

/** Descrição de produto ou de restaurante nos formulários do painel, com limite e contador. */
export function CampoDescricao({
  id,
  valor,
  onAlterar,
  desabilitado,
  obrigatorio = false,
}: CampoDescricaoProps) {
  const idContador = `${id}-contador`;
  return (
    <div className="campo painel-formulario__campo-largo">
      <label htmlFor={id}>Descrição</label>
      <textarea
        id={id}
        rows={3}
        value={valor}
        maxLength={TAMANHO_MAXIMO_DESCRICAO}
        required={obrigatorio}
        disabled={desabilitado}
        aria-describedby={idContador}
        onChange={(evento) => onAlterar(evento.target.value)}
      />
      <small id={idContador} className="mudo pequeno">
        {contadorDeCaracteres(valor)}
        <span className="sr"> caracteres</span>
      </small>
    </div>
  );
}
