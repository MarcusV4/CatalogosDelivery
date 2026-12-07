import { QUANTIDADE_MAXIMA_POR_ITEM } from '../../utils/sacola';
import './styles.css';

interface SeletorQuantidadeProps {
  /** Nome do item, para os rótulos lidos pelo leitor de tela ("Aumentar Pizza"). */
  nome: string;
  quantidade: number;
  /** Recebe a nova quantidade; 0 significa tirar o item da sacola. */
  onAlterar: (quantidade: number) => void;
  className?: string;
}

/** Botões − e + da sacola. Diminuir abaixo de 1 tira o item; o + para no limite do Checkout. */
export function SeletorQuantidade({
  nome,
  quantidade,
  onAlterar,
  className,
}: SeletorQuantidadeProps) {
  return (
    <div
      className={['quantidade', className].filter(Boolean).join(' ')}
      role="group"
      aria-label={`Quantidade de ${nome}`}
    >
      <button
        type="button"
        className="quantidade__botao"
        aria-label={quantidade > 1 ? `Diminuir ${nome}` : `Tirar ${nome} da sacola`}
        onClick={() => onAlterar(quantidade - 1)}
      >
        −
      </button>
      <span className="quantidade__valor" aria-live="polite">
        {quantidade}
      </span>
      <button
        type="button"
        className="quantidade__botao"
        aria-label={`Aumentar ${nome}`}
        disabled={quantidade >= QUANTIDADE_MAXIMA_POR_ITEM}
        onClick={() => onAlterar(quantidade + 1)}
      >
        +
      </button>
    </div>
  );
}
