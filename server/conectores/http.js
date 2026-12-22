// Conector HTTP/JSON: una API en línea como fuente de datos. El origen guarda la dirección base y la
// autenticación; cada widget indica la ruta a pedir y, si hace falta, dónde está la lista de datos.
//
//   GET /ventas?desde=2026-01-01
//   datos: data.items
//
// Protecciones: solo GET (POST solo si el origen lo permite), la ruta nunca sale de la dirección base,
// sin redirecciones, tamaño y tiempo máximos, y se rechazan direcciones locales de enlace (169.254.x.x,
// donde viven los servicios de metadatos de la nube).
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import { falla } from '../errores.js';
import { TIEMPO_CONSULTA_MS } from '../config.js';
import { limpiarCampos, mensajeRed, filasDesdeObjetos } from './comun.js';

const MAX_RESPUESTA = 10 * 1024 * 1024;
const TIEMPO_MS = Math.min(TIEMPO_CONSULTA_MS, 20000);

const CAMPOS = [
  { nombre: 'url', etiqueta: 'Dirección base', tipo: 'texto', obligatorio: true, max: 500, ejemplo: 'https://api.ejemplo.com/v1' },
  {
    nombre: 'autenticacion', etiqueta: 'Autenticación', tipo: 'select', defecto: 'ninguna',
    opciones: [['ninguna', 'Ninguna'], ['bearer', 'Token (Bearer)'], ['cabecera', 'Clave en una cabecera'], ['basica', 'Usuario y contraseña (Basic)'], ['parametro', 'Clave en la dirección (?clave=…)']],
  },
  { nombre: 'auth_nombre', etiqueta: 'Nombre de la cabecera, del parámetro o usuario', tipo: 'texto', max: 128, ejemplo: 'X-Api-Key', ayuda: 'Solo para «cabecera», «parámetro» y «Basic».' },
  { nombre: 'cabeceras', etiqueta: 'Otras cabeceras (JSON)', tipo: 'area', max: 2000, ejemplo: '{"Accept": "application/json"}' },
  { nombre: 'ruta_datos', etiqueta: 'Ruta de la lista de datos', tipo: 'texto', max: 200, ejemplo: 'data.items', ayuda: 'Vacío: la respuesta ya es una lista, o se detecta sola.' },
  { nombre: 'ruta_prueba', etiqueta: 'Ruta para probar la conexión', tipo: 'texto', max: 300, ejemplo: '/status', ayuda: 'Vacío: se pide la dirección base.' },
  { nombre: 'permitir_post', etiqueta: 'Permitir POST', tipo: 'booleano', defecto: false, ayuda: 'Solo si la API usa POST para consultar (búsquedas). Un POST puede modificar datos en el servicio.' },
  { nombre: 'verificar_tls', etiqueta: 'Verificar el certificado HTTPS', tipo: 'booleano', defecto: true },
];

export const meta = {
  etiqueta: 'API HTTP / JSON', lenguaje: 'http', campos: CAMPOS, secreto: 'Token o contraseña', destino: ['url', 'autenticacion', 'auth_nombre'],
  ayudaConsulta: 'Ruta a pedir, por ejemplo «GET /ventas?desde=2026-01-01». Opcional: una segunda línea «datos: ruta.de.la.lista».',
  ejemploConsulta: 'GET /ventas?desde=2026-01-01\ndatos: data.items',
};

const CABECERAS_PROHIBIDAS = new Set(['host', 'content-length', 'transfer-encoding', 'connection', 'cookie', 'authorization', 'accept-encoding', 'upgrade']);

// Rechaza nombres que apuntan a la red de enlace local o a los servicios de metadatos de la nube.
const esEnlaceLocal = (ip) => {
  if (net.isIPv4(ip)) return ip.startsWith('169.254.') || ip === '0.0.0.0';
  if (net.isIPv6(ip)) return /^fe[89ab]/i.test(ip) || ip === '::' || /^::ffff:169\.254\./i.test(ip);
  return false;
};
const NOMBRES_METADATOS = /^(metadata\.google\.internal|metadata\.goog|instance-data(\.ec2\.internal)?)$/i;

