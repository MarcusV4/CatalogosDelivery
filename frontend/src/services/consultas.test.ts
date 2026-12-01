import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { ALTERACAO_NAO_CONFIRMADA } from '../utils/mensagensErro';
import { criarQueryClient, deveTentarDeNovo } from './consultas';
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

describe('criarQueryClient', () => {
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
