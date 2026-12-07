/** Caminhos das páginas do front, para montar links sem repetir o texto da rota. */
export const caminhos = {
  restaurante: (id: number) => `/restaurante/${id}`,
  sacola: '/sacola',
  pedido: (id: string) => `/pedido/${id}`,
};

export function ehEntradaPeloPerfil({ pathname, search }: { pathname: string; search: string }) {
  return /^\/entrar\/*$/i.test(pathname) && new URLSearchParams(search).get('origem') === 'perfil';
}
