// Conector MongoDB (paquete mongodb). La consulta es un JSON con la colección y una canalización de
// agregación: {"coleccion": "ventas", "pipeline": [ {"$match": {...}}, {"$group": {...}} ]}.
// Solo lecturas: se rechazan $out, $merge y los operadores que ejecutan código. Usa un usuario con
// el rol «read» (la protección real).
import { MongoClient } from 'mongodb';
import { falla } from '../errores.js';
import { TIEMPO_CONSULTA_MS } from '../config.js';
import { CAMPO_SSL, HOST_RE, limpiarCampos, revisarHost, mensajeRed, filasDesdeObjetos } from './comun.js';

const CAMPOS = [
  { nombre: 'host', etiqueta: 'Servidor', tipo: 'texto', obligatorio: true, ejemplo: 'mongo.ejemplo.com', max: 255, patron: HOST_RE, mensajePatron: 'El servidor no es válido.' },
  { nombre: 'puerto', etiqueta: 'Puerto', tipo: 'numero', opcional: true, ejemplo: '27017', ayuda: 'Vacío: se usa mongodb+srv (por ejemplo, MongoDB Atlas).' },
  { nombre: 'base_datos', etiqueta: 'Base de datos', tipo: 'texto', obligatorio: true, patron: /^[^/\\. "$]+$/, mensajePatron: 'La base de datos tiene caracteres no permitidos.' },
  { nombre: 'usuario', etiqueta: 'Usuario', tipo: 'texto', ayuda: 'Vacío: sin autenticación.' },
  { nombre: 'auth_base', etiqueta: 'Base de autenticación', tipo: 'texto', defecto: 'admin', patron: /^[^/\\. "$]+$/, mensajePatron: 'La base de autenticación no es válida.' },
  CAMPO_SSL,
];

export const meta = {
  etiqueta: 'MongoDB', lenguaje: 'mongo', campos: CAMPOS, secreto: 'Contraseña', destino: ['host', 'puerto', 'usuario'],
  ayudaConsulta: 'JSON con la colección y la canalización de agregación. Solo lectura.',
  ejemploConsulta: '{\n  "coleccion": "ventas",\n  "pipeline": [\n    { "$group": { "_id": "$region", "total": { "$sum": "$monto" } } },\n    { "$sort": { "total": -1 } }\n  ]\n}',
};

export function limpiar(entrada) {
  const config = limpiarCampos(entrada, CAMPOS);
  revisarHost(config.host);
  return config;
}

// ---------- Consulta ----------
const OPERADORES_PROHIBIDOS = new Set(['$out', '$merge', '$function', '$accumulator', '$where', '$currentOp', '$listSessions', '$listLocalSessions', '$changeStream']);
const MAX_ETAPAS = 30;

function revisar(valor, profundidad = 0) {
  if (profundidad > 30) throw falla(400, 'La consulta tiene demasiados niveles.');
  if (Array.isArray(valor)) { valor.forEach((v) => revisar(v, profundidad + 1)); return; }
  if (valor && typeof valor === 'object') {
    for (const [clave, v] of Object.entries(valor)) {
      if (OPERADORES_PROHIBIDOS.has(clave)) throw falla(400, `No se admite «${clave}» en una consulta.`);
      revisar(v, profundidad + 1);
    }
  }
}

function parsear(consulta) {
  let q;
  try { q = JSON.parse(consulta); } catch { throw falla(400, 'La consulta no es un JSON válido.'); }
  if (!q || typeof q !== 'object' || Array.isArray(q)) throw falla(400, 'La consulta debe ser un objeto JSON con «coleccion» y «pipeline».');
  if (typeof q.coleccion !== 'string' || !/^[\w][\w.-]{0,119}$/.test(q.coleccion) || q.coleccion.startsWith('system.')) {
    throw falla(400, 'Falta «coleccion» o tiene caracteres no permitidos.');
  }
  const pipeline = q.pipeline ?? [];
  if (!Array.isArray(pipeline) || pipeline.length > MAX_ETAPAS) throw falla(400, `«pipeline» debe ser una lista de hasta ${MAX_ETAPAS} etapas.`);
  for (const etapa of pipeline) {
    if (!etapa || typeof etapa !== 'object' || Array.isArray(etapa) || Object.keys(etapa).length !== 1 || !Object.keys(etapa)[0].startsWith('$')) {
      throw falla(400, 'Cada etapa del pipeline debe ser un objeto con un solo operador, por ejemplo {"$match": {...}}.');
    }
  }
  revisar(pipeline);
  return { coleccion: q.coleccion, pipeline };
}

export const validar = (consulta) => {
  if (typeof consulta !== 'string' || !consulta.trim()) throw falla(400, 'Escribe la consulta.');
  if (consulta.length > 20000) throw falla(400, 'La consulta es demasiado larga.');
  const { coleccion, pipeline } = parsear(consulta);
  return JSON.stringify({ coleccion, pipeline }); // forma canónica: la misma consulta comparte caché
};

// ---------- Conexión ----------
function opciones(conn) {
  const srv = !conn.puerto;
  return {
    appName: 'Motor Grafico', serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000, socketTimeoutMS: TIEMPO_CONSULTA_MS + 10000,
    maxPoolSize: 4, ...(srv ? {} : { directConnection: true }),
    // Las credenciales van como opciones, nunca dentro de la dirección.
    ...(conn.usuario ? { auth: { username: conn.usuario, password: conn.clave || '' }, authSource: conn.auth_base || 'admin' } : {}),
    ...(conn.ssl === 'disable' ? (srv ? {} : { tls: false }) : { tls: true }),
    ...(conn.ssl === 'require' ? { tlsAllowInvalidCertificates: true } : {}),
  };
}

function nuevoCliente(conn) {
  const host = conn.host.includes(':') ? `[${conn.host}]` : conn.host;
  return new MongoClient(conn.puerto ? `mongodb://${host}:${conn.puerto}/` : `mongodb+srv://${host}/`, opciones(conn));
}

const clientes = new Map(); // id del origen -> { huella, promesa }
function clienteDe(conn) {
  const huella = JSON.stringify([conn.host, conn.puerto, conn.base_datos, conn.usuario, conn.clave, conn.auth_base, conn.ssl]);
  const actual = clientes.get(conn.id);
  if (actual?.huella === huella) return actual.promesa;
  actual?.promesa.then((c) => c.close()).catch(() => {});
  const cliente = nuevoCliente(conn);
  const promesa = cliente.connect().then(() => cliente).catch((err) => { clientes.delete(conn.id); cliente.close().catch(() => {}); throw err; });
  clientes.set(conn.id, { huella, promesa });
  return promesa;
}

export async function cerrar(id) {
  const actual = clientes.get(id);
  clientes.delete(id);
  await actual?.promesa.then((c) => c.close()).catch(() => {});
}

function traducir(err) {
  if (err.status) return err;
  const t = String(err.message || '');
  const mensaje = mensajeRed(err)
    || (err.codeName === 'AuthenticationFailed' || /Authentication failed/i.test(t) ? 'Usuario o contraseña incorrectos.' : '')
    || (err.codeName === 'Unauthorized' || /not authorized/i.test(t) ? 'El usuario no tiene permiso de lectura sobre esa colección.' : '')
    || (/MongoServerSelectionError|ENOTFOUND|ECONNREFUSED/.test(`${err.name} ${t}`) ? 'No se pudo conectar con el servidor (¿servidor o puerto incorrectos?).' : '')
    || (err.codeName === 'MaxTimeMSExpired' ? 'La consulta tardó demasiado y se canceló.' : '');
  return falla(502, mensaje || t || 'No se pudo consultar el origen.');
}

// ---------- Interfaz del conector ----------
export async function probar(conn) {
  const cliente = nuevoCliente(conn);
  try {
    await cliente.connect();
    const base = cliente.db(conn.base_datos);
    await base.command({ ping: 1 });
    const colecciones = await base.listCollections({}, { nameOnly: true, authorizedCollections: true }).toArray();
    let version = 'MongoDB';
    try { version = `MongoDB ${(await base.command({ buildInfo: 1 })).version}`; } catch { /* sin permiso para buildInfo */ }
    return { base: conn.base_datos, version, esquemas: [{ nombre: conn.base_datos, tablas: colecciones.filter((c) => !c.name.startsWith('system.')).length }] };
  } catch (err) {
    throw traducir(err);
  } finally {
    await cliente.close().catch(() => {});
  }
}

export async function tablas(conn) {
  try {
    const base = (await clienteDe(conn)).db(conn.base_datos);
    const lista = (await base.listCollections({}, { nameOnly: true, authorizedCollections: true }).toArray())
      .map((c) => c.name).filter((n) => !n.startsWith('system.')).sort();
    const salida = [];
    // De a pocas colecciones, para no saturar el servidor. Los campos salen de una muestra reciente.
    for (let i = 0; i < lista.length; i += 8) {
      salida.push(...await Promise.all(lista.slice(i, i + 8).map(async (nombre) => {
        const docs = await base.collection(nombre).find({}, { maxTimeMS: 15000 }).sort({ _id: -1 }).limit(20).toArray().catch(() => []);
        return {
          nombre, columnas: filasDesdeObjetos(docs, 20).columnas.map((c) => ({ ...c, tipoDb: c.tipo })),
          ejemplo: JSON.stringify({ coleccion: nombre, pipeline: [{ $sort: { _id: -1 } }, { $limit: 100 }] }, null, 2),
        };
      })));
    }
    return salida;
  } catch (err) {
    throw traducir(err);
  }
}

export async function ejecutar(conn, consulta, { limite }) {
  try {
    const { coleccion, pipeline } = parsear(consulta);
    const base = (await clienteDe(conn)).db(conn.base_datos);
    const docs = await base.collection(coleccion)
      .aggregate([...pipeline, { $limit: limite + 1 }], { maxTimeMS: TIEMPO_CONSULTA_MS, allowDiskUse: false }).toArray();
    return filasDesdeObjetos(docs, limite);
  } catch (err) {
    throw traducir(err);
  }
}
