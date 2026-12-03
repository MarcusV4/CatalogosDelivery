import { origemDoServico, type Servico } from './config';

const SERVICOS: readonly Servico[] = ['busca', 'restaurantes', 'cardapio'];

/**
 * No plano gratuito do Render, um serviço parado só começa a acordar quando recebe uma
 * requisição, e a Busca só chama Restaurantes e Cardápio depois de acordar: as esperas se somam
 * (issue #95). Chamar o health dos três ao abrir o site faz os três acordarem ao mesmo tempo.
 *
 * `no-cors`: a resposta não é lida (e o health não precisa de CORS); basta a requisição chegar.
 * Falhas são ignoradas: é só um "despertador", a tela não depende dele.
 */
export function acordarServicos(buscar: typeof fetch = fetch): void {
  for (const servico of SERVICOS) {
    let origem: string;
    try {
      origem = origemDoServico(servico);
    } catch {
      continue; // variável VITE_API_* não configurada: nada a acordar
    }
    void buscar(`${origem}/actuator/health`, { mode: 'no-cors', cache: 'no-store' }).catch(
      () => undefined,
    );
  }
}
