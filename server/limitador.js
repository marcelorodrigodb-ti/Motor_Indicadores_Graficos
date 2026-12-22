// Límites de uso en memoria (ventana fija por minuto): frenan abusos y errores del navegador sin necesitar nada más.
import { falla } from './errores.js';

const ventanas = new Map(); // clave -> { n, hasta }

setInterval(() => {
  const ahora = Date.now();
  for (const [k, v] of ventanas) if (v.hasta <= ahora) ventanas.delete(k);
}, 60000).unref();

// «clave(req)» elige a quién se cuenta (por defecto la dirección). Pasado «max», responde 429 con Retry-After.
export function limitar({ nombre, max, ventanaMs = 60000, clave = (req) => req.socket.remoteAddress || '?' }) {
  return (req, res, next) => {
    const k = `${nombre}:${clave(req)}`;
    const ahora = Date.now();
    let v = ventanas.get(k);
    if (!v || v.hasta <= ahora) { v = { n: 0, hasta: ahora + ventanaMs }; ventanas.set(k, v); }
    if (ventanas.size > 50000) ventanas.clear(); // tope de memoria ante direcciones inventadas
    v.n += 1;
    if (v.n > max) {
      res.set('Retry-After', String(Math.ceil((v.hasta - ahora) / 1000)));
      return next(falla(429, 'Demasiadas peticiones seguidas. Espera un momento e inténtalo de nuevo.'));
    }
    next();
  };
}

// Por usuario con sesión (y por dirección si aún no hay).
export const porUsuario = (req) => (req.usuario ? `u${req.usuario.id}` : req.socket.remoteAddress || '?');
