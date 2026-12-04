import { describe, expect, it, vi, beforeEach } from 'vitest';
import { mapearLojaParaRestaurante, buscarSugestaoRestaurante } from './perfis';
import { requisitar } from './http';

vi.mock('./http', () => ({
    requisitar: vi.fn(),
}));

const requisitarMock = vi.mocked(requisitar);

describe('serviço de Perfis', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv('VITE_API_PERFIS_URL', 'http://localhost:8001');
    });

    it('mapeia os dados da loja, incluindo telefone, categoria e taxa de entrega zero', () => {
        const loja = {
            id: 'loja-123',
            nome: 'Minha Pizzaria',
            descricao: 'Pizzas artesanais',
            telefone: '81999990000',
            url_imagem: 'https://exemplo.com/imagem.png',
            categoria: 'PIZZARIA',
            taxa_entrega: 0,
            tempo_estimado_min: 30,
            tempo_estimado_max: 50,
            endereco: {
                cep: '50000-000',
                logradouro: 'Rua A',
                numero: '10',
                complemento: 'Sala 2',
                bairro: 'Centro',
                cidade: 'Recife',
                uf: 'PE',
            },
        };

        const resultado = mapearLojaParaRestaurante(loja);

        expect(resultado).toMatchObject({
            restauranteNome: 'Minha Pizzaria',
            restauranteDesc: 'Pizzas artesanais',
            restauranteTelefone: '81999990000',
            urlImagem: 'https://exemplo.com/imagem.png',
            categoriaRestaurante: 'PIZZARIA',
            taxaEntrega: 0,
            tempoEstimadoMin: 30,
            tempoEstimadoMax: 50,
            cep: '50000-000',
            logradouro: 'Rua A',
            numero: '10',
            complemento: 'Sala 2',
            bairro: 'Centro',
            cidade: 'Recife',
            estado: 'PE',
        });

        expect(resultado).not.toHaveProperty('email');
        expect(resultado).not.toHaveProperty('cpf_cnpj');
    });

    it.each([
        ['LANCHONETE', 'LANCHONETE'],
        ['SAUDAVEL', 'COMIDA_SAUDAVEL'],
        ['ACAITERIA', 'ACAI'],
    ])('converte a categoria %s corretamente', (categoria, esperado) => {
        const resultado = mapearLojaParaRestaurante({
            id: 'loja-123',
            categoria,
        });

        expect(resultado.categoriaRestaurante).toBe(esperado);
    });

    it('consulta o endpoint de perfil da loja usando autenticação', async () => {
        requisitarMock.mockResolvedValue({
            id: 'loja-123',
            nome: 'Minha Pizzaria',
            taxa_entrega: 500,
        });

        await buscarSugestaoRestaurante('loja-123');

        expect(requisitarMock).toHaveBeenCalledWith(
            'perfis',
            '/lojas/loja-123/perfil',
            expect.objectContaining({
                exigirAutenticacao: true,
                timeoutMs: 5000,
            }),
        );
    });

    it('retorna null quando o serviço de Perfis falha', async () => {
        requisitarMock.mockRejectedValue(new Error('Serviço indisponível'));

        await expect(buscarSugestaoRestaurante('loja-123')).resolves.toBeNull();
    });
});
