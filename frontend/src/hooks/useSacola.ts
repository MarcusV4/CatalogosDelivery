import { useContext } from 'react';
import { ContextoSacola, type ValorSacola } from '../context/sacolaContexto';

/** Sacola do cliente (um restaurante por vez), guardada no `sessionStorage`. Exige o `SacolaProvider`. */
export function useSacola(): ValorSacola {
  const contexto = useContext(ContextoSacola);
  if (!contexto) throw new Error('useSacola precisa estar dentro de <SacolaProvider>.');
  return contexto;
}
