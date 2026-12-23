// Presentaciones públicas: un enlace secreto que muestra una lista de paneles en rotación, sin iniciar
// sesión. Quien tiene el enlace ve los datos de esos paneles y nada más: nunca se entregan las consultas
// ni los orígenes. Se puede proteger con contraseña, darle fecha de vencimiento, desactivar o renovar el enlace.
import crypto from 'node:crypto';
import { db } from './store.js';
import { falla } from './errores.js';
import { SECRETO, HTTPS } from './config.js';
import { hashClave, verificarClave, bloqueada, anotarFallo, olvidarFallos, ipDe } from './auth.js';
import * as paneles from './paneles.js';

const MAX_PANELES = 20;
const MAX_ITEMS = 40;
const MAX_ID = 2147483647;
const TOKEN_RE = /^[\w-]{20,64}$/;
const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const nuevoToken = () => crypto.randomBytes(24).toString('base64url');

function estado(f) {
  if (!f.activo) return 'desactivada';
  if (f.expira && f.expira <= Date.now()) return 'vencida';
  return 'activa';
}

// Nombre de cada panel que existe (los que ya no existen no aparecen).
const nombresDe = async (ids) => new Map((await db.todas('select id, nombre from paneles where id = any($1::int[])', [ids])).map((p) => [p.id, p.nombre]));

// Nombre de cada pestaña de cada panel: id de panel -> Map(id de pestaña -> nombre).
// Un panel sin pestañas guardadas tiene una sola, «Principal» (id t1), igual que en el editor de paneles.
const leerPestanas = (json) => { let l; try { l = JSON.parse(json || '[]'); } catch { l = []; } return Array.isArray(l) && l.length ? l : [{ id: 't1', nombre: 'Principal' }]; };
const pestanasNombres = async (ids) => new Map((await db.todas('select id, pestanas from paneles where id = any($1::int[])', [ids])).map((p) => [p.id, new Map(leerPestanas(p.pestanas).map((t) => [t.id, t.nombre]))]));

const aSalida = async (f) => {
  const ids = JSON.parse(f.paneles);
  const nombres = await nombresDe(ids.filter((i) => Number.isInteger(i) && i >= 1 && i <= MAX_ID));
  const tabs = await pestanasNombres(ids.filter((i) => Number.isInteger(i) && i >= 1 && i <= MAX_ID));
  const items = (await itemsDe(f)).map((i) => ({ panel: i.panel, nombre: nombres.get(i.panel) ?? null, pestana: i.pestana, pestana_nombre: tabs.get(i.panel)?.get(i.pestana) ?? null, seg: i.seg ?? null }));
  return {
    id: f.id, token: f.token, nombre: f.nombre, segundos: f.segundos, items, expira: f.expira, activo: !!f.activo,
    tiene_clave: !!f.clave_hash, listada: !!f.listada, vistas: f.vistas, pantallas: pantallasConectadas(f.id), ultima_vista: f.ultima_vista, creado: f.creado, estado: estado(f),
    paneles: ids.map((id) => ({ id, nombre: nombres.get(id) ?? null })), // null: el panel ya no existe
  };
};

export async function listar() {
  const filas = await db.todas('select * from presentaciones order by creado desc, id desc');
  return Promise.all(filas.map(aSalida));
}

async function fila(id) {
  const f = await db.una('select * from presentaciones where id = $1', [id]);
  if (!f) throw falla(404, 'La presentación no existe.');
  return f;
}

const detalleDe = (f) => { try { const d = JSON.parse(f.detalle || '{}'); return d && typeof d === 'object' ? d : {}; } catch { return {}; } };
const pestanasDe = async (id) => leerPestanas((await db.una('select pestanas from paneles where id = $1', [id]))?.pestanas);

// Una presentación es una lista ordenada de «diapositivas»: cada una es un panel con UNA de sus pestañas y, si se quiere, su propio tiempo.
// El mismo panel puede aparecer varias veces con pestañas distintas. Se guarda en «detalle» como {"items":[{panel, pestana, seg?}]}.
// Las presentaciones anteriores (sin «items») se leen como una diapositiva por cada pestaña de cada panel.
async function itemsDe(f) {
  const d = detalleDe(f);
  if (Array.isArray(d.items)) return d.items;
  const salida = [];
  for (const id of JSON.parse(f.paneles).filter((i) => Number.isInteger(i))) {
    const tabs = (await pestanasDe(id)).map((t) => t.id);
    const elegidas = Array.isArray(d[id]?.pestanas) && d[id].pestanas.length ? tabs.filter((t) => d[id].pestanas.includes(t)) : tabs;
    for (const t of elegidas.length ? elegidas : tabs.slice(0, 1)) salida.push({ panel: id, pestana: t, ...(d[id]?.seg ? { seg: d[id].seg } : {}) });
  }
  return salida;
}

