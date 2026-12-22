// Biblioteca de imágenes: se suben desde el sistema y se guardan en la base (PostgreSQL, columna bytea).
// Solo PNG, JPEG, WebP y GIF. El tipo se decide mirando los bytes del archivo (nunca por lo que diga el navegador)
// y no se admite SVG, porque puede llevar scripts. Cada imagen se pide por un nombre secreto («ref») que no se puede
// adivinar contando desde 1.
import crypto from 'node:crypto';
import { db } from './store.js';
import { falla } from './errores.js';
import { MAX_IMAGEN_MB } from './config.js';
import { nivelDe } from './paneles.js';

export const TIPOS = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const MAX_BYTES = MAX_IMAGEN_MB * 1024 * 1024;
const MAX_TOTAL_BYTES = 500 * 1024 * 1024; // tope de toda la biblioteca
const MAX_LADO = 12000; // píxeles por lado
const MAX_PIXELES = 80e6; // una imagen con millones de píxeles de más le cuesta mucho memoria al navegador
export const REF_RE = /^[\w-]{16,40}$/;

// ---------- Reconocer la imagen por sus bytes ----------
// Devuelve { tipo, ancho, alto } o null si el archivo no es una imagen de las admitidas (o está dañado).
export function medir(b) {
  if (!Buffer.isBuffer(b) || b.length < 24) return null;
  let tipo; let ancho; let alto;
  if (b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) { // PNG
    if (b.length < 33 || b.readUInt32BE(8) !== 13 || b.toString('latin1', 12, 16) !== 'IHDR') return null;
    tipo = 'image/png'; ancho = b.readUInt32BE(16); alto = b.readUInt32BE(20);
  } else if (b.toString('latin1', 0, 6) === 'GIF87a' || b.toString('latin1', 0, 6) === 'GIF89a') { // GIF
    tipo = 'image/gif'; ancho = b.readUInt16LE(6); alto = b.readUInt16LE(8);
  } else if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) { // JPEG: se recorren los bloques hasta el que trae las medidas
    tipo = 'image/jpeg';
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const m = b[i + 1];
      if (m === 0xff) { i += 1; continue; }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; } // marcas sin contenido
      if (m === 0xda) break; // empieza la imagen y no hubo medidas
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { alto = b.readUInt16BE(i + 5); ancho = b.readUInt16BE(i + 7); break; }
      i += 2 + b.readUInt16BE(i + 2);
    }
  } else if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') { // WebP
    tipo = 'image/webp';
    const formato = b.toString('latin1', 12, 16);
    if (formato === 'VP8 ' && b.length >= 30 && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) { ancho = b.readUInt16LE(26) & 0x3fff; alto = b.readUInt16LE(28) & 0x3fff; }
    else if (formato === 'VP8L' && b.length >= 25 && b[20] === 0x2f) { const v = b.readUInt32LE(21); ancho = (v & 0x3fff) + 1; alto = ((v >>> 14) & 0x3fff) + 1; }
    else if (formato === 'VP8X' && b.length >= 30) { ancho = 1 + b.readUIntLE(24, 3); alto = 1 + b.readUIntLE(27, 3); }
  }
  if (!tipo || !Number.isInteger(ancho) || !Number.isInteger(alto) || ancho < 1 || alto < 1) return null;
  if (ancho > MAX_LADO || alto > MAX_LADO || ancho * alto > MAX_PIXELES) return null;
  return { tipo, ancho, alto };
}

// Nombre para mostrar: sin caracteres raros ni la extensión.
export function limpiarNombre(v) {
  const n = (typeof v === 'string' ? v : '')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\.(png|jpe?g|webp|gif)$/i, '').trim();
  return n.slice(0, 80);
}

const salida = ({ creado_por, ...f }, usuario) => ({ ...f, propia: creado_por === usuario.id, puede_borrar: creado_por === usuario.id || usuario.rol === 'admin' });

const COLUMNAS = 'i.id, i.ref, i.nombre, i.tipo, i.tamano, i.ancho, i.alto, i.creado, i.creado_por, u.usuario as autor';

// Qué tableros usa cada imagen (por su ref dentro de los widgets guardados): ref -> [{ id, nombre, visible }].
// «visible»: si la persona que pregunta puede ver ese tablero (a los demás se les dice cuántos son, pero no su nombre).
async function usosPorRef(usuario) {
  const usos = new Map();
  const filas = await db.todas(`select p.id, p.nombre, p.visibilidad, p.creado_por, p.widgets,
      (select nivel from paneles_acceso a where a.panel_id = p.id and a.usuario_id = $1) as nivel_acceso
    from paneles p where position('"imagen":"' in p.widgets) > 0 order by lower(p.nombre), p.id`, [usuario.id]);
  for (const p of filas) {
    let widgets = [];
    try { widgets = JSON.parse(p.widgets); } catch { continue; }
    const visible = !!nivelDe(p, usuario, p.nivel_acceso);
    for (const ref of new Set(widgets.map((w) => w?.config?.imagen).filter((r) => typeof r === 'string' && r))) {
      if (!usos.has(ref)) usos.set(ref, []);
      usos.get(ref).push({ id: p.id, nombre: p.nombre, visible });
    }
  }
  return usos;
}

