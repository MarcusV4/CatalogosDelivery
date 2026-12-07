import { describe, expect, it } from 'vitest';
import type { Restaurante } from '../services/restaurantes';
import {
  CHAVE_SACOLA,
  QUANTIDADE_MAXIMA_POR_ITEM,
  adicionarItem,
  alterarQuantidade,
  definirCupom,
  ehDeOutroRestaurante,
  faltaParaOMinimo,
  lerSacola,
  normalizarCupom,
  quantidadeDoProduto,
  removerItem,
  restauranteDaSacola,
  salvarSacola,
  subtotalCentavos,
  totalDeItens,
  totalDoPedido,
  type ArmazenamentoSacola,
  type RestauranteSacola,
  type Sacola,
} from './sacola';

const CANTINA: RestauranteSacola = {
  id: 1,
  nome: 'Cantina',
  taxaEntregaCentavos: 599,
  pedidoMinimoCentavos: 2000,
};
const SUSHI: RestauranteSacola = {
  id: 2,
  nome: 'Sushi',
  taxaEntregaCentavos: 0,
  pedidoMinimoCentavos: null,
};
const PIZZA = { id: 101, nome: 'Pizza', preco: 2590 };
const SUCO = { id: 102, nome: 'Suco', preco: 800 };

function armazenamentoFalso(inicial: Record<string, string> = {}) {
  const dados = new Map(Object.entries(inicial));
  const armazenamento: ArmazenamentoSacola = {
    getItem: (chave) => dados.get(chave) ?? null,
    setItem: (chave, valor) => void dados.set(chave, valor),
    removeItem: (chave) => void dados.delete(chave),
  };
  return { armazenamento, dados };
}

describe('adicionarItem', () => {
  it('cria a sacola do restaurante com o primeiro item', () => {
    expect(adicionarItem(null, CANTINA, PIZZA)).toEqual({
      restaurante: CANTINA,
      itens: [{ idProduto: 101, nome: 'Pizza', precoCentavos: 2590, quantidade: 1 }],
      cupom: null,
    });
  });

  it('soma a quantidade quando o produto já está na sacola', () => {
    const sacola = adicionarItem(adicionarItem(null, CANTINA, PIZZA), CANTINA, PIZZA, 2);

    expect(sacola.itens).toHaveLength(1);
    expect(sacola.itens[0]?.quantidade).toBe(3);
  });

  it('não passa do limite por produto do Checkout', () => {
    const sacola = adicionarItem(adicionarItem(null, CANTINA, PIZZA, 98), CANTINA, PIZZA, 5);

    expect(sacola.itens[0]?.quantidade).toBe(QUANTIDADE_MAXIMA_POR_ITEM);
  });

  it('mantém o cupom e renova os dados do restaurante', () => {
    const comCupom = definirCupom(adicionarItem(null, CANTINA, PIZZA), 'PRIMEIRA');
    const novaTaxa = { ...CANTINA, taxaEntregaCentavos: 700 };

    const sacola = adicionarItem(comCupom, novaTaxa, SUCO);

    expect(sacola.cupom).toBe('PRIMEIRA');
    expect(sacola.restaurante.taxaEntregaCentavos).toBe(700);
    expect(sacola.itens.map((item) => item.idProduto)).toEqual([101, 102]);
  });

  it('começa uma sacola nova, sem o cupom, com um item de outro restaurante', () => {
    const daCantina = definirCupom(adicionarItem(null, CANTINA, PIZZA), 'PRIMEIRA');

    const sacola = adicionarItem(daCantina, SUSHI, SUCO);

    expect(sacola).toEqual({
      restaurante: SUSHI,
      itens: [{ idProduto: 102, nome: 'Suco', precoCentavos: 800, quantidade: 1 }],
      cupom: null,
    });
  });
});

describe('alterarQuantidade e removerItem', () => {
  const sacola = adicionarItem(adicionarItem(null, CANTINA, PIZZA), CANTINA, SUCO);

  it('troca a quantidade dentro do limite', () => {
    expect(alterarQuantidade(sacola, 101, 4)?.itens[0]?.quantidade).toBe(4);
    expect(alterarQuantidade(sacola, 101, 500)?.itens[0]?.quantidade).toBe(99);
  });

  it('remove o item com quantidade zero', () => {
    expect(alterarQuantidade(sacola, 101, 0)?.itens.map((item) => item.idProduto)).toEqual([102]);
    expect(removerItem(sacola, 102)?.itens.map((item) => item.idProduto)).toEqual([101]);
  });

  it('apaga a sacola quando o último item sai', () => {
    expect(removerItem(removerItem(sacola, 101), 102)).toBeNull();
    expect(alterarQuantidade(null, 101, 2)).toBeNull();
  });
});