async function limpiar({ nombre, paneles: lista, segundos, expira, detalle, items }) {
  const n = texto(nombre, 80);
  if (!n) throw falla(400, 'Escribe un nombre para la presentación.');
  const seg = Number(segundos ?? 20);
  if (!Number.isInteger(seg) || seg < 5 || seg > 600) throw falla(400, 'El tiempo por panel debe estar entre 5 y 600 segundos.');
  let vence = null;
  if (expira !== null && expira !== undefined && expira !== '') {
    vence = typeof expira === 'number' ? expira : Date.parse(expira);
    if (!Number.isFinite(vence)) throw falla(400, 'La fecha de vencimiento no es válida.');
  }
  let crudos;
  if (Array.isArray(items) && items.length) crudos = items.map((i) => ({ panel: Number(i?.panel), pestana: i?.pestana, seg: i?.seg }));
  else {
    // Forma antigua (lista de paneles y, opcional, detalle por panel): cada pestaña elegida pasa a ser una diapositiva.
    if (!Array.isArray(lista) || !lista.length || lista.length > MAX_PANELES) throw falla(400, 'Agrega al menos un panel.');
    crudos = [];
    for (const id of [...new Set(lista.map(Number))]) {
      if (!Number.isInteger(id) || id < 1 || id > MAX_ID) throw falla(400, 'Lista de paneles no válida.');
      const d = detalle && typeof detalle === 'object' ? detalle[id] : null;
      const tabs = (await pestanasDe(id)).map((t) => t.id);
      const elegidas = Array.isArray(d?.pestanas) && d.pestanas.length ? tabs.filter((t) => d.pestanas.includes(t)) : tabs;
      for (const t of elegidas.length ? elegidas : tabs.slice(0, 1)) crudos.push({ panel: id, pestana: t, seg: d?.seg });
    }
  }
  if (!crudos.length || crudos.length > MAX_ITEMS) throw falla(400, `Agrega entre 1 y ${MAX_ITEMS} diapositivas.`);
  const salida = [];
  const cache = new Map();
  for (const c of crudos) {
    if (!Number.isInteger(c.panel) || c.panel < 1 || c.panel > MAX_ID) throw falla(400, 'Lista de paneles no válida.');
    if (!cache.has(c.panel)) cache.set(c.panel, (await db.una('select 1 as ok from paneles where id = $1', [c.panel])) ? (await pestanasDe(c.panel)).map((t) => t.id) : null);
    const tabs = cache.get(c.panel);
    if (!tabs) throw falla(400, 'Alguno de los paneles ya no existe.');
    const pestana = tabs.includes(c.pestana) ? c.pestana : tabs[0];
    if (!pestana) throw falla(400, 'Un panel no tiene pestañas.');
    const item = { panel: c.panel, pestana };
    if (c.seg !== undefined && c.seg !== null && c.seg !== '') {
      const t = Number(c.seg);
      if (!Number.isInteger(t) || t < 5 || t > 600) throw falla(400, 'El tiempo de cada diapositiva debe estar entre 5 y 600 segundos.');
      if (t !== seg) item.seg = t;
    }
    salida.push(item);
  }
  const ids = [...new Set(salida.map((i) => i.panel))];
  return { nombre: n, ids, seg, vence, det: { items: salida } };
}

function revisarClave(clave) {
  if (typeof clave !== 'string' || clave.length < 6 || clave.length > 200) throw falla(400, 'La contraseña de la presentación debe tener al menos 6 caracteres.');
}

export async function crear(datos, usuarioId) {
  const { nombre, ids, seg, vence, det } = await limpiar(datos);
  if (vence !== null && vence <= Date.now()) throw falla(400, 'El vencimiento debe estar en el futuro.');
  let clave = '';
  if (datos.clave) { revisarClave(datos.clave); clave = hashClave(datos.clave); }
  return (await db.una('insert into presentaciones (token, nombre, paneles, segundos, detalle, clave_hash, expira, listada, creado_por) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id',
    [nuevoToken(), nombre, JSON.stringify(ids), seg, JSON.stringify(det), clave, vence, datos.listada ? 1 : 0, usuarioId])).id;
}

