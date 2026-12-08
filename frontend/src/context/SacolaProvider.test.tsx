// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ValorSacola } from './sacolaContexto';
import { useSacola } from '../hooks/useSacola';
import type { Produto } from '../services/cardapio';
import type { Restaurante } from '../services/restaurantes';
import { CHAVE_SACOLA, lerSacola } from '../utils/sacola';
import { EVENTO_SAIR } from './autenticacaoContexto';
import { SacolaProvider } from './SacolaProvider';

const CANTINA = {
  restauranteId: 1,
  restauranteNome: 'Cantina',
  taxaEntrega: 599,
  pedidoMinimo: null,
} as Restaurante;
const SUSHI = { ...CANTINA, restauranteId: 2, restauranteNome: 'Sushi' } as Restaurante;
const PIZZA = { id: 101, nome: 'Pizza', preco: 2590 } as Produto;
const TEMAKI = { id: 201, nome: 'Temaki', preco: 3000 } as Produto;

const espiao: { valor: ValorSacola | null } = { valor: null };

/** Expõe o valor do contexto ao teste depois de cada renderização. */
function Espiao() {
  const valor = useSacola();
  useEffect(() => {
    espiao.valor = valor;
  });
  return <p>{valor.totalDeItens} itens</p>;
}

function sacolaAtual(): ValorSacola {
  if (!espiao.valor) throw new Error('Espiao não renderizado.');
  return espiao.valor;
}

function montar(confirmar = vi.fn(() => true)) {
  render(
    <SacolaProvider confirmar={confirmar}>
      <Espiao />
    </SacolaProvider>,
  );
  return confirmar;
}

describe('SacolaProvider', () => {
  beforeEach(() => window.sessionStorage.clear());
  afterEach(cleanup);

  it('soma os itens e guarda a sacola no sessionStorage', () => {
    montar();

    act(() => {
      sacolaAtual().adicionar(CANTINA, PIZZA);
      sacolaAtual().adicionar(CANTINA, PIZZA);
    });

    expect(screen.getByText('2 itens')).toBeTruthy();
    expect(lerSacola(window.sessionStorage)?.itens[0]?.quantidade).toBe(2);
  });

  it('recupera a sacola guardada, como depois do login ou de recarregar a página', () => {
    montar();
    act(() => void sacolaAtual().adicionar(CANTINA, PIZZA));
    cleanup();

    montar();

    expect(screen.getByText('1 itens')).toBeTruthy();
    expect(sacolaAtual().sacola?.restaurante.nome).toBe('Cantina');
  });

  it('pergunta antes de trocar de restaurante e respeita a resposta', () => {
    const confirmar = montar(vi.fn(() => false));
    act(() => void sacolaAtual().adicionar(CANTINA, PIZZA));

    let adicionou = true;
    act(() => {
      adicionou = sacolaAtual().adicionar(SUSHI, TEMAKI);
    });

    expect(confirmar).toHaveBeenCalledWith(
      'Sua sacola tem itens de Cantina. Esvaziar a sacola e começar uma nova com Sushi?',
    );
    expect(adicionou).toBe(false);
    expect(sacolaAtual().sacola?.restaurante.id).toBe(1);

    confirmar.mockReturnValue(true);
    act(() => {
      adicionou = sacolaAtual().adicionar(SUSHI, TEMAKI);
    });

    expect(adicionou).toBe(true);
    expect(sacolaAtual().sacola?.restaurante.id).toBe(2);
    expect(sacolaAtual().sacola?.itens.map((item) => item.idProduto)).toEqual([201]);
  });

  it('altera, remove, guarda o cupom e esvazia', () => {
    montar();
    act(() => void sacolaAtual().adicionar(CANTINA, PIZZA));

    act(() => sacolaAtual().alterarQuantidade(101, 3));
    expect(sacolaAtual().totalDeItens).toBe(3);

    act(() => sacolaAtual().definirCupom('primeira'));
    expect(sacolaAtual().sacola?.cupom).toBe('PRIMEIRA');

    act(() => sacolaAtual().remover(101));
    expect(sacolaAtual().sacola).toBeNull();
    expect(window.sessionStorage.getItem(CHAVE_SACOLA)).toBeNull();

    act(() => void sacolaAtual().adicionar(CANTINA, PIZZA));
    act(() => sacolaAtual().esvaziar());
    expect(sacolaAtual().sacola).toBeNull();
  });

  it('esvazia a sacola quando a pessoa sai da conta', () => {
    montar();
    act(() => void sacolaAtual().adicionar(CANTINA, PIZZA));
    expect(window.sessionStorage.getItem(CHAVE_SACOLA)).not.toBeNull();

    act(() => void window.dispatchEvent(new Event(EVENTO_SAIR)));

    expect(sacolaAtual().sacola).toBeNull();
    expect(screen.getByText('0 itens')).toBeTruthy();
    expect(window.sessionStorage.getItem(CHAVE_SACOLA)).toBeNull();
  });

  it('usa o window.confirm por padrão', () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(
      <SacolaProvider>
        <Espiao />
      </SacolaProvider>,
    );
    act(() => void sacolaAtual().adicionar(CANTINA, PIZZA));

    act(() => void sacolaAtual().adicionar(SUSHI, TEMAKI));

    expect(confirmar).toHaveBeenCalledOnce();
    expect(sacolaAtual().sacola?.restaurante.id).toBe(1);
    confirmar.mockRestore();
  });

  it('exige o provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Espiao />)).toThrow('useSacola precisa estar dentro de <SacolaProvider>.');
    vi.mocked(console.error).mockRestore();
  });
});
