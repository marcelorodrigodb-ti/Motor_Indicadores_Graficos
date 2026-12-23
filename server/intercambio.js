// Galería de tableros: duplicar, exportar a un archivo JSON e importar desde uno.
// El archivo no lleva claves ni direcciones de los orígenes: solo su nombre y tipo, para que quien importa
// elija con qué origen propio se conecta cada uno.
import { db, transaccion } from './store.js';
import { falla } from './errores.js';
import { listar as listarOrigenes } from './origenes.js';
import { aRejillaFina, obtener, crear, guardar } from './paneles.js';

export const FORMATO = 'motor-grafico/tablero';
const VERSION_FORMATO = 1;

// Tablero listo para guardar, con los orígenes cambiados por referencias («o1», «o2»…).
export async function exportar(id) {
  const p = await obtener(id);
  const origenes = await listarOrigenes();
  const usados = new Map(); // id del origen -> ref
  const ref = (origenId) => {
    if (!Number.isInteger(origenId)) return null;
    if (!usados.has(origenId)) usados.set(origenId, `o${usados.size + 1}`);
    return usados.get(origenId);
  };
  const widgets = p.widgets.map(({ origen_id, ...w }) => ({ ...w, origen_ref: ref(origen_id) }));
  const variables = p.ajustes.variables.map(({ origen_id, ...v }) => ({ ...v, origen_ref: ref(origen_id) }));
  const lista = [...usados].map(([origenId, r]) => {
    const o = origenes.find((x) => x.id === origenId);
    return o ? { ref: r, nombre: o.nombre, tipo: o.tipo } : { ref: r, nombre: '(origen eliminado)', tipo: '' };
  });
  return {
    formato: FORMATO, version: VERSION_FORMATO, exportado: new Date().toISOString(),
    nombre: p.nombre, descripcion: p.descripcion, pestanas: p.pestanas,
    ajustes: { rango: p.ajustes.rango, variables, rejilla: 2 }, widgets, origenes: lista,
  };
}

const esObjeto = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Crea un tablero desde un archivo exportado. «mapa»: ref del archivo -> id de un origen de esta instalación (o null).
export async function importar(datos, mapa, usuarioId) {
  if (!esObjeto(datos) || datos.formato !== FORMATO) throw falla(400, 'El archivo no es un tablero exportado por Motor Gráfico.');
  if (datos.version !== VERSION_FORMATO) throw falla(400, 'La versión del archivo no es compatible.');
  if (!Array.isArray(datos.widgets) || !Array.isArray(datos.origenes)) throw falla(400, 'El archivo está incompleto.');
  const elegido = esObjeto(mapa) ? mapa : {};

  const resueltos = new Map(); // ref -> id local
  for (const o of datos.origenes) {
    if (!esObjeto(o) || typeof o.ref !== 'string') throw falla(400, 'El archivo tiene un origen mal formado.');
    const destino = elegido[o.ref];
    if (destino === null || destino === undefined || destino === '') { resueltos.set(o.ref, null); continue; }
    const n = Number(destino);
    const local = Number.isInteger(n) && n >= 1 && n <= 2147483647 ? await db.una('select id, tipo from origenes where id = $1', [n]) : undefined;
    if (!local) throw falla(400, `El origen elegido para «${String(o.nombre).slice(0, 60)}» no existe.`);
    if (local.tipo !== o.tipo) throw falla(400, `«${String(o.nombre).slice(0, 60)}» es de tipo ${o.tipo || 'desconocido'}: solo se puede conectar con un origen del mismo tipo.`);
    resueltos.set(o.ref, local.id);
  }
  const idLocal = (ref) => (typeof ref === 'string' && resueltos.has(ref) ? resueltos.get(ref) : null);

  const viejos = !(esObjeto(datos.ajustes) && datos.ajustes.rejilla === 2); // archivos anteriores a la rejilla fina
  const widgets = (viejos ? aRejillaFina(datos.widgets.filter(esObjeto)) : datos.widgets).map((w) => {
    if (!esObjeto(w)) throw falla(400, 'El archivo tiene un widget mal formado.');
    const { origen_ref, origen_id: _descartado, ...resto } = w;
    return { ...resto, origen_id: idLocal(origen_ref) };
  });
  const ajustes = esObjeto(datos.ajustes) ? {
    ...datos.ajustes,
    variables: (Array.isArray(datos.ajustes.variables) ? datos.ajustes.variables : []).map((v) => {
      if (!esObjeto(v)) throw falla(400, 'El archivo tiene una variable mal formada.');
      const { origen_ref, origen_id: _descartado, ...resto } = v;
      return { ...resto, origen_id: idLocal(origen_ref) };
    }),
  } : undefined;

  // Un tablero que no se puede guardar (datos inválidos) no deja nada a medias.
  return transaccion(async (tx) => {
    const nuevo = await crear({ nombre: datos.nombre, descripcion: datos.descripcion }, usuarioId, tx);
    await guardar(nuevo, { nombre: datos.nombre, descripcion: datos.descripcion, widgets, pestanas: datos.pestanas, ajustes, version: 1 }, tx);
    const sinOrigen = (await obtener(nuevo, tx)).widgets.filter((w) => w.origen_id === null).length;
    return { id: nuevo, sin_origen: sinOrigen };
  });
}

export async function duplicar(id, usuarioId) {
  const p = await obtener(id);
  const nombre = `${p.nombre.slice(0, 70)} (copia)`;
  return transaccion(async (tx) => {
    const nuevo = await crear({ nombre, descripcion: p.descripcion }, usuarioId, tx);
    await guardar(nuevo, { nombre, descripcion: p.descripcion, widgets: p.widgets, pestanas: p.pestanas, ajustes: p.ajustes, version: 1 }, tx);
    return nuevo;
  });
}