// «clave»: texto nuevo para cambiarla; «quitar_clave: true» para dejarla sin contraseña; sin ninguno, no se toca.
export async function actualizar(id, datos) {
  const actual = await fila(id);
  const { nombre, ids, seg, vence, det } = await limpiar(datos);
  let clave = actual.clave_hash;
  if (datos.quitar_clave) clave = '';
  else if (datos.clave) { revisarClave(datos.clave); clave = hashClave(datos.clave); }
  const activo = datos.activo === undefined ? actual.activo : datos.activo ? 1 : 0;
  const listada = datos.listada === undefined ? actual.listada : datos.listada ? 1 : 0;
  await db.ejecutar('update presentaciones set nombre = $1, paneles = $2, segundos = $3, detalle = $4, clave_hash = $5, expira = $6, activo = $7, listada = $8 where id = $9',
    [nombre, JSON.stringify(ids), seg, JSON.stringify(det), clave, vence, activo, listada, id]);
}

// Un token nuevo deja inservible el enlace anterior (por ejemplo, si se filtró).
export async function renovarEnlace(id) {
  await fila(id);
  await db.ejecutar('update presentaciones set token = $1 where id = $2', [nuevoToken(), id]);
}

export async function eliminar(id) {
  if (!(await db.ejecutar('delete from presentaciones where id = $1', [id])).cambios) throw falla(404, 'La presentación no existe.');
}

// ---------- Lado público ----------
// Lista de las presentaciones que el administrador marcó como «listadas»: nombre y enlace, y para las que no tienen
// contraseña también cuántos paneles rotan, cada cuánto y un esquema (sin datos ni títulos) del primero para la tarjeta.
// Las que tienen contraseña también aparecen, pero no muestran nada de su contenido y siguen pidiéndola al abrirlas.
export async function listaPublica() {
  const filas = (await db.todas('select * from presentaciones where listada = 1 order by lower(nombre), id')).filter((f) => estado(f) === 'activa');
  return Promise.all(filas.map(async (f) => {
    const base = { token: f.token, nombre: f.nombre, protegida: !!f.clave_hash };
    if (base.protegida) return base;
    const ids = JSON.parse(f.paneles).filter((i) => Number.isInteger(i) && i >= 1 && i <= MAX_ID);
    const hay = await nombresDe(ids);
    const existentes = ids.filter((i) => hay.has(i));
    const items = (await itemsDe(f)).filter((i) => hay.has(i.panel));
    return { ...base, n_paneles: items.length, segundos: f.segundos, miniatura: existentes.length ? await paneles.miniaturaDe(items[0]?.panel ?? existentes[0]) : [] };
  }));
}

const NO_DISPONIBLE = 'La presentación no existe o ya no está disponible.';

export async function porToken(token) {
  if (!TOKEN_RE.test(String(token))) throw falla(404, NO_DISPONIBLE);
  const f = await db.una('select * from presentaciones where token = $1', [String(token)]);
  if (!f || estado(f) !== 'activa') throw falla(404, NO_DISPONIBLE);
  return f;
}

// El permiso de una presentación con contraseña va en una cookie firmada, limitada a la ruta de ese enlace.
// Si se cambia la contraseña o se renueva el enlace, las cookies anteriores dejan de valer.
const firma = (f, exp) => crypto.createHmac('sha256', SECRETO).update(`pres|${f.token}|${f.clave_hash}|${exp}`).digest('base64url');
const NOMBRE_COOKIE = 'mg_pub';