export function limpiar(entrada) {
  const config = limpiarCampos(entrada, CAMPOS);
  let url;
  try { url = new URL(config.url); } catch { throw falla(400, 'La dirección base no es válida.'); }
  if (!/^https?:$/.test(url.protocol)) throw falla(400, 'La dirección debe empezar con http:// o https://.');
  if (url.username || url.password) throw falla(400, 'No escribas usuario ni contraseña en la dirección: usa la autenticación del origen.');
  if (url.search || url.hash) throw falla(400, 'La dirección base no puede llevar parámetros: ponlos en la consulta del widget.');
  if (NOMBRES_METADATOS.test(url.hostname) || esEnlaceLocal(url.hostname.replace(/^\[|\]$/g, ''))) throw falla(400, 'Esa dirección no está permitida.');
  config.url = url.href.replace(/\/+$/, '');
  if (['cabecera', 'parametro', 'basica'].includes(config.autenticacion) && !config.auth_nombre) {
    throw falla(400, 'Indica el nombre de la cabecera, del parámetro o el usuario.');
  }
  if (config.cabeceras) {
    let h;
    try { h = JSON.parse(config.cabeceras); } catch { throw falla(400, 'Las cabeceras deben ser un JSON válido.'); }
    if (!h || typeof h !== 'object' || Array.isArray(h)) throw falla(400, 'Las cabeceras deben ser un objeto JSON.');
    for (const [nombre, valor] of Object.entries(h)) {
      if (!/^[A-Za-z0-9-]{1,64}$/.test(nombre) || typeof valor !== 'string' || valor.length > 500 || /[\r\n\0]/.test(valor)) throw falla(400, `La cabecera «${nombre}» no es válida.`);
      if (CABECERAS_PROHIBIDAS.has(nombre.toLowerCase())) throw falla(400, `La cabecera «${nombre}» no se puede definir aquí (usa la autenticación del origen).`);
    }
  }
  return config;
}

// ---------- Consulta ----------
// «[GET|POST] /ruta?x=1», opcionalmente «datos: a.b.c» y, para POST, el cuerpo JSON tras una línea vacía.
function parsear(consulta) {
  const [cabecera, ...resto] = consulta.replace(/\r\n?/g, '\n').trim().split('\n\n');
  const lineas = cabecera.split('\n').map((l) => l.trim()).filter(Boolean);
  const primera = lineas.shift() || '';
  const m = primera.match(/^(?:(GET|POST)\s+)?(\S*)$/i);
  if (!m) throw falla(400, 'La primera línea debe ser «GET /ruta» (sin espacios en la ruta).');
  const metodo = (m[1] || 'GET').toUpperCase();
  const ruta = m[2];
  if (ruta && !/^[/?]/.test(ruta)) throw falla(400, 'La ruta debe empezar con «/».');
  if (ruta.startsWith('//') || /[\\\0\s]/.test(ruta) || ruta.length > 2000) throw falla(400, 'La ruta no es válida.');
  let datos = null;
  for (const l of lineas) {
    const d = l.match(/^datos:\s*(.*)$/i);
    if (!d) throw falla(400, `Línea no reconocida: «${l.slice(0, 40)}». Solo se admite «datos: ruta».`);
    datos = d[1].trim();
  }
  let cuerpo = null;
  if (resto.length) {
    cuerpo = resto.join('\n\n').trim();
    if (metodo === 'GET') throw falla(400, 'Una petición GET no lleva cuerpo.');
    try { JSON.parse(cuerpo); } catch { throw falla(400, 'El cuerpo del POST debe ser un JSON válido.'); }
  }
  return { metodo, ruta, datos, cuerpo };
}

export function validar(consulta) {
  if (typeof consulta !== 'string' || !consulta.trim()) throw falla(400, 'Escribe la ruta a pedir.');
  if (consulta.length > 20000) throw falla(400, 'La consulta es demasiado larga.');
  const { metodo, ruta, datos, cuerpo } = parsear(consulta);
  return [`${metodo} ${ruta}`, ...(datos !== null ? [`datos: ${datos}`] : []), ...(cuerpo ? ['', cuerpo] : [])].join('\n');
}

