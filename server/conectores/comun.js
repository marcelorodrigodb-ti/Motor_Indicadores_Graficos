// Piezas que comparten los conectores: validación de campos, mensajes de red y conversión de
// documentos (MongoDB, APIs HTTP) a filas con columnas tipadas.
import { falla } from '../errores.js';

export const HOST_RE = /^[A-Za-z0-9._:-]{1,255}$/;
const SIN_CONTROL = /[\0\r\n]/;

// ---------- Campos de un origen ----------
// Cada conector declara sus campos (nombre, etiqueta, tipo, obligatorio…). El servidor valida con esa
// misma lista y el navegador arma el formulario con ella.
//   tipo: 'texto' | 'numero' | 'select' | 'area' | 'booleano'
export function limpiarCampos(entrada, campos) {
  const salida = {};
  for (const c of campos) {
    const crudo = entrada?.[c.nombre];
    const vacio = crudo === undefined || crudo === null || crudo === '';
    if (c.tipo === 'booleano') { salida[c.nombre] = crudo === undefined ? !!c.defecto : crudo === true; continue; }
    if (c.tipo === 'numero') {
      const n = vacio ? (c.opcional ? 0 : Number(c.defecto ?? NaN)) : Number(crudo);
      const min = c.min ?? 1;
      const max = c.max ?? 65535;
      const valido = Number.isInteger(n) && ((c.opcional && n === 0) || (n >= min && n <= max));
      if (!valido) throw falla(400, `${c.etiqueta} no es válido.`);
      salida[c.nombre] = n;
      continue;
    }
    let v = typeof crudo === 'string' ? crudo.trim() : '';
    if (!v && c.defecto !== undefined) v = String(c.defecto);
    if (c.tipo === 'select') {
      if (!c.opciones.some(([valor]) => valor === v)) throw falla(400, `${c.etiqueta} no es válido.`);
      salida[c.nombre] = v;
      continue;
    }
    if (!v) {
      if (c.obligatorio) throw falla(400, `${c.etiqueta} es obligatorio.`);
      salida[c.nombre] = '';
      continue;
    }
    if (v.length > (c.max ?? 128) || (c.tipo !== 'area' && SIN_CONTROL.test(v)) || v.includes('\0')) {
      throw falla(400, `${c.etiqueta} tiene caracteres no permitidos o es demasiado largo.`);
    }
    if (c.patron && !c.patron.test(v)) throw falla(400, c.mensajePatron || `${c.etiqueta} no es válido.`);
    salida[c.nombre] = v;
  }
  return salida;
}

// Lo que se envía al navegador de cada campo (sin expresiones regulares).
export const campoPublico = ({ nombre, etiqueta, tipo, obligatorio, defecto, opciones, ayuda, ejemplo, opcional }) =>
  ({ nombre, etiqueta, tipo, obligatorio: !!obligatorio, defecto, opciones, ayuda, ejemplo, opcional: !!opcional });

export const SSL_OPCIONES = [['disable', 'Sin cifrar'], ['require', 'Cifrado'], ['verify', 'Cifrado y verificado']];

export const CAMPO_HOST = {
  nombre: 'host', etiqueta: 'Servidor', tipo: 'texto', obligatorio: true, ejemplo: '192.168.1.10', max: 255,
  patron: HOST_RE, mensajePatron: 'El servidor no es válido.',
};
export const CAMPO_PUERTO = (defecto) => ({ nombre: 'puerto', etiqueta: 'Puerto', tipo: 'numero', defecto, obligatorio: true });
export const CAMPO_SSL = { nombre: 'ssl', etiqueta: 'Cifrado (SSL)', tipo: 'select', opciones: SSL_OPCIONES, defecto: 'disable' };

// Un servidor que empiece con «-» podría leerse como opción de conexión.
export function revisarHost(host) {
  if (host.startsWith('-')) throw falla(400, 'El servidor no es válido.');
}

// Direcciones de «metadatos» de la nube y de enlace local: nadie las necesita para leer datos y filtran credenciales del servidor.
export function destinoProhibido(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  return /^169\.254\./.test(h) || h === 'metadata.google.internal' || h === 'metadata' || /^fe80:/.test(h) || h === 'fd00:ec2::254' || h === '100.100.100.200';
}

// ---------- Errores de red ----------
const MENSAJES_RED = {
  ECONNREFUSED: 'El servidor rechazó la conexión (¿servidor o puerto incorrectos?).',
  ENOTFOUND: 'No se encontró el servidor.',
  EAI_AGAIN: 'No se pudo resolver el nombre del servidor.',
  ETIMEDOUT: 'El servidor tardó demasiado en responder.',
  EHOSTUNREACH: 'No hay ruta hacia el servidor.',
  ECONNRESET: 'El servidor cortó la conexión.',
};
export const mensajeRed = (err) => MENSAJES_RED[err?.code] || null;

