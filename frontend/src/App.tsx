import { RouterProvider } from 'react-router-dom';
import { NotificacaoProvider } from './context/NotificacaoProvider';
import { AutenticacaoProvider } from './context/AutenticacaoProvider';
import { ProvedorConsultas } from './context/ProvedorConsultas';
import { SacolaProvider } from './context/SacolaProvider';
import { roteador } from './rotas';

export default function App() {
  return (
    <NotificacaoProvider>
      <AutenticacaoProvider>
        <ProvedorConsultas>
          <SacolaProvider>
            <RouterProvider router={roteador} />
          </SacolaProvider>
        </ProvedorConsultas>
      </AutenticacaoProvider>
    </NotificacaoProvider>
  );
}
