import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get, post, EVENTO_SESION_VENCIDA } from './api.js';

const Contexto = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [vencida, setVencida] = useState(false);

  useEffect(() => {
    // La vista pública (/p y /p/…) no usa sesión: no hace falta preguntar quién es.
    if (window.location.pathname === '/p' || window.location.pathname.startsWith('/p/')) setCargando(false);
    else get('/auth/yo').then((r) => setUsuario(r.usuario)).catch(() => setUsuario(null)).finally(() => setCargando(false));
    const alVencer = () => { setUsuario(null); setVencida(true); };
    window.addEventListener(EVENTO_SESION_VENCIDA, alVencer);
    return () => window.removeEventListener(EVENTO_SESION_VENCIDA, alVencer);
  }, []);

  const entrar = useCallback(async (usuarioNombre, clave, recordar) => {
    const r = await post('/auth/login', { usuario: usuarioNombre, clave, recordar });
    setVencida(false);
    setUsuario(r.usuario);
  }, []);

  const salir = useCallback(async () => {
    await post('/auth/logout').catch(() => {});
    setUsuario(null);
  }, []);

  // Vuelve a leer al usuario (por ejemplo, tras elegir la contraseña propia).
  const refrescar = useCallback(() => get('/auth/yo').then((r) => setUsuario(r.usuario)).catch(() => setUsuario(null)), []);

  const valor = useMemo(() => ({
    usuario, cargando, vencida, entrar, salir, refrescar,
    puedeEditar: !!usuario && usuario.rol !== 'lector',
  }), [usuario, cargando, vencida, entrar, salir, refrescar]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useAuth = () => useContext(Contexto);
