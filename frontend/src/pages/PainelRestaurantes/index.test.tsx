// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ContextoAutenticacao } from '../../context/autenticacaoContexto';
import { NotificacaoProvider } from '../../context/NotificacaoProvider';
import { chavesBusca } from '../../services/busca';
import { criarQueryClient } from '../../services/consultas';
import { definirSessaoAtual, limparSessaoAtual, lerSessaoAtual } from '../../services/oauth';
import { ALTERACAO_NAO_CONFIRMADA } from '../../utils/mensagensErro';
import { chavesRestaurantes, type Restaurante } from '../../services/restaurantes';
import { PainelRestaurantes } from './index';

const ORIGEM = 'http://localhost:8004';
const ORIGEM_PERFIS = 'http://localhost:8001';
/** Contas da Identidade: o `sub` do token é o UUID da conta. */
const DONO = '6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01';
const OUTRA_CONTA = '0a9b8c7d-6e5f-4a3b-9c2d-1e0f9a8b7c6d';
const CHAVES_PUBLICAS = [
  chavesRestaurantes.detalhe(1),
  chavesBusca.restaurantes({ page: 0, size: 20 }),
  chavesBusca.itens({ page: 0, size: 20 }),
];

function restaurante(id: number, dono: string, nome: string): Restaurante {
  return {
    restauranteId: id,
    restauranteNome: nome,
    restauranteDesc: `Descrição de ${nome}`,
    logradouro: 'Rua A',
    numero: '10',
    complemento: null,
    bairro: 'Centro',
    cidade: 'Recife',
    estado: 'PE',
    cep: '50000-000',
    restauranteTelefone: '81999990000',
    urlImagem: null,
    ownerUserId: dono,
    statusRestaurante: 'ABERTO',
    categoriaRestaurante: 'PIZZARIA',
    taxaEntrega: 500,
    pedidoMinimo: 2000,
    tempoEstimadoMin: 30,
    tempoEstimadoMax: 50,
    abertoAgora: true,
  };
}

