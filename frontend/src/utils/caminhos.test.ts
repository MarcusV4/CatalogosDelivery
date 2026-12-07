import { describe, expect, it } from 'vitest';
import { caminhos } from './caminhos';

describe('caminhos', () => {
  it('monta o caminho da página do restaurante', () => {
    expect(caminhos.restaurante(10)).toBe('/restaurante/10');
  });

  it('monta os caminhos da sacola e do pedido', () => {
    expect(caminhos.sacola).toBe('/sacola');
    expect(caminhos.pedido('0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d')).toBe(
      '/pedido/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
    );
  });
});