function leerCookie(req) {
  for (const parte of String(req.headers.cookie || '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === NOMBRE_COOKIE) return parte.slice(i + 1).trim();
  }
  return '';
}

export function tieneAcceso(f, req) {
  if (!f.clave_hash) return true;
  const [exp, sello] = leerCookie(req).split('.');
  if (!exp || !sello || Number(exp) < Date.now()) return false;
  const esperado = Buffer.from(firma(f, exp));
  const recibido = Buffer.from(sello);
  return esperado.length === recibido.length && crypto.timingSafeEqual(esperado, recibido);
}

export function entrar(f, req, res, clave) {
  if (!f.clave_hash) return;
  const llave = `pub:${ipDe(req)}:${f.id}`;
  if (bloqueada(llave)) throw falla(429, 'Demasiados intentos. Espera 15 minutos.');
  if (!verificarClave(clave, f.clave_hash)) {
    anotarFallo(llave);
    throw falla(401, 'Contraseña incorrecta.');
  }
  olvidarFallos(llave);
  const exp = Date.now() + 12 * 3600e3;
  res.setHeader('Set-Cookie', `${NOMBRE_COOKIE}=${exp}.${firma(f, exp)}; Path=/api/publico/${f.token}; HttpOnly; SameSite=Lax; Max-Age=${12 * 3600}${HTTPS ? '; Secure' : ''}`);
}

export async function resumenPublico(f, acceso) {
  const base = { nombre: f.nombre, requiere_clave: !!f.clave_hash, acceso };
  if (!acceso) return base;
  const ids = JSON.parse(f.paneles).filter((i) => Number.isInteger(i) && i >= 1 && i <= MAX_ID);
  const nombres = await nombresDe(ids);
  const tabs = await pestanasNombres(ids);
  // Cada diapositiva es un panel con una de sus pestañas. Los paneles borrados desaparecen de la rotación sin avisar;
  // si se borró la pestaña elegida se muestra la primera del panel.
  const diapositivas = (await itemsDe(f)).filter((i) => nombres.has(i.panel)).map((i) => {
    const t = tabs.get(i.panel);
    const pestana = t?.has(i.pestana) ? i.pestana : [...(t?.keys() || [])][0];
    return { id: i.panel, nombre: nombres.get(i.panel), pestana, pestana_nombre: t?.get(pestana) ?? '', segundos: i.seg ?? f.segundos };
  });
  return { ...base, segundos: f.segundos, paneles: diapositivas, rev: revisionDe(f, diapositivas) };
}

// Pantallas conectadas ahora: cada pantalla avisa cada ~30 s con un identificador propio; cuenta si avisó en los últimos 75 s.
const latidos = new Map(); // id de presentación -> Map(id de pantalla -> última hora)
const VIGENCIA_LATIDO = 75000;
// «Revisión» de lo que muestra una presentación: si cambia (se suman paneles, cambia el orden, los tiempos, el nombre…)
// las pantallas abiertas lo notan en su siguiente aviso y se actualizan solas. «recargar» fuerza además una recarga completa.
const recargas = new Map(); // id de presentación -> hora de la última orden de recarga
export const ordenarRecarga = (id) => recargas.set(id, Date.now());
const revisionDe = (f, diapositivas) => crypto.createHash('sha1').update(JSON.stringify([f.nombre, f.segundos, f.activo, f.expira, !!f.clave_hash, diapositivas])).digest('hex').slice(0, 12);
export const estadoRefresco = async (f) => ({ rev: (await resumenPublico(f, true)).rev, recarga: recargas.get(f.id) || 0 });
export function latido(f, idPantalla) {
  const id = typeof idPantalla === 'string' ? idPantalla.replace(/[^\w-]/g, '').slice(0, 40) : '';
  if (!id) return;
  if (!latidos.has(f.id)) latidos.set(f.id, new Map());
  latidos.get(f.id).set(id, Date.now());
}
const pantallasConectadas = (presentacionId) => {
  const m = latidos.get(presentacionId);
  if (!m) return 0;
  const limite = Date.now() - VIGENCIA_LATIDO;
  for (const [k, t] of m) if (t < limite) m.delete(k);
  return m.size;
};

export async function contarVista(f) {
  await db.ejecutar('update presentaciones set vistas = vistas + 1, ultima_vista = ahora_utc() where id = $1', [f.id]);
}

// Un panel de la presentación con sus datos, sin consultas ni orígenes.
export async function panelPublico(f, panelId) {
  if (!JSON.parse(f.paneles).includes(panelId)) throw falla(404, 'Ese panel no forma parte de la presentación.');
  const p = await paneles.obtener(panelId);
  const d = await paneles.datos(panelId, { publico: true });
  const elegidas = (await itemsDe(f)).filter((i) => i.panel === panelId).map((i) => i.pestana); // solo las pestañas usadas en la presentación
  const pestanas = elegidas.length ? p.pestanas.filter((t) => elegidas.includes(t.id)) : p.pestanas;
  const visibles = new Set(pestanas.map((t) => t.id));
  return {
    panel: { id: p.id, nombre: p.nombre, descripcion: p.descripcion, pestanas, widgets: p.widgets.filter((w) => visibles.has(w.pestana)).map(({ id, titulo, tipo, config, pos, pestana }) => ({ id, titulo, tipo, config, pos, pestana })) },
    minuto: d.minuto,
    proxima: d.proxima,
    actualizar_min: p.ajustes.actualizar_min,
    rango: d.rango.etiqueta,
    widgets: d.widgets,
  };
}

// ¿Alguno de los paneles de esta presentación usa la imagen? Solo entonces un visitante sin sesión puede pedirla.
export async function usaImagen(f, ref) {
  const ids = JSON.parse(f.paneles).filter((i) => Number.isInteger(i) && i >= 1 && i <= MAX_ID);
  if (!ids.length || !/^[\w-]{16,40}$/.test(String(ref))) return false;
  const aguja = JSON.stringify({ imagen: String(ref) }).slice(1, -1); // "imagen":"…" tal como queda en el JSON guardado
  return !!(await db.una('select 1 from paneles where id = any($1::int[]) and position($2 in widgets) > 0', [ids, aguja]));
}