function resposta(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('PainelRestaurantes', () => {
  const fetchFalso = vi.fn<typeof fetch>();
  let restaurantesServidor: Restaurante[];
  let falharPerfisComStatus: number | null;
  let perderRespostaDoCadastro: boolean;
  let perderRespostaDosHorarios: boolean;
  let perderRespostaDoStatus: boolean;
  let falhaExclusao: 'rede' | 403 | 503 | null;
  let negarStatus: boolean;
  let falharCadastro: boolean;
  let falharEdicao: boolean;
  let falharListagem: boolean;
  let horariosServidor: Array<{ diaSemana: string; horaAbertura: string; horaFechamento: string }>;

  beforeEach(() => {
    vi.stubEnv('VITE_API_PERFIS_URL', ORIGEM_PERFIS);
    vi.stubEnv('VITE_API_RESTAURANTES_URL', ORIGEM);
    vi.stubGlobal('fetch', fetchFalso);
    definirSessaoAtual({
      accessToken: 'token-loja',
      refreshToken: 'refresh',
      tipo: 'LOJA',
      usuarioId: DONO,
      expiraEm: Date.now() + 60_000,
    });
    restaurantesServidor = [
      restaurante(1, DONO, 'Cantina da Praça'),
      restaurante(2, OUTRA_CONTA, 'Loja de outra pessoa'),
    ];
    perderRespostaDoCadastro = false;
    perderRespostaDosHorarios = false;
    perderRespostaDoStatus = false;
    falhaExclusao = null;
    negarStatus = false;
    falharCadastro = false;
    falharEdicao = false;
    falharListagem = false;
    falharPerfisComStatus = null;
    horariosServidor = [
      { diaSemana: 'SEGUNDA', horaAbertura: '09:00:00', horaFechamento: '18:00:00' },
    ];
    fetchFalso.mockImplementation(async (input, init) => {
      const url = String(input);
      const metodo = init?.method ?? 'GET';
      if (url === `${ORIGEM_PERFIS}/lojas/${DONO}/perfil`) {
        if (falharPerfisComStatus !== null) {
          return resposta(
            { erro: true, mensagem: 'Falha no serviço de Perfis.' },
            falharPerfisComStatus,
          );
        }

        return resposta({
          id: DONO,
          nome: 'Restaurante Pré-preenchido',
          descricao: 'Descrição vinda do Perfis',
          telefone: '81988887777',
          categoria: 'LANCHONETE',
          taxa_entrega: 0,
          tempo_estimado_min: 20,
          tempo_estimado_max: 40,
          endereco: {
            cep: '50000-000',
            logradouro: 'Rua do Perfis',
            numero: '15',
            bairro: 'Centro',
            cidade: 'Recife',
            uf: 'PE',
          },
        });
      }
      if (url === `${ORIGEM}/api/restaurantes` && metodo === 'GET') {
        if (falharListagem) {
          return resposta({ erro: true, mensagem: 'Serviço indisponível.' }, 503);
        }
        return resposta(restaurantesServidor.filter((r) => r.statusRestaurante !== 'INDISPONIVEL'));
      }
      if (url === `${ORIGEM}/api/restaurantes` && metodo === 'POST') {
        if (falharCadastro) return resposta({ erro: true, mensagem: 'CEP inválido.' }, 400);
        const dados = JSON.parse(String(init?.body)) as Omit<
          Restaurante,
          'restauranteId' | 'ownerUserId' | 'statusRestaurante' | 'abertoAgora'
        >;
        const novo = { ...restaurante(3, DONO, dados.restauranteNome), ...dados };
        restaurantesServidor = [...restaurantesServidor, novo];
        if (perderRespostaDoCadastro) throw new TypeError('Failed to fetch');
        return resposta(novo, 201);
      }
      if (url === `${ORIGEM}/api/restaurantes/1` && metodo === 'DELETE') {
        if (falhaExclusao === 403) {
          return resposta(
            { erro: true, mensagem: 'Usuário não é proprietário do restaurante.' },
            403,
          );
        }
        if (falhaExclusao === 503) return resposta({ erro: true, mensagem: 'Indisponível.' }, 503);
        restaurantesServidor = restaurantesServidor.map((r) =>
          r.restauranteId === 1 ? { ...r, statusRestaurante: 'INDISPONIVEL' } : r,
        );
        if (falhaExclusao === 'rede') throw new TypeError('Failed to fetch');
        return new Response(null, { status: 204 });
      }
      if (url === `${ORIGEM}/api/restaurantes/1` && metodo === 'PUT') {
        if (falharEdicao) {
          return resposta(
            { erro: true, mensagem: 'Usuário não é proprietário do restaurante.' },
            403,
          );
        }
        const dados = JSON.parse(String(init?.body)) as Partial<Restaurante>;
        restaurantesServidor = restaurantesServidor.map((r) =>
          r.restauranteId === 1 ? { ...r, ...dados } : r,
        );
        return resposta(restaurantesServidor[0]);
      }
      if (url === `${ORIGEM}/api/restaurantes/1/status` && metodo === 'PATCH') {
        if (negarStatus)
          return resposta(
            { erro: true, mensagem: 'Usuário não é proprietário do restaurante.' },
            403,
          );
        const body = JSON.parse(String(init?.body)) as {
          statusRestaurante: Restaurante['statusRestaurante'];
        };
        restaurantesServidor = restaurantesServidor.map((r) =>
          r.restauranteId === 1 ? { ...r, statusRestaurante: body.statusRestaurante } : r,
        );
        if (perderRespostaDoStatus) throw new TypeError('Failed to fetch');
        return resposta(restaurantesServidor[0]);
      }
      if (url === `${ORIGEM}/api/restaurantes/1/horarios` && metodo === 'GET')
        return resposta(horariosServidor);
      if (url === `${ORIGEM}/api/restaurantes/1/horarios` && metodo === 'PUT') {
        if (perderRespostaDosHorarios) throw new TypeError('Failed to fetch');
        horariosServidor = (JSON.parse(String(init?.body)) as { horarios: typeof horariosServidor })
          .horarios;
        return resposta(horariosServidor);
      }
      return resposta({ erro: true, mensagem: 'Rota inesperada.' }, 404);
    });
  });

  afterEach(() => {
    cleanup();
    onlineManager.setOnline(true);
    limparSessaoAtual();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchFalso.mockReset();
  });

  function abrirPainel(cliente = criarQueryClient(vi.fn())) {
    render(
      <ContextoAutenticacao.Provider
        value={{
          sessao: {
            accessToken: 'token-loja',
            refreshToken: 'refresh',
            tipo: 'LOJA',
            usuarioId: DONO,
            expiraEm: Date.now() + 60_000,
          },
          erro: null,
          entrar: vi.fn(async () => {}),
          concluirCallback: vi.fn(async () => '/'),
          sair: vi.fn(async () => {}),
          limparErro: vi.fn(),
        }}
      >
        <NotificacaoProvider>
          <QueryClientProvider client={cliente}>
            <MemoryRouter initialEntries={['/painel/restaurantes']}>
              <Routes>
                <Route path="/painel/restaurantes" element={<PainelRestaurantes />} />
              </Routes>
            </MemoryRouter>
          </QueryClientProvider>
        </NotificacaoProvider>
      </ContextoAutenticacao.Provider>,
    );
  }

  it('lista só os restaurantes do usuário e autentica a consulta', async () => {
    abrirPainel();
    expect(await screen.findByRole('heading', { name: 'Cantina da Praça' })).toBeTruthy();
    expect(screen.queryByText('Loja de outra pessoa')).toBeNull();
    expect(fetchFalso.mock.calls[0]?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer token-loja',
    });
  });

  it('mostra estado vazio quando a conta ainda não tem restaurantes', async () => {
    restaurantesServidor = [];
    abrirPainel();
    expect(await screen.findByText('Você ainda não tem restaurantes cadastrados.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cadastrar restaurante' })).toBeTruthy();
  });

  it('mostra erro da API e permite repetir a listagem', async () => {
    falharListagem = true;
    abrirPainel();
    expect(
      await screen.findByText(
        'A lista de restaurantes está indisponível no momento. Tente novamente em instantes.',
        {},
        { timeout: 5_000 },
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  async function preencherCadastro(usuario: ReturnType<typeof userEvent.setup>) {
    const valores: Record<string, string> = {
      'restaurante-nome': 'Bistrô do Recife',
      'restaurante-descricao': 'Pratos regionais',
      'restaurante-telefone': '81999990000',
      'restaurante-logradouro': 'Rua Nova',
      'restaurante-numero': '25',
      'restaurante-bairro': 'Boa Vista',
      'restaurante-cidade': 'Recife',
      'restaurante-estado': 'PE',
      'restaurante-cep': '50000-000',
      'restaurante-taxa': '5,50',
      'restaurante-tempo-min': '20',
      'restaurante-tempo-max': '40',
    };
    for (const [id, valor] of Object.entries(valores)) {
      const campo = document.getElementById(id) as HTMLInputElement;

      await usuario.clear(campo);
      await usuario.type(campo, valor);
    }
  }

  it('busca o cadastro sem confirmação ao reabrir, mesmo após uma edição bem-sucedida', async () => {
    const usuario = userEvent.setup();
    const cliente = criarQueryClient(vi.fn());
    perderRespostaDoCadastro = true;
    abrirPainel(cliente);
    await screen.findByRole('heading', { name: 'Cantina da Praça' });

    await usuario.click(screen.getByRole('button', { name: 'Novo restaurante' }));
    await preencherCadastro(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Cadastrar restaurante' }));
    await screen.findByText(ALTERACAO_NAO_CONFIRMADA);
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));

    await usuario.click(screen.getByRole('button', { name: 'Editar dados' }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await screen.findByText('Restaurante atualizado.');

    cleanup();
    abrirPainel(cliente);
    expect(await screen.findByRole('heading', { name: 'Bistrô do Recife' })).toBeTruthy();
  });

  it('preserva os horários digitados ao reconectar após um envio sem confirmação', async () => {
    const usuario = userEvent.setup();
    perderRespostaDosHorarios = true;
    abrirPainel();
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.click(screen.getByRole('button', { name: 'Editar horários' }));
    const abertura = await screen.findByLabelText('Abre');
    await usuario.clear(abertura);
    await usuario.type(abertura, '08:00');
    await usuario.click(screen.getByRole('button', { name: 'Salvar horários' }));
    await screen.findByText(ALTERACAO_NAO_CONFIRMADA);

    await act(async () => {
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });

    const leituras = fetchFalso.mock.calls.filter(
      ([url, opcoes]) => String(url).endsWith('/horarios') && opcoes?.method === 'GET',
    );
    expect(leituras).toHaveLength(1);
    expect(screen.getByLabelText('Abre')).toHaveProperty('value', '08:00');
  });

  it('cadastra restaurante enviando dados e token sem ownerUserId', async () => {
    const usuario = userEvent.setup();
    abrirPainel();
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.click(screen.getByRole('button', { name: 'Novo restaurante' }));
    await preencherCadastro(usuario);
    await usuario.selectOptions(screen.getByLabelText('Categoria'), 'COMIDA_REGIONAL');
    await usuario.click(screen.getByRole('button', { name: 'Cadastrar restaurante' }));

    expect(await screen.findByRole('heading', { name: 'Bistrô do Recife' })).toBeTruthy();
    const chamada = fetchFalso.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(chamada?.[1]?.headers).toMatchObject({ Authorization: 'Bearer token-loja' });
    expect(JSON.parse(String(chamada?.[1]?.body))).toMatchObject({
      restauranteNome: 'Bistrô do Recife',
      estado: 'PE',
      taxaEntrega: 550,
      pedidoMinimo: null,
      categoriaRestaurante: 'COMIDA_REGIONAL',
    });
    expect(JSON.parse(String(chamada?.[1]?.body))).not.toHaveProperty('ownerUserId');
  });

  it('mostra a validação 400 da API no formulário de cadastro', async () => {
    falharCadastro = true;
    const usuario = userEvent.setup();
    abrirPainel();
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.click(screen.getByRole('button', { name: 'Novo restaurante' }));
    const valores: Record<string, string> = {
      'restaurante-nome': 'Bistrô do Recife',
      'restaurante-descricao': 'Pratos regionais',
      'restaurante-telefone': '81999990000',
      'restaurante-logradouro': 'Rua Nova',
      'restaurante-numero': '25',
      'restaurante-bairro': 'Boa Vista',
      'restaurante-cidade': 'Recife',
      'restaurante-estado': 'PE',
      'restaurante-cep': '50000-000',
      'restaurante-taxa': '5,50',
      'restaurante-tempo-min': '20',
      'restaurante-tempo-max': '40',
    };
    for (const [id, valor] of Object.entries(valores)) {
      const campo = document.getElementById(id) as HTMLInputElement;

      await usuario.clear(campo);
      await usuario.type(campo, valor);
    }
    await usuario.click(screen.getByRole('button', { name: 'Cadastrar restaurante' }));
    expect((await screen.findByRole('alert')).textContent).toContain('CEP inválido.');
  });

  it('não mostra no cadastro reaberto o erro de um envio anterior', async () => {
    falharCadastro = true;
    const usuario = userEvent.setup();
    abrirPainel();
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.click(screen.getByRole('button', { name: 'Novo restaurante' }));
    const valores: Record<string, string> = {
      'restaurante-nome': 'Bistrô do Recife',
      'restaurante-descricao': 'Pratos regionais',
      'restaurante-telefone': '81999990000',
      'restaurante-logradouro': 'Rua Nova',
      'restaurante-numero': '25',
      'restaurante-bairro': 'Boa Vista',
      'restaurante-cidade': 'Recife',
      'restaurante-estado': 'PE',
      'restaurante-cep': '50000-000',
      'restaurante-taxa': '5,50',
      'restaurante-tempo-min': '20',
      'restaurante-tempo-max': '40',
    };
    for (const [id, valor] of Object.entries(valores)) {
      const campo = document.getElementById(id) as HTMLInputElement;

      await usuario.clear(campo);
      await usuario.type(campo, valor);
    }
    await usuario.click(screen.getByRole('button', { name: 'Cadastrar restaurante' }));
    expect(await screen.findByText('CEP inválido.')).toBeTruthy();

    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));
    await usuario.click(screen.getByRole('button', { name: 'Novo restaurante' }));
    expect(screen.queryByText('CEP inválido.')).toBeNull();
  });

  it('não mostra na edição reaberta o erro 403 de um envio anterior', async () => {
    falharEdicao = true;
    const usuario = userEvent.setup();
    abrirPainel();
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.click(screen.getByRole('button', { name: 'Editar dados' }));
    await usuario.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByText('Usuário não é proprietário do restaurante.')).toBeTruthy();

    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));
    await usuario.click(screen.getByRole('button', { name: 'Editar dados' }));
    expect(screen.queryByText('Usuário não é proprietário do restaurante.')).toBeNull();
  });

  it('edita os dados, converte taxa de centavos para reais e envia atualização autenticada', async () => {
    const usuario = userEvent.setup();
    abrirPainel();
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.click(screen.getByRole('button', { name: 'Editar dados' }));
    expect(screen.getByLabelText('Taxa de entrega (R$)')).toHaveProperty('value', '5');
    const campoNome = screen.getByLabelText('Nome');
    await usuario.clear(campoNome);
    await usuario.type(campoNome, 'Cantina Atualizada');
    await usuario.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByRole('heading', { name: 'Cantina Atualizada' })).toBeTruthy();
    const chamada = fetchFalso.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(chamada?.[1]?.headers).toMatchObject({ Authorization: 'Bearer token-loja' });
    expect(JSON.parse(String(chamada?.[1]?.body))).toMatchObject({
      restauranteNome: 'Cantina Atualizada',
      taxaEntrega: 500,
      pedidoMinimo: 2000,
    });
    expect(JSON.parse(String(chamada?.[1]?.body))).not.toHaveProperty('ownerUserId');
  });

  it('permite confirmar e reverter uma alteração de status cuja resposta não chegou', async () => {
    const usuario = userEvent.setup();
    const cliente = criarQueryClient(vi.fn());
    perderRespostaDoStatus = true;
    abrirPainel(cliente);
    await screen.findByRole('heading', { name: 'Cantina da Praça' });

    await usuario.selectOptions(screen.getByLabelText('Status'), 'FECHADO');
    await screen.findByText(ALTERACAO_NAO_CONFIRMADA);

    cleanup();
    abrirPainel(cliente);
    await waitFor(() => expect(screen.getByLabelText('Status')).toHaveProperty('value', 'FECHADO'));

    perderRespostaDoStatus = false;
    await usuario.selectOptions(screen.getByLabelText('Status'), 'ABERTO');
    await screen.findByText('Status do restaurante atualizado.');
    expect(screen.getByLabelText('Status')).toHaveProperty('value', 'ABERTO');
  });

  it('mantém a lista anterior e avisa quando a atualização da lista falha', async () => {
    const usuario = userEvent.setup();
    const cliente = criarQueryClient(vi.fn());
    cliente.setDefaultOptions({
      queries: { ...cliente.getDefaultOptions().queries, retry: false },
    });
    perderRespostaDoStatus = true;
    abrirPainel(cliente);
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.selectOptions(screen.getByLabelText('Status'), 'FECHADO');
    await screen.findByText(ALTERACAO_NAO_CONFIRMADA);

    falharListagem = true;
    cleanup();
    abrirPainel(cliente);
    await screen.findByText('Não foi possível atualizar a lista de restaurantes.');
    expect(screen.getByRole('heading', { name: 'Cantina da Praça' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('confirma a exclusão, remove só o restaurante escolhido e invalida as consultas públicas', async () => {
    const usuario = userEvent.setup();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const cliente = criarQueryClient(vi.fn());
    for (const chave of CHAVES_PUBLICAS) cliente.setQueryData(chave, []);
    const horariosDoOutroRestaurante = chavesRestaurantes.horarios(3);
    cliente.setQueryData(horariosDoOutroRestaurante, []);
    restaurantesServidor.push(restaurante(3, DONO, 'Bistrô do Recife'));
    abrirPainel(cliente);

    const botao = await screen.findByRole('button', {
      name: 'Excluir restaurante Cantina da Praça',
    });
    await usuario.click(botao);

    expect(confirmar).toHaveBeenCalledWith(
      expect.stringMatching(
        /Cantina da Praça.*vitrine.*Busca.*não poderá ser reativado pelo painel.*cardápio será preservado/,
      ),
    );
    expect(fetchFalso).toHaveBeenCalledWith(
      `${ORIGEM}/api/restaurantes/1`,
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ Authorization: 'Bearer token-loja' }),
      }),
    );
    await screen.findByText('Restaurante excluído.');
    expect(screen.queryByRole('heading', { name: 'Cantina da Praça' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Bistrô do Recife' })).toBeTruthy();
    for (const chave of CHAVES_PUBLICAS) {
      expect(cliente.getQueryState(chave)?.isInvalidated).toBe(true);
    }
    expect(cliente.getQueryState(horariosDoOutroRestaurante)?.isInvalidated).toBe(false);
  });

  it('não envia a exclusão se a loja cancela a confirmação e só oferece Aberto e Fechado', async () => {
    const usuario = userEvent.setup();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    abrirPainel();

    const botao = await screen.findByRole('button', {
      name: 'Excluir restaurante Cantina da Praça',
    });
    await usuario.click(botao);

    expect(confirmar).toHaveBeenCalledOnce();
    expect(fetchFalso.mock.calls.some(([, opcoes]) => opcoes?.method === 'DELETE')).toBe(false);
    expect(screen.getByRole('heading', { name: 'Cantina da Praça' })).toBeTruthy();
    expect(screen.getAllByRole('option').map((opcao) => opcao.textContent)).toEqual([
      'Aberto',
      'Fechado',
    ]);
  });

  it('mostra a mensagem 403 da exclusão e mantém o restaurante na lista', async () => {
    const usuario = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    falhaExclusao = 403;
    const cliente = criarQueryClient(vi.fn());
    for (const chave of CHAVES_PUBLICAS) cliente.setQueryData(chave, []);
    abrirPainel(cliente);

    const botao = await screen.findByRole('button', {
      name: 'Excluir restaurante Cantina da Praça',
    });
    await usuario.click(botao);

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Usuário não é proprietário do restaurante.',
    );
    expect(screen.getByRole('heading', { name: 'Cantina da Praça' })).toBeTruthy();
    for (const chave of CHAVES_PUBLICAS) {
      expect(cliente.getQueryState(chave)?.isInvalidated).toBe(false);
    }
  });

  it.each(['rede', 503] as const)(
    'pede para conferir uma exclusão sem confirmação (%s)',
    async (falha) => {
      const usuario = userEvent.setup();
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      falhaExclusao = falha;
      const cliente = criarQueryClient(vi.fn());
      for (const chave of CHAVES_PUBLICAS) cliente.setQueryData(chave, []);
      abrirPainel(cliente);

      const botao = await screen.findByRole('button', {
        name: 'Excluir restaurante Cantina da Praça',
      });
      await usuario.click(botao);

      expect((await screen.findByRole('alert')).textContent).toBe(ALTERACAO_NAO_CONFIRMADA);
      expect(screen.getByRole('heading', { name: 'Cantina da Praça' })).toBeTruthy();
      expect(
        fetchFalso.mock.calls.filter(([, opcoes]) => opcoes?.method === 'DELETE'),
      ).toHaveLength(1);

      for (const chave of CHAVES_PUBLICAS) {
        expect(cliente.getQueryState(chave)?.isInvalidated).toBe(true);
      }

      if (falha === 'rede') {
        cleanup();
        abrirPainel(cliente);
        await screen.findByText('Você ainda não tem restaurantes cadastrados.');
        expect(screen.queryByRole('heading', { name: 'Cantina da Praça' })).toBeNull();
      }
    },
  );

  it('envia a alteração de status autenticada e exibe a mensagem 403 da API', async () => {
    negarStatus = true;
    const usuario = userEvent.setup();
    abrirPainel();
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.selectOptions(screen.getByLabelText('Status'), 'FECHADO');

    expect((await screen.findByRole('alert')).textContent).toContain('não é proprietário');
    const chamada = fetchFalso.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(chamada?.[1]?.headers).toMatchObject({ Authorization: 'Bearer token-loja' });
    expect(JSON.parse(String(chamada?.[1]?.body))).toEqual({ statusRestaurante: 'FECHADO' });
  });

  it('carrega, edita e salva os horários usando token e corpo conforme o contrato', async () => {
    const usuario = userEvent.setup();
    abrirPainel();
    await screen.findByRole('heading', { name: 'Cantina da Praça' });
    await usuario.click(screen.getByRole('button', { name: 'Editar horários' }));
    await screen.findByRole('heading', { name: 'Horários de funcionamento' });
    await usuario.clear(screen.getByLabelText('Abre'));
    await usuario.type(screen.getByLabelText('Abre'), '08:00');
    await usuario.click(screen.getByRole('button', { name: 'Salvar horários' }));

    await waitFor(() => expect(horariosServidor[0]?.horaAbertura).toBe('08:00:00'));
    const chamada = fetchFalso.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(chamada?.[1]?.headers).toMatchObject({ Authorization: 'Bearer token-loja' });
    expect(JSON.parse(String(chamada?.[1]?.body))).toEqual({
      horarios: [{ diaSemana: 'SEGUNDA', horaAbertura: '08:00:00', horaFechamento: '18:00:00' }],
    });
  });

  it('abre o cadastro preenchido com os dados retornados pelo Perfis', async () => {
    const usuario = userEvent.setup();

    abrirPainel();

    await screen.findByRole('heading', { name: 'Cantina da Praça' });

    await usuario.click(screen.getByRole('button', { name: 'Novo restaurante' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Nome')).toHaveProperty('value', 'Restaurante Pré-preenchido');
    });

    expect(document.getElementById('restaurante-descricao')).toHaveProperty(
      'value',
      'Descrição vinda do Perfis',
    );
    expect(document.getElementById('restaurante-telefone')).toHaveProperty('value', '81988887777');
    expect(document.getElementById('restaurante-taxa')).toHaveProperty('value', '0');
    expect(document.getElementById('restaurante-cep')).toHaveProperty('value', '50000-000');
    expect(screen.getByLabelText('Categoria')).toHaveProperty('value', 'LANCHONETE');

    expect(fetchFalso).toHaveBeenCalledWith(
      `${ORIGEM_PERFIS}/lojas/${DONO}/perfil`,
      expect.objectContaining({
        method: 'GET',
      }),
    );
  });

  it.each([401, 404])('abre o cadastro vazio quando o Perfis responde %i', async (status) => {
    falharPerfisComStatus = status;

    const usuario = userEvent.setup();

    abrirPainel();

    await screen.findByRole('heading', { name: 'Cantina da Praça' });

    await usuario.click(screen.getByRole('button', { name: 'Novo restaurante' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Nome')).toHaveProperty('value', '');
    });

    expect(document.getElementById('restaurante-telefone')).toHaveProperty('value', '');
    expect(lerSessaoAtual()).not.toBeNull();
  });
});
