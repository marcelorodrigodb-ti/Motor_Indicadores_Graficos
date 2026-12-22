// Conector PostgreSQL. Interfaz común de los conectores:
//   meta · limpiar(entrada) · validar(consulta) · probar(conn) · tablas(conn) · ejecutar(conn, consulta, { limite }) · cerrar(id)
import pg from 'pg';
import { falla } from '../errores.js';
import { TIEMPO_CONSULTA_MS } from '../config.js';
import { validarSql } from '../sql-guard.js';
import { CAMPO_HOST, CAMPO_PUERTO, CAMPO_SSL, limpiarCampos, revisarHost, mensajeRed, sinRepetidas, comoObjetos, agruparTablas } from './comun.js';

const CAMPOS = [
  CAMPO_HOST, CAMPO_PUERTO(5432),
  { nombre: 'base_datos', etiqueta: 'Base de datos', tipo: 'texto', obligatorio: true },
  { nombre: 'esquema', etiqueta: 'Esquema (opcional)', tipo: 'texto', obligatorio: false, ayuda: 'Vacío: se ven las tablas de todos los esquemas (escríbelas como esquema.tabla). Con uno elegido, sus tablas se usan sin el prefijo.' },
  { nombre: 'usuario', etiqueta: 'Usuario', tipo: 'texto', obligatorio: true },
  CAMPO_SSL,
];

export const meta = {
  etiqueta: 'PostgreSQL', lenguaje: 'sql', campos: CAMPOS, secreto: 'Contraseña', destino: ['host', 'puerto', 'usuario'],
  ayudaConsulta: 'Consulta SQL de solo lectura (SELECT o WITH).',
  ejemploConsulta: 'select region, sum(ventas) as total from ventas group by region',
};

export function limpiar(entrada) {
  const config = limpiarCampos(entrada, CAMPOS);
  revisarHost(config.host);
  return config;
}

export const validar = (consulta) => validarSql(consulta, 'postgres');

// bigint y numeric llegan como número (texto por defecto en pg): los gráficos necesitan números.
// «date» se deja como texto AAAA-MM-DD: convertirla a Date la correría según la zona horaria.
const OID_NUMERICOS = new Set([20, 21, 23, 700, 701, 790, 1700]);
const OID_TIEMPO = new Set([1082, 1114, 1184]);
const tipos = {
  getTypeParser: (oid, formato) => (oid === 20 || oid === 1700 ? Number : oid === 1082 ? (v) => v : pg.types.getTypeParser(oid, formato)),
};
const tipoDe = (oid) => (OID_NUMERICOS.has(oid) ? 'numero' : OID_TIEMPO.has(oid) ? 'tiempo' : 'texto');

function ssl(modo) {
  if (modo === 'verify') return true;
  if (modo === 'require') return { rejectUnauthorized: false };
  return false;
}

const config = (conn) => ({
  host: conn.host, port: conn.puerto, database: conn.base_datos, user: conn.usuario, password: conn.clave || undefined,
  ssl: ssl(conn.ssl), types: tipos, connectionTimeoutMillis: 8000, application_name: 'motor-grafico',
});

// Un conjunto de conexiones por origen, reutilizado entre consultas.
const pools = new Map(); // id del origen -> { huella, pool }
function poolDe(conn) {
  const huella = JSON.stringify([conn.host, conn.puerto, conn.base_datos, conn.usuario, conn.clave, conn.ssl]);
  const actual = pools.get(conn.id);
  if (actual?.huella === huella) return actual.pool;
  actual?.pool.end().catch(() => {});
  const pool = new pg.Pool({ ...config(conn), max: 4, idleTimeoutMillis: 30000 });
  pool.on('error', () => {}); // una conexión inactiva que cae no debe tumbar el servidor
  pools.set(conn.id, { huella, pool });
  return pool;
}

export function cerrar(id) {
  const actual = pools.get(id);
  pools.delete(id);
  return actual?.pool.end().catch(() => {});
}

// Mensajes de la base de datos ya limpios para mostrar.
function traducir(err) {
  if (err.status) return err;
  const mensajes = {
    '28P01': 'Usuario o contraseña incorrectos.',
    '28000': 'El servidor no acepta a este usuario.',
    '3D000': 'La base de datos no existe.',
    '57014': 'La consulta tardó demasiado y se canceló.',
  };
  return falla(502, mensajeRed(err) || mensajes[err.code] || err.message || 'No se pudo consultar el origen.');
}

