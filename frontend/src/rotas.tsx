import { createBrowserRouter, Navigate } from 'react-router-dom';
import { EstadoMensagem } from './components/EstadoMensagem';
import { Layout } from './components/Layout';
import { RotaProtegida } from './components/RotaProtegida';
import { Home } from './pages/Home';
import { EntradaOAuth, Login, RetornoOAuth } from './pages/Login';
import { NaoEncontrada } from './pages/NaoEncontrada';
import { PainelCardapio } from './pages/PainelCardapio';
import { PainelRestaurantes } from './pages/PainelRestaurantes';
import { PaginaPedido } from './pages/Pedido';
import { PaginaRestaurante } from './pages/Restaurante';
import { PaginaSacola } from './pages/Sacola';

export const roteador = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: (
      <Layout>
        <EstadoMensagem
          tipo="erro"
          titulo="Algo deu errado."
          descricao="Recarregue a página. Se o problema continuar, avise a equipe."
        />
      </Layout>
    ),
    children: [
      { index: true, element: <Home /> },
      { path: 'login', element: <Login /> },
      // O front da Identidade manda para <nosso domínio>/entrar depois do cadastro e do "Entrar".
      { path: 'entrar', element: <EntradaOAuth /> },
      { path: 'oauth/callback', element: <RetornoOAuth /> },
      { path: 'restaurante/:id', element: <PaginaRestaurante /> },
      // Sacola e pedido: o login (conta CLIENTE) é pedido dentro das páginas, não por uma guarda.
      { path: 'sacola', element: <PaginaSacola /> },
      { path: 'pedido/:id', element: <PaginaPedido /> },
      {
        path: 'painel',
        element: <RotaProtegida />,
        children: [
          { index: true, element: <Navigate to="restaurantes" replace /> },
          { path: 'restaurantes', element: <PainelRestaurantes /> },
          {
            path: 'restaurantes/:restauranteId/cardapio',
            element: <PainelCardapio />,
          },
          { path: '*', element: <NaoEncontrada /> },
        ],
      },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
]);