// ---------- Documentos → filas tipadas ----------
const ISO = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;
const NUMERICOS_BSON = new Set(['Long', 'Int32', 'Double', 'Decimal128']);
const MAX_COLUMNAS = 100;
const MAX_TEXTO = 1000;

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !Buffer.isBuffer(v) && !v._bsontype;

// Un valor simple listo para una celda: número, texto, fecha ISO o null.
function simple(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'bigint') return Number(v);
  if (typeof v === 'boolean') return v;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString();
  if (Buffer.isBuffer(v) || v._bsontype === 'Binary') return '(binario)';
  if (NUMERICOS_BSON.has(v._bsontype)) { const n = Number(String(v)); return Number.isFinite(n) ? n : null; }
  if (v._bsontype) return String(v);
  if (typeof v === 'object') {
    return JSON.stringify(v, function (clave, valor) {
      const crudo = this[clave];
      return crudo?._bsontype ? String(crudo) : typeof valor === 'bigint' ? Number(valor) : valor;
    }).slice(0, MAX_TEXTO);
  }
  return String(v).slice(0, MAX_TEXTO);
}

// Aplana subdocumentos hasta dos niveles: {a:{b:1}} → {'a.b':1}.
function aplanar(objeto, prefijo = '', profundidad = 0, salida = {}) {
  for (const [clave, valor] of Object.entries(objeto)) {
    if (clave === '__proto__') continue;
    const nombre = prefijo + clave;
    if (esObjeto(valor) && profundidad < 2 && !clave.includes('.') && Object.keys(valor).length) aplanar(valor, `${nombre}.`, profundidad + 1, salida);
    else salida[nombre] = simple(valor);
  }
  return salida;
}

// De una lista de objetos (o de valores sueltos) a { columnas, filas, truncado }. El tipo de cada columna
// se deduce de todos sus valores; si se mezclan, queda como texto.
export function filasDesdeObjetos(lista, limite) {
  const truncado = lista.length > limite;
  const planas = (truncado ? lista.slice(0, limite) : lista).map((d) => (esObjeto(d) ? aplanar(d) : { valor: simple(d) }));
  const tipos = new Map(); // columna -> Set de tipos vistos
  for (const f of planas) {
    for (const [col, v] of Object.entries(f)) {
      if (!tipos.has(col)) { if (tipos.size >= MAX_COLUMNAS) continue; tipos.set(col, new Set()); }
      if (v === null) continue;
      tipos.get(col).add(typeof v === 'number' ? 'numero' : typeof v === 'string' && ISO.test(v) ? 'tiempo' : 'texto');
    }
  }
  const columnas = [...tipos].map(([nombre, vistos]) => ({ nombre, tipo: vistos.size === 1 ? [...vistos][0] : 'texto' }));
  const filas = planas.map((f) => {
    const o = {};
    for (const c of columnas) {
      const v = f[c.nombre] ?? null;
      o[c.nombre] = v === null || c.tipo !== 'texto' ? v : String(v);
    }
    return o;
  });
  return { columnas, filas, truncado };
}

// Comprueba que las columnas devueltas por una consulta SQL no se repitan.
export function sinRepetidas(nombres) {
  const repetida = nombres.find((n, i) => nombres.indexOf(n) !== i);
  if (repetida) throw falla(400, `La columna «${repetida}» está repetida: ponle un alias distinto con AS.`);
  if (nombres.includes('__proto__')) throw falla(400, 'Nombre de columna no permitido.');
}

// Arma las filas como objetos a partir de filas en arreglo.
export function comoObjetos(nombres, filas, convertir) {
  return filas.map((fila) => {
    const o = {};
    nombres.forEach((n, i) => { o[n] = convertir ? convertir(fila[i], i) : fila[i]; });
    return o;
  });
}

// Agrupa filas planas (tabla, columna, tipo) en [{ nombre, columnas, ejemplo }].
export function agruparTablas(filas, ejemplo, referencia) {
  const mapa = new Map();
  for (const { tabla, columna, tipo, tipoDb } of filas) {
    if (!mapa.has(tabla)) mapa.set(tabla, { nombre: tabla, columnas: [], ...(referencia ? { referencia: referencia(tabla) } : {}), ejemplo: ejemplo(tabla) });
    mapa.get(tabla).columnas.push({ nombre: columna, tipo, tipoDb });
  }
  return [...mapa.values()];
}
