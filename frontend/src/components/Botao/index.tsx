import type { ButtonHTMLAttributes } from 'react';
import './styles.css';

type VarianteBotao = 'principal' | 'contorno';

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBotao;
  tamanho?: 'padrao' | 'pequeno';
  larguraTotal?: boolean;
}

export function Botao({
  variante = 'principal',
  tamanho = 'padrao',
  larguraTotal = false,
  className,
  type = 'button',
  ...props
}: BotaoProps) {
  const classes = [
    'botao',
    `botao--${variante}`,
    tamanho === 'pequeno' && 'botao--pequeno',
    larguraTotal && 'botao--largura-total',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return <button type={type} className={classes} {...props} />;
}