// La dirección final siempre cuelga de la dirección base: no se puede cambiar de servidor ni subir de carpeta.
function destino(conn, ruta) {
  const base = new URL(conn.url);
  const url = new URL(conn.url + (ruta || ''));
  const prefijo = base.pathname.replace(/\/+$/, '');
  if (url.origin !== base.origin || !(url.pathname === prefijo || url.pathname.startsWith(prefijo + '/') || prefijo === '')) {
    throw falla(400, 'La ruta se sale de la dirección base del origen.');
  }
  if (conn.autenticacion === 'parametro') url.searchParams.set(conn.auth_nombre, conn.clave || '');
  return url;
}

// Resolución de nombres que rechaza direcciones de enlace local (también tras un cambio de DNS).
function buscar(nombre, opciones, cb) {
  dns.lookup(nombre, opciones, (err, direccion, familia) => {
    if (err) return cb(err);
    const lista = Array.isArray(direccion) ? direccion : [{ address: direccion, family: familia }];
    if (lista.some((d) => esEnlaceLocal(d.address))) return cb(Object.assign(new Error('Esa dirección no está permitida.'), { code: 'EBLOQUEADA' }));
    if (opciones?.all) return cb(null, lista);
    cb(null, lista[0].address, lista[0].family);
  });
}

function cabecerasDe(conn, cuerpo) {
  const h = { Accept: 'application/json', 'Accept-Encoding': 'identity', 'User-Agent': 'motor-grafico', ...(conn.cabeceras ? JSON.parse(conn.cabeceras) : {}) };
  if (conn.autenticacion === 'bearer') h.Authorization = `Bearer ${conn.clave || ''}`;
  else if (conn.autenticacion === 'cabecera') h[conn.auth_nombre] = conn.clave || '';
  else if (conn.autenticacion === 'basica') h.Authorization = `Basic ${Buffer.from(`${conn.auth_nombre}:${conn.clave || ''}`).toString('base64')}`;
  if (cuerpo) { h['Content-Type'] = 'application/json'; h['Content-Length'] = Buffer.byteLength(cuerpo); }
  return h;
}

