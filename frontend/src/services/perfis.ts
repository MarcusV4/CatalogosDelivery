
import { requisitar } from './http';
import type { CategoriaRestaurante, DadosRestaurante } from './restaurantes';

interface RespostaLojaPerfis {
  id: string;
  nome?: string | null;
  descricao?: string | null;
  telefone?: string | null;
  url_imagem?: string | null;
  categoria?: string | null;
  taxa_entrega?: number | null;
  tempo_estimado_min?: number | null;
  tempo_estimado_max?: number | null;
  endereco?: {
    cep?: string | null;
    logradouro?: string | null;
    numero?: string | null;
    complemento?: string | null;
    bairro?: string | null;
    cidade?: string | null;
    uf?: string | null;
  } | null;
}

const CATEGORIAS_PERFIS: Record<string, CategoriaRestaurante> = {
  BRASILEIRA: 'COMIDA_BRASILEIRA',
  PIZZARIA: 'PIZZARIA',
  HAMBURGUERIA: 'HAMBURGUERIA',
  JAPONESA: 'COMIDA_JAPONESA',
  CHINESA: 'COMIDA_CHINESA',
  ITALIANA: 'COMIDA_ITALIANA',
  ARABE: 'COMIDA_ARABE',
  MEXICANA: 'COMIDA_MEXICANA',
  PADARIA: 'PADARIA',
  DOCERIA: 'DOCERIA',
  SORVETERIA: 'SORVETERIA',
  ACAI: 'ACAI',
  LANCHONETE: 'LANCHONETE',
  SAUDAVEL: 'COMIDA_SAUDAVEL',
  ACAITERIA: 'ACAI',
};

/** Converte os dados da loja em sugestões para o formulário do Catálogo. */
export function mapearLojaParaRestaurante(
    loja: RespostaLojaPerfis,
): Partial<DadosRestaurante> {
  const endereco = loja.endereco;

  return {
    ...(loja.nome ? { restauranteNome: loja.nome } : {}),
    ...(loja.descricao ? { restauranteDesc: loja.descricao } : {}),
    ...(loja.telefone ? { restauranteTelefone: loja.telefone } : {}),
    ...(loja.url_imagem ? { urlImagem: loja.url_imagem } : {}),
    ...(loja.categoria && CATEGORIAS_PERFIS[loja.categoria]
        ? { categoriaRestaurante: CATEGORIAS_PERFIS[loja.categoria] }
        : {}),
    ...(loja.taxa_entrega != null ? { taxaEntrega: loja.taxa_entrega } : {}),
    ...(loja.tempo_estimado_min != null
        ? { tempoEstimadoMin: loja.tempo_estimado_min }
        : {}),
    ...(loja.tempo_estimado_max != null
        ? { tempoEstimadoMax: loja.tempo_estimado_max }
        : {}),
    ...(endereco?.cep ? { cep: endereco.cep } : {}),
    ...(endereco?.logradouro ? { logradouro: endereco.logradouro } : {}),
    ...(endereco?.numero ? { numero: endereco.numero } : {}),
    ...(endereco?.complemento ? { complemento: endereco.complemento } : {}),
    ...(endereco?.bairro ? { bairro: endereco.bairro } : {}),
    ...(endereco?.cidade ? { cidade: endereco.cidade } : {}),
    ...(endereco?.uf ? { estado: endereco.uf } : {}),
  };
}

/** Consulta o perfil no serviço de Perfis. Falhas não impedem o cadastro. */
export async function buscarSugestaoRestaurante(
    usuarioId: string,
    signal?: AbortSignal,
): Promise<Partial<DadosRestaurante> | null> {
  if (!import.meta.env.VITE_API_PERFIS_URL?.trim()) return null;

  try {
    const loja = await requisitar<RespostaLojaPerfis>(
        'perfis',
        `/lojas/${encodeURIComponent(usuarioId)}/perfil`,
        {
          exigirAutenticacao: true,
          signal,
          timeoutMs: 5000,
        },
    );

    return mapearLojaParaRestaurante(loja);
  } catch {
    // O formulário continua disponível mesmo se o Perfis falhar.
    return null;
  }
}
