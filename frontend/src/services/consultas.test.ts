import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { ALTERACAO_NAO_CONFIRMADA } from '../utils/mensagensErro';
import { chavesBusca } from './busca';
import {
  criarQueryClient,
  deveTentarDeNovo,
  deveTentarDeNovoNaBusca,
  intervaloAoAcordar,
} from './consultas';
import { ApiError } from './http';

describe('deveTentarDeNovo', () => {
  it('não repete erros 4xx', () => {
    expect(deveTentarDeNovo(0, new ApiError(404, 'Não encontrado'))).toBe(false);
    expect(deveTentarDeNovo(0, new ApiError(400, 'Inválido'))).toBe(false);
  });

  it('repete falhas de rede e 5xx até duas vezes', () => {
    expect(deveTentarDeNovo(0, new ApiError(0, 'Sem conexão'))).toBe(true);
    expect(deveTentarDeNovo(1, new ApiError(503, 'Fora do ar'))).toBe(true);
    expect(deveTentarDeNovo(2, new ApiError(503, 'Fora do ar'))).toBe(false);
  });
});

describe('deveTentarDeNovoNaBusca', () => {
  it.each([0, 503])('status %i: insiste por 15 novas tentativas (serviço acordando)', (status) => {
    const erro = new ApiError(status, 'Fora do ar');
    expect(deveTentarDeNovoNaBusca(0, erro)).toBe(true);
    expect(deveTentarDeNovoNaBusca(14, erro)).toBe(true);
    expect(deveTentarDeNovoNaBusca(15, erro)).toBe(false);
  });

  it('não repete erros 4xx', () => {
    expect(deveTentarDeNovoNaBusca(0, new ApiError(400, 'Filtro inválido'))).toBe(false);
  });

  it('outros erros seguem a regra geral', () => {
    expect(deveTentarDeNovoNaBusca(1, new TypeError('falhou'))).toBe(true);
    expect(deveTentarDeNovoNaBusca(2, new TypeError('falhou'))).toBe(false);
  });
});

describe('intervaloAoAcordar', () => {
  it('dobra a espera a partir de 2 s, até 10 s', () => {
    expect([0, 1, 2, 3, 4, 14].map(intervaloAoAcordar)).toEqual([
      2_000, 4_000, 8_000, 10_000, 10_000, 10_000,
    ]);
  });

  it('somadas, as esperas passam de 2 min (mais o tempo de cada chamada, cobrem ~3 min)', () => {
    const esperaTotal = Array.from({ length: 15 }, (_, tentativa) =>
      intervaloAoAcordar(tentativa),
    ).reduce((soma, intervalo) => soma + intervalo, 0);
    expect(esperaTotal).toBe(134_000);
  });
});

describe('criarQueryClient', () => {
  it('usa as novas tentativas longas só nas consultas da busca', () => {
    const cliente = criarQueryClient(vi.fn());

    const daBusca = cliente.getQueryDefaults(chavesBusca.itens({ page: 0, size: 12 }));
    expect(daBusca.retry).toBe(deveTentarDeNovoNaBusca);
    expect(daBusca.retryDelay).toBe(intervaloAoAcordar);
    expect(cliente.getQueryDefaults(['restaurantes', 1]).retry).toBeUndefined();
  });

  const falhar = () => Promise.reject(new ApiError(404, 'Restaurante não encontrado.'));

  it('notifica os erros das consultas', async () => {
    const notificar = vi.fn();
    const cliente = criarQueryClient(notificar);

    await cliente.fetchQuery({ queryKey: ['a'], queryFn: falhar }).catch(() => undefined);

    expect(notificar).toHaveBeenCalledWith('Restaurante não encontrado.');
  });

  it('não notifica quando a consulta pede silenciarErro', async () => {
    const notificar = vi.fn();
    const cliente = criarQueryClient(notificar);

    await cliente
      .fetchQuery({ queryKey: ['b'], queryFn: falhar, meta: { silenciarErro: true } })
      .catch(() => undefined);

    expect(notificar).not.toHaveBeenCalled();
  });

  it('notifica os erros das mutações', async () => {
    const notificar = vi.fn();
    const cliente = criarQueryClient(notificar);

    await cliente
      .getMutationCache()
      .build(cliente, { mutationFn: falhar })
      .execute(undefined)
      .catch(() => undefined);

    expect(notificar).toHaveBeenCalledWith('Restaurante não encontrado.');
  });

  it('o toast de serviço fora do ar não cita o serviço', async () => {
    const notificar = vi.fn();
    const cliente = criarQueryClient(notificar);

    await cliente
      .fetchQuery({
        queryKey: ['c'],
        queryFn: () => Promise.reject(new ApiError(503, 'O serviço de Cardápio caiu.')),
        retry: false,
      })
      .catch(() => undefined);

    expect(notificar).toHaveBeenCalledWith(
      'O serviço está indisponível no momento. Tente novamente em instantes.',
    );
  });

  it.each([
    ['sem confirmação (timeout)', new ApiError(0, 'demorou demais'), true],
    ['recusada (4xx)', new ApiError(403, 'Usuário não é proprietário.'), false],
  ])(
    'gravação %s: só marca os dados como desatualizados se pode ter salvado',
    async (_caso, erro, desatualizados) => {
      const notificar = vi.fn();
      const cliente = criarQueryClient(notificar);
      const buscar = vi.fn(() => Promise.resolve('dados'));
      const chave = ['painel'];
      const outraChave = ['outro-painel'];
      cliente.setQueryData(outraChave, 'outros dados');
      const observador = new QueryObserver(cliente, { queryKey: chave, queryFn: buscar });
      const parar = observador.subscribe(() => undefined);
      await vi.waitFor(() => expect(cliente.getQueryData(chave)).toBe('dados'));

      await cliente
        .getMutationCache()
        .build(cliente, {
          mutationFn: () => Promise.reject(erro),
          meta: { revalidarAoReabrir: [chave] },
        })
        .execute(undefined)
        .catch(() => undefined);

      expect(cliente.getQueryState(chave)?.isInvalidated).toBe(desatualizados);
      expect(cliente.getQueryState(outraChave)?.isInvalidated).toBe(false);
      expect(buscar).toHaveBeenCalledTimes(1); // a tela aberta não é recarregada
      expect(notificar).toHaveBeenCalledWith(
        desatualizados ? ALTERACAO_NAO_CONFIRMADA : 'Usuário não é proprietário.',
      );
      parar();
    },
  );
});
