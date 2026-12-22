import { useEffect, useState } from 'react';
import { get } from './api.js';

// Nombre y versión del sistema: se pide una vez y se comparte entre el login y la barra superior.
let pedida = null;
export function useVersion() {
  const [v, setV] = useState(null);
  useEffect(() => {
    let vivo = true;
    pedida ??= get('/version').catch(() => { pedida = null; return null; });
    pedida.then((r) => vivo && r && setV(r));
    return () => { vivo = false; };
  }, []);
  return v;
}
