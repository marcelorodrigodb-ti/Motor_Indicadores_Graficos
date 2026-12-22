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

const aSalida = async (f) => {
  const ids = JSON.parse(f.paneles);
  const nombres = await nombresDe(ids.filter((i) => Number.isInteger(i) && i >= 1 && i <= MAX_ID));
  return {
    id: f.id, token: f.token, nombre: f.nombre, segundos: f.segundos, expira: f.expira, activo: !!f.activo,
    tiene_clave: !!f.clave_hash, listada: !!f.listada, vistas: f.vistas, ultima_vista: f.ultima_vista, creado: f.creado, estado: estado(f),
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

async function limpiar({ nombre, paneles: lista, segundos, expira }) {
  const n = texto(nombre, 80);
  if (!n) throw falla(400, 'Escribe un nombre para la presentación.');
  if (!Array.isArray(lista) || !lista.length || lista.length > MAX_PANELES) throw falla(400, `Elige entre 1 y ${MAX_PANELES} paneles.`);
  const ids = [...new Set(lista.map(Number))];
  if (ids.some((i) => !Number.isInteger(i) || i < 1 || i > MAX_ID)) throw falla(400, 'Lista de paneles no válida.');
  const existentes = (await db.una('select count(*) as n from paneles where id = any($1::int[])', [ids])).n;
  if (existentes !== ids.length) throw falla(400, 'Alguno de los paneles ya no existe.');
  const seg = Number(segundos ?? 20);
  if (!Number.isInteger(seg) || seg < 5 || seg > 600) throw falla(400, 'El tiempo por panel debe estar entre 5 y 600 segundos.');
  let vence = null;
  if (expira !== null && expira !== undefined && expira !== '') {
    vence = typeof expira === 'number' ? expira : Date.parse(expira);
    if (!Number.isFinite(vence)) throw falla(400, 'La fecha de vencimiento no es válida.');
  }
  return { nombre: n, ids, seg, vence };
}

function revisarClave(clave) {
  if (typeof clave !== 'string' || clave.length < 6 || clave.length > 200) throw falla(400, 'La contraseña de la presentación debe tener al menos 6 caracteres.');
}

export async function crear(datos, usuarioId) {
  const { nombre, ids, seg, vence } = await limpiar(datos);
  if (vence !== null && vence <= Date.now()) throw falla(400, 'El vencimiento debe estar en el futuro.');
  let clave = '';
  if (datos.clave) { revisarClave(datos.clave); clave = hashClave(datos.clave); }
  return (await db.una('insert into presentaciones (token, nombre, paneles, segundos, clave_hash, expira, listada, creado_por) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id',
    [nuevoToken(), nombre, JSON.stringify(ids), seg, clave, vence, datos.listada ? 1 : 0, usuarioId])).id;
}

// «clave»: texto nuevo para cambiarla; «quitar_clave: true» para dejarla sin contraseña; sin ninguno, no se toca.
export async function actualizar(id, datos) {
  const actual = await fila(id);
  const { nombre, ids, seg, vence } = await limpiar(datos);
  let clave = actual.clave_hash;
  if (datos.quitar_clave) clave = '';
  else if (datos.clave) { revisarClave(datos.clave); clave = hashClave(datos.clave); }
  const activo = datos.activo === undefined ? actual.activo : datos.activo ? 1 : 0;
  const listada = datos.listada === undefined ? actual.listada : datos.listada ? 1 : 0;
  await db.ejecutar('update presentaciones set nombre = $1, paneles = $2, segundos = $3, clave_hash = $4, expira = $5, activo = $6, listada = $7 where id = $8',
    [nombre, JSON.stringify(ids), seg, clave, vence, activo, listada, id]);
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
    return { ...base, n_paneles: existentes.length, segundos: f.segundos, miniatura: existentes.length ? await paneles.miniaturaDe(existentes[0]) : [] };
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
  const ids = JSON.parse(f.paneles);
  const nombres = await nombresDe(ids.filter((i) => Number.isInteger(i) && i >= 1 && i <= MAX_ID));
  // Los paneles borrados desaparecen de la rotación sin avisar.
  return { ...base, segundos: f.segundos, paneles: ids.filter((i) => nombres.has(i)).map((i) => ({ id: i, nombre: nombres.get(i) })) };
}

export async function contarVista(f) {
  await db.ejecutar('update presentaciones set vistas = vistas + 1, ultima_vista = ahora_utc() where id = $1', [f.id]);
}

// Un panel de la presentación con sus datos, sin consultas ni orígenes.
export async function panelPublico(f, panelId) {
  if (!JSON.parse(f.paneles).includes(panelId)) throw falla(404, 'Ese panel no forma parte de la presentación.');
  const p = await paneles.obtener(panelId);
  const d = await paneles.datos(panelId, { publico: true });
  return {
    panel: { id: p.id, nombre: p.nombre, descripcion: p.descripcion, pestanas: p.pestanas, widgets: p.widgets.map(({ id, titulo, tipo, config, pos, pestana }) => ({ id, titulo, tipo, config, pos, pestana })) },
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
