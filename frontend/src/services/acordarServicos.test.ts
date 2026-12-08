import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { acordarServicos } from './acordarServicos';

describe('acordarServicos', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BUSCA_URL', 'https://busca.test/');
    vi.stubEnv('VITE_API_RESTAURANTES_URL', 'https://restaurantes.test');
    vi.stubEnv('VITE_API_CARDAPIO_URL', 'https://cardapio.test');
    vi.stubEnv('VITE_API_CARRINHO_URL', 'https://checkout.test/');
    vi.stubEnv('VITE_API_PEDIDOS_URL', 'https://checkout.test');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('chama o health dos serviços de uma vez, inclusive o do Checkout, sem esperar resposta', () => {
    const buscar = vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined));

    acordarServicos(buscar);

    expect(buscar.mock.calls.map(([url]) => url)).toEqual([
      'https://busca.test/actuator/health',
      'https://restaurantes.test/actuator/health',
      'https://cardapio.test/actuator/health',
      'https://checkout.test/actuator/health',
    ]);
    for (const [, opcoes] of buscar.mock.calls) {
      expect(opcoes).toEqual({ mode: 'no-cors', cache: 'no-store' });
    }
  });

  it('acorda Carrinho e Pedidos em paralelo quando têm origens diferentes', () => {
    vi.stubEnv('VITE_API_CARRINHO_URL', 'https://carrinho.test');
    vi.stubEnv('VITE_API_PEDIDOS_URL', 'https://pedidos.test');
    const buscar = vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined));

    acordarServicos(buscar);

    expect(buscar.mock.calls.map(([url]) => url)).toEqual([
      'https://busca.test/actuator/health',
      'https://restaurantes.test/actuator/health',
      'https://cardapio.test/actuator/health',
      'https://carrinho.test/actuator/health',
      'https://pedidos.test/actuator/health',
    ]);
  });

  it('pula o serviço sem URL configurada', () => {
    vi.stubEnv('VITE_API_CARDAPIO_URL', '');
    const buscar = vi.fn<typeof fetch>(() => Promise.resolve(new Response()));

    acordarServicos(buscar);

    expect(buscar).toHaveBeenCalledTimes(3);
  });

  it('ignora falhas de rede', async () => {
    const buscar = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('Failed to fetch')));

    expect(() => acordarServicos(buscar)).not.toThrow();
    // Deixa as promessas rejeitadas serem tratadas; uma rejeição sem tratamento falharia o teste.
    await new Promise((resolver) => setTimeout(resolver, 0));
    expect(buscar).toHaveBeenCalledTimes(4);
  });
});
