import { origemDoServico, type Servico } from './config';

// O Checkout simulado também dorme no Render; acordá-lo já ao abrir o site poupa a espera na sacola.
const SERVICOS: readonly Servico[] = ['busca', 'restaurantes', 'cardapio', 'carrinho', 'pedidos'];

/**
 * No plano gratuito do Render, um serviço parado só começa a acordar quando recebe uma
 * requisição, e a Busca só chama Restaurantes e Cardápio depois de acordar: as esperas se somam
 * (issue #95). Chamar o health de todos ao abrir o site faz todos acordarem ao mesmo tempo.
 *
 * `no-cors`: a resposta não é lida (e o health não precisa de CORS); basta a requisição chegar.
 * Falhas são ignoradas: é só um "despertador", a tela não depende dele.
 */
export function acordarServicos(buscar: typeof fetch = fetch): void {
  const origens = new Set<string>();
  for (const servico of SERVICOS) {
    let origem: string;
    try {
      origem = origemDoServico(servico);
    } catch {
      continue; // variável VITE_API_* não configurada: nada a acordar
    }
    if (origens.has(origem)) continue;
    origens.add(origem);
    void buscar(`${origem}/actuator/health`, { mode: 'no-cors', cache: 'no-store' }).catch(
      () => undefined,
    );
  }
}
