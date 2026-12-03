import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { acordarServicos } from './services/acordarServicos';
import './styles/global.css';

// Render gratuito: os serviços dormem sem uso. Acorda os três juntos já ao abrir o site.
acordarServicos();

const raiz = document.getElementById('root');
if (!raiz) {
  throw new Error('Elemento #root não encontrado em index.html.');
}

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