// Transacción de solo lectura con límite de tiempo, siempre revertida al terminar.
// «esquema» es el del origen: las consultas lo usan sin escribirlo (con «public» como respaldo).
const entre = (x) => `"${String(x).replace(/"/g, '""')}"`;
async function enLectura(pool, trabajo, esquema) {
  const cliente = await pool.connect();
  try {
    await cliente.query('begin read only');
    await cliente.query(`set local statement_timeout = ${Number(TIEMPO_CONSULTA_MS)}`);
    if (esquema) await cliente.query(`set local search_path to ${entre(esquema)}, public`);
    return await trabajo(cliente);
  } finally {
    await cliente.query('rollback').catch(() => {});
    cliente.release();
  }
}

export async function probar(conn) {
  const cliente = new pg.Client(config(conn));
  cliente.on('error', () => {});
  try {
    await cliente.connect();
    const { rows } = await cliente.query(`
      select current_database() as base, version() as version,
        coalesce((select json_agg(json_build_object('nombre', n.nspname, 'tablas',
          (select count(*) from pg_class c where c.relnamespace = n.oid and c.relkind in ('r','p','v','m','f')
             and has_table_privilege(c.oid, 'SELECT'))) order by n.nspname)
          from pg_namespace n where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'
            and has_schema_privilege(n.oid, 'USAGE')), '[]'::json) as esquemas`);
    return { base: rows[0].base, version: String(rows[0].version).split(' ').slice(0, 2).join(' '), esquemas: rows[0].esquemas };
  } catch (err) {
    throw traducir(err);
  } finally {
    await cliente.end().catch(() => {});
  }
}

// Tablas y vistas con sus columnas: las del esquema del origen o, sin esquema, las de todos los esquemas (nombradas «esquema.tabla»).
export async function tablas(conn) {
  const unico = !!conn.esquema;
  try {
    const { rows } = await poolDe(conn).query(`
      select n.nspname as esquema, k.relname as tabla, a.attname as columna, a.atttypid as oid, t.typname as tipo_db
      from pg_class k
      join pg_namespace n on n.oid = k.relnamespace
      join pg_attribute a on a.attrelid = k.oid and a.attnum > 0 and not a.attisdropped
      join pg_type t on t.oid = a.atttypid
      where ${unico ? 'n.nspname = $1' : "n.nspname !~ '^pg_' and n.nspname <> 'information_schema'"}
        and k.relkind in ('r', 'p', 'v', 'm', 'f') and not k.relispartition
        and has_table_privilege(k.oid, 'SELECT')
      order by n.nspname, k.relname, a.attnum`, unico ? [conn.esquema] : []);
    const nombre = (f) => (unico ? f.tabla : `${f.esquema}.${f.tabla}`);
    const sitio = new Map(rows.map((f) => [nombre(f), f]));
    const ref = (t) => `${entre(sitio.get(t).esquema)}.${entre(sitio.get(t).tabla)}`;
    return agruparTablas(rows.map((f) => ({ tabla: nombre(f), columna: f.columna, tipo: tipoDe(f.oid), tipoDb: f.tipo_db })),
      (t) => `select * from ${ref(t)} limit 100`, ref);
  } catch (err) {
    throw traducir(err);
  }
}

// Ejecuta una consulta ya validada. Devuelve columnas y filas (como objetos).
export async function ejecutar(conn, sql, { limite }) {
  try {
    const r = await enLectura(poolDe(conn), (c) =>
      c.query({ text: `select * from (\n${sql}\n) as mg_q limit ${limite + 1}`, rowMode: 'array' }), conn.esquema);
    const columnas = r.fields.map((f) => ({ nombre: f.name, tipo: tipoDe(f.dataTypeID) }));
    const nombres = columnas.map((c) => c.nombre);
    sinRepetidas(nombres);
    const truncado = r.rows.length > limite;
    const filas = comoObjetos(nombres, truncado ? r.rows.slice(0, limite) : r.rows, (v) => (v instanceof Date ? v.toISOString() : v));
    return { columnas, filas, truncado };
  } catch (err) {
    throw traducir(err);
  }
}
