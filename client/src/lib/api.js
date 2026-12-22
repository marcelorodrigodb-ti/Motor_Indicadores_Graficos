// Llamadas a la API del servidor. Los errores llegan como Error con el mensaje del servidor.
export const EVENTO_SESION_VENCIDA = 'motor:sesion-vencida';

// «archivo»: un File (por ejemplo una imagen) que se envía tal cual, con su propio tipo, en lugar de JSON.
async function pedir(metodo, ruta, cuerpo, archivo) {
  let res;
  try {
    res = await fetch(`/api${ruta}`, {
      method: metodo,
      credentials: 'same-origin',
      headers: archivo ? { 'Content-Type': archivo.type } : cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: archivo ?? (cuerpo === undefined ? undefined : JSON.stringify(cuerpo)),
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor.');
  }
  let datos = null;
  try { datos = await res.json(); } catch { /* respuesta sin JSON */ }
  if (!res.ok) {
    // 401 fuera del login: la sesión caducó o se cerró en otro lado.
    // (Las presentaciones públicas no usan sesión: su 401 es «falta la contraseña de la presentación».)
    if (res.status === 401 && !ruta.startsWith('/auth/') && !ruta.startsWith('/publico/')) window.dispatchEvent(new Event(EVENTO_SESION_VENCIDA));
    const error = new Error(datos?.error || `Error ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return datos;
}

export const get = (ruta) => pedir('GET', ruta);
export const post = (ruta, datos) => pedir('POST', ruta, datos ?? {});
export const put = (ruta, datos) => pedir('PUT', ruta, datos ?? {});
export const patch = (ruta, datos) => pedir('PATCH', ruta, datos ?? {});
export const del = (ruta) => pedir('DELETE', ruta);
export const subir = (ruta, archivo) => pedir('POST', ruta, undefined, archivo);