export async function listar(usuario) {
  const [filas, usos] = await Promise.all([
    db.todas(`select ${COLUMNAS} from imagenes i left join usuarios u on u.id = i.creado_por order by i.id desc`),
    usosPorRef(usuario),
  ]);
  const total = filas.reduce((s, f) => s + f.tamano, 0);
  return { imagenes: filas.map((f) => { const u = usos.get(f.ref) || []; return { ...salida(f, usuario), n_usos: u.length, usada_en: u.filter((t) => t.visible).map(({ id, nombre }) => ({ id, nombre })) }; }), total_bytes: total, max_bytes: MAX_BYTES, max_total_bytes: MAX_TOTAL_BYTES, tipos: TIPOS };
}

export async function subir(buffer, nombre, usuario) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw falla(400, 'Elige una imagen para subir.');
  if (buffer.length > MAX_BYTES) throw falla(413, `La imagen pesa demasiado: el máximo es ${MAX_IMAGEN_MB} MB.`);
  const info = medir(buffer);
  if (!info) throw falla(415, 'El archivo no es una imagen válida. Se aceptan PNG, JPG, WebP y GIF.');
  const usado = (await db.una('select coalesce(sum(tamano), 0) as n from imagenes')).n;
  if (usado + buffer.length > MAX_TOTAL_BYTES) throw falla(413, 'La biblioteca de imágenes está llena. Elimina alguna que ya no uses.');
  const ref = crypto.randomBytes(18).toString('base64url');
  const sha = crypto.createHash('sha256').update(buffer).digest('hex');
  const fila = await db.una(`insert into imagenes (ref, nombre, tipo, tamano, ancho, alto, sha256, datos, creado_por)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id, ref, nombre, tipo, tamano, ancho, alto, creado, creado_por`,
  [ref, limpiarNombre(nombre) || 'Imagen', info.tipo, buffer.length, info.ancho, info.alto, sha, buffer, usuario.id]);
  return { ...salida(fila, usuario), autor: usuario.usuario, n_usos: 0 };
}

// Los bytes de una imagen, para mostrarla. null si no existe.
export async function leer(ref) {
  if (!REF_RE.test(String(ref))) return null;
  return (await db.una('select tipo, datos, sha256 from imagenes where ref = $1', [String(ref)])) || null;
}

async function propia(ref, usuario) {
  const f = REF_RE.test(String(ref)) ? await db.una('select id, ref, nombre, creado_por from imagenes where ref = $1', [String(ref)]) : undefined;
  if (!f) throw falla(404, 'La imagen no existe.');
  if (f.creado_por !== usuario.id && usuario.rol !== 'admin') throw falla(403, 'Solo quien subió la imagen (o un administrador) puede hacer esto.');
  return f;
}

export async function renombrar(ref, nombre, usuario) {
  const f = await propia(ref, usuario);
  const n = limpiarNombre(nombre);
  if (!n) throw falla(400, 'Escribe un nombre para la imagen.');
  await db.ejecutar('update imagenes set nombre = $1 where id = $2', [n, f.id]);
  return { antes: f.nombre, despues: n };
}

// No se borra una imagen que algún tablero está usando: dejaría un hueco. Se dice cuáles la usan (solo los que esta persona puede ver).
export async function eliminar(ref, usuario) {
  const f = await propia(ref, usuario);
  const aguja = JSON.stringify({ imagen: f.ref }).slice(1, -1);
  const usan = await db.todas(`select p.id, p.nombre, p.visibilidad, p.creado_por,
      (select nivel from paneles_acceso a where a.panel_id = p.id and a.usuario_id = $2) as nivel_acceso
    from paneles p where position($1 in p.widgets) > 0 order by lower(p.nombre)`, [aguja, usuario.id]);
  if (usan.length) {
    const visibles = usan.filter((p) => nivelDe(p, usuario, p.nivel_acceso)).map((p) => `«${p.nombre}»`);
    const otros = usan.length - visibles.length;
    const lista = [...visibles.slice(0, 5), ...(visibles.length > 5 ? [`${visibles.length - 5} más`] : [])];
    const donde = lista.length ? `: ${lista.join(', ')}${otros ? ` y ${otros} que no puedes ver` : ''}` : '';
    throw falla(409, `No se puede eliminar: ${usan.length === 1 ? 'la usa 1 tablero' : `la usan ${usan.length} tableros`}${donde}. Quítala de esos tableros primero.`);
  }
  await db.ejecutar('delete from imagenes where id = $1', [f.id]);
  return f.nombre;
}