function pedir(conn, { metodo, ruta, cuerpo }) {
  const url = destino(conn, ruta);
  const cliente = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const req = cliente.request(url, {
      method: metodo, headers: cabecerasDe(conn, cuerpo), lookup: buscar, timeout: TIEMPO_MS,
      ...(url.protocol === 'https:' ? { rejectUnauthorized: conn.verificar_tls !== false } : {}),
    }, (res) => {
      const partes = [];
      let tamano = 0;
      res.on('data', (parte) => {
        tamano += parte.length;
        if (tamano > MAX_RESPUESTA) { req.destroy(Object.assign(new Error('La respuesta supera el tamaño máximo (10 MB).'), { code: 'ETAMANO' })); return; }
        partes.push(parte);
      });
      res.on('end', () => resolve({ estado: res.statusCode, tipo: String(res.headers['content-type'] || ''), cuerpo: Buffer.concat(partes).toString('utf8') }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    req.on('error', reject);
    req.end(cuerpo || undefined);
  });
}

function traducir(err) {
  if (err.status) return err;
  const mensajes = {
    ETAMANO: 'La respuesta supera el tamaño máximo (10 MB): filtra los datos en la ruta.',
    EBLOQUEADA: 'Esa dirección no está permitida.',
    CERT_HAS_EXPIRED: 'El certificado HTTPS del servidor venció.',
    DEPTH_ZERO_SELF_SIGNED_CERT: 'El certificado HTTPS es autofirmado: desmarca «Verificar el certificado HTTPS» si confías en ese servidor.',
    SELF_SIGNED_CERT_IN_CHAIN: 'El certificado HTTPS no es de confianza: desmarca «Verificar el certificado HTTPS» si confías en ese servidor.',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'El certificado HTTPS no es de confianza: desmarca «Verificar el certificado HTTPS» si confías en ese servidor.',
    ERR_TLS_CERT_ALTNAME_INVALID: 'El certificado HTTPS no corresponde a ese nombre de servidor.',
  };
  return falla(502, mensajeRed(err) || mensajes[err.code] || err.message || 'No se pudo consultar el origen.');
}

// ---------- Respuesta → filas ----------
const trozos = (ruta) => ruta.split('.').map((p) => p.trim()).filter(Boolean);
function bajar(json, ruta) {
  let v = json;
  for (const p of trozos(ruta)) {
    if (v === null || typeof v !== 'object' || !Object.hasOwn(v, p)) throw falla(400, `No se encontró «${ruta}» en la respuesta.`);
    v = v[p];
  }
  return v;
}

function listaDe(json, ruta) {
  const v = ruta ? bajar(json, ruta) : json;
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object') {
    // Sin ruta: se busca, nivel por nivel (hasta 3), una lista de objetos. Si en el nivel más cercano hay
    // exactamente una, esa son los datos; si hay varias o ninguna, el propio objeto es una fila.
    if (!ruta) {
      let nivel = [v];
      for (let profundidad = 0; profundidad < 3 && nivel.length; profundidad++) {
        const valores = nivel.flatMap((o) => Object.values(o));
        const listas = valores.filter((x) => Array.isArray(x) && x.length && x[0] !== null && typeof x[0] === 'object');
        if (listas.length === 1) return listas[0];
        if (listas.length > 1) break;
        nivel = valores.filter((x) => x && typeof x === 'object' && !Array.isArray(x));
      }
    }
    return [v];
  }
  throw falla(400, 'La respuesta no contiene datos tabulares: indica la ruta de la lista en «datos: ruta».');
}

function leer(respuesta, ruta) {
  if (respuesta.estado < 200 || respuesta.estado >= 300) {
    const pista = respuesta.estado === 401 || respuesta.estado === 403 ? ' Revisa la autenticación del origen.' : respuesta.estado === 404 ? ' Revisa la ruta.' : '';
    throw falla(502, `El servicio respondió ${respuesta.estado}.${pista}`);
  }
  let json;
  try { json = JSON.parse(respuesta.cuerpo); } catch { throw falla(502, 'La respuesta no es un JSON válido.'); }
  return listaDe(json, ruta);
}

// ---------- Interfaz del conector ----------
export async function probar(conn) {
  try {
    const ruta = conn.ruta_prueba ? (conn.ruta_prueba.startsWith('/') ? conn.ruta_prueba : `/${conn.ruta_prueba}`) : '';
    const r = await pedir(conn, { metodo: 'GET', ruta, cuerpo: null });
    if (r.estado < 200 || r.estado >= 300) {
      throw falla(502, `El servicio respondió ${r.estado}.${r.estado === 404 ? ' Indica una «Ruta para probar la conexión» que exista.' : r.estado === 401 || r.estado === 403 ? ' Revisa la autenticación.' : ''}`);
    }
    let detalle = `Respuesta ${r.estado}${r.tipo ? ` (${r.tipo.split(';')[0]})` : ''}.`;
    try {
      const { columnas, filas, truncado } = filasDesdeObjetos(listaDe(JSON.parse(r.cuerpo), conn.ruta_datos), 1000);
      detalle += ` ${filas.length}${truncado ? '+' : ''} ${filas.length === 1 ? 'fila' : 'filas'}; columnas: ${columnas.slice(0, 12).map((c) => c.nombre).join(', ')}${columnas.length > 12 ? '…' : ''}.`;
    } catch { detalle += ' El cuerpo no es una lista JSON: define la ruta de los datos en cada consulta.'; }
    return { base: new URL(conn.url).host, version: 'HTTP', esquemas: [], detalle };
  } catch (err) {
    throw traducir(err);
  }
}

// Una API no tiene catálogo: la ruta se escribe en cada widget.
export const tablas = async () => [];
export const cerrar = async () => {};

export async function ejecutar(conn, consulta, { limite }) {
  try {
    const { metodo, ruta, datos, cuerpo } = parsear(consulta);
    if (metodo === 'POST' && !conn.permitir_post) throw falla(400, 'Este origen no permite POST. Actívalo en el origen solo si la API lo usa para consultar.');
    const respuesta = await pedir(conn, { metodo, ruta, cuerpo });
    return filasDesdeObjetos(leer(respuesta, datos ?? conn.ruta_datos), limite);
  } catch (err) {
    throw traducir(err);
  }
}
