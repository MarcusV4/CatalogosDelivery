/** Limite das descrições de produto e de restaurante, igual ao do protótipo e ao do back (#126). */
export const TAMANHO_MAXIMO_DESCRICAO = 200;

/** Contador exibido abaixo do campo, como no protótipo: "45/200". */
export function contadorDeCaracteres(texto: string, maximo = TAMANHO_MAXIMO_DESCRICAO): string {
  return `${texto.length}/${maximo}`;
}