describe('cupom', () => {
  it('normaliza o código e permite remover', () => {
    const sacola = adicionarItem(null, CANTINA, PIZZA);

    expect(definirCupom(sacola, '  primeira ')?.cupom).toBe('PRIMEIRA');
    expect(definirCupom(definirCupom(sacola, 'PRIMEIRA'), null)?.cupom).toBeNull();
    expect(definirCupom(null, 'PRIMEIRA')).toBeNull();
    expect(normalizarCupom(' zeppel10')).toBe('ZEPPEL10');
  });
});

describe('contas da sacola', () => {
  const sacola = adicionarItem(adicionarItem(null, CANTINA, PIZZA, 2), CANTINA, SUCO);

  it('conta as unidades e soma o subtotal em centavos', () => {
    expect(totalDeItens(sacola)).toBe(3);
    expect(subtotalCentavos(sacola)).toBe(2 * 2590 + 800);
    expect(totalDeItens(null)).toBe(0);
    expect(subtotalCentavos(null)).toBe(0);
  });

  it('informa a quantidade do produto só para o restaurante da sacola', () => {
    expect(quantidadeDoProduto(sacola, 1, 101)).toBe(2);
    expect(quantidadeDoProduto(sacola, 1, 999)).toBe(0);
    expect(quantidadeDoProduto(sacola, 2, 101)).toBe(0);
    expect(quantidadeDoProduto(null, 1, 101)).toBe(0);
  });

  it('identifica a sacola de outro restaurante', () => {
    expect(ehDeOutroRestaurante(sacola, 2)).toBe(true);
    expect(ehDeOutroRestaurante(sacola, 1)).toBe(false);
    expect(ehDeOutroRestaurante(null, 1)).toBe(false);
  });

  it('calcula quanto falta para o pedido mínimo', () => {
    expect(faltaParaOMinimo(1500, 2000)).toBe(500);
    expect(faltaParaOMinimo(2500, 2000)).toBe(0);
    expect(faltaParaOMinimo(100, null)).toBe(0);
  });

  it('soma a taxa de entrega ao subtotal menos o desconto', () => {
    expect(totalDoPedido(5180, 777, 599)).toBe(5002);
    expect(totalDoPedido(100, 500, 599)).toBe(599);
  });
});

describe('restauranteDaSacola', () => {
  it('guarda o id, o nome, a taxa e o mínimo do restaurante', () => {
    const restaurante = {
      restauranteId: 1,
      restauranteNome: 'Cantina',
      taxaEntrega: 599,
      pedidoMinimo: 2000,
    } as Restaurante;

    expect(restauranteDaSacola(restaurante)).toEqual(CANTINA);
  });
});

describe('lerSacola e salvarSacola', () => {
  const sacola: Sacola = adicionarItem(null, CANTINA, PIZZA);

  it('grava e lê a mesma sacola', () => {
    const { armazenamento, dados } = armazenamentoFalso();

    salvarSacola(armazenamento, sacola);

    expect(dados.has(CHAVE_SACOLA)).toBe(true);
    expect(lerSacola(armazenamento)).toEqual(sacola);
  });

  it('apaga a chave quando a sacola fica vazia', () => {
    const { armazenamento, dados } = armazenamentoFalso({
      [CHAVE_SACOLA]: JSON.stringify(sacola),
    });

    salvarSacola(armazenamento, null);

    expect(dados.has(CHAVE_SACOLA)).toBe(false);
  });

  it.each([
    ['ausente', undefined],
    ['JSON inválido', '{'],
    ['sem itens', JSON.stringify({ ...sacola, itens: [] })],
    [
      'quantidade acima do limite',
      JSON.stringify({ ...sacola, itens: [{ ...sacola.itens[0], quantidade: 100 }] }),
    ],
    [
      'preço negativo',
      JSON.stringify({ ...sacola, itens: [{ ...sacola.itens[0], precoCentavos: -1 }] }),
    ],
    ['restaurante sem id', JSON.stringify({ ...sacola, restaurante: { ...CANTINA, id: 0 } })],
    ['cupom numérico', JSON.stringify({ ...sacola, cupom: 10 })],
    ['outro formato', JSON.stringify([1, 2])],
  ])('ignora a sacola guardada: %s', (_caso, texto) => {
    const { armazenamento } = armazenamentoFalso(
      texto === undefined ? {} : { [CHAVE_SACOLA]: texto },
    );

    expect(lerSacola(armazenamento)).toBeNull();
  });

  it('ignora falhas do armazenamento', () => {
    const quebrado: ArmazenamentoSacola = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('cota');
      },
      removeItem: () => {
        throw new Error('bloqueado');
      },
    };

    expect(lerSacola(quebrado)).toBeNull();
    expect(() => salvarSacola(quebrado, sacola)).not.toThrow();
    expect(() => salvarSacola(quebrado, null)).not.toThrow();
  });
});
