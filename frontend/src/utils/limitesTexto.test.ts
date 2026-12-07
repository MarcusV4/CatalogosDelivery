import { describe, expect, it } from 'vitest';
import { contadorDeCaracteres, TAMANHO_MAXIMO_DESCRICAO } from './limitesTexto';

describe('contadorDeCaracteres', () => {
  it('usa o limite de 200 caracteres do protótipo', () => {
    expect(TAMANHO_MAXIMO_DESCRICAO).toBe(200);
    expect(contadorDeCaracteres('')).toBe('0/200');
    expect(contadorDeCaracteres('Massa fina')).toBe('10/200');
  });

  it('mostra quando um texto antigo passa do limite', () => {
    expect(contadorDeCaracteres('a'.repeat(230))).toBe('230/200');
  });
});
