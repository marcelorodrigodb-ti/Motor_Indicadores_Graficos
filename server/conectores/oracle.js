// Conector Oracle (paquete oracledb en modo «thin»: sin cliente de Oracle; requiere Oracle 12.1 o posterior).
// Las consultas se ejecutan dentro de una transacción de solo lectura.
import oracledb from 'oracledb';
import { falla } from '../errores.js';
import { TIEMPO_CONSULTA_MS } from '../config.js';
import { validarSql } from '../sql-guard.js';
import { CAMPO_HOST, CAMPO_PUERTO, limpiarCampos, revisarHost, mensajeRed, sinRepetidas, comoObjetos, agruparTablas } from './comun.js';

const CAMPOS = [
  CAMPO_HOST, CAMPO_PUERTO(1521),
  { nombre: 'base_datos', etiqueta: 'Servicio (service name)', tipo: 'texto', obligatorio: true, ejemplo: 'ORCLPDB1', patron: /^[\w.$#-]+$/, mensajePatron: 'El servicio tiene caracteres no permitidos.' },
  { nombre: 'esquema', etiqueta: 'Esquema (propietario)', tipo: 'texto', ayuda: 'Vacío: el del propio usuario.', patron: /^[\w$#]+$/, mensajePatron: 'El esquema tiene caracteres no permitidos.' },
  { nombre: 'usuario', etiqueta: 'Usuario', tipo: 'texto', obligatorio: true },
  { nombre: 'ssl', etiqueta: 'Cifrado', tipo: 'select', opciones: [['disable', 'Sin cifrar'], ['verify', 'Cifrado (TCPS, certificado verificado)']], defecto: 'disable' },
];

export const meta = {
  etiqueta: 'Oracle', lenguaje: 'sql', campos: CAMPOS, secreto: 'Contraseña', destino: ['host', 'puerto', 'usuario'],
  ayudaConsulta: 'Consulta SQL de solo lectura (SELECT o WITH), sin «;» final. Para limitar filas usa FETCH FIRST n ROWS ONLY.',
  ejemploConsulta: 'select region, sum(ventas) as total from ventas group by region',
};

export function limpiar(entrada) {
  const config = limpiarCampos(entrada, CAMPOS);
  revisarHost(config.host);
  config.esquema = (config.esquema || config.usuario).toUpperCase();
  return config;
}
export const validar = (consulta) => validarSql(consulta, 'oracle');

const credenciales = (conn) => ({
  user: conn.usuario, password: conn.clave || '',
  connectString: `${conn.ssl === 'verify' ? 'tcps://' : ''}${conn.host}:${conn.puerto}/${conn.base_datos}`,
  connectTimeout: 8,
});

const pools = new Map(); // id del origen -> { huella, promesa }
function poolDe(conn) {
  const huella = JSON.stringify([conn.host, conn.puerto, conn.base_datos, conn.usuario, conn.clave, conn.ssl]);
  const actual = pools.get(conn.id);
  if (actual?.huella === huella) return actual.promesa;
  actual?.promesa.then((p) => p.close(0)).catch(() => {});
  const promesa = oracledb.createPool({ ...credenciales(conn), poolMin: 0, poolMax: 4, poolTimeout: 30 })
    .catch((err) => { pools.delete(conn.id); throw err; });
  pools.set(conn.id, { huella, promesa });
  return promesa;
}

export async function cerrar(id) {
  const actual = pools.get(id);
  pools.delete(id);
  await actual?.promesa.then((p) => p.close(0)).catch(() => {});
}

function traducir(err) {
  if (err.status) return err;
  const t = String(err.message || '');
  const mensaje = mensajeRed(err)
    || (/ORA-01017/.test(t) && 'Usuario o contraseña incorrectos.')
    || (/ORA-28000/.test(t) && 'La cuenta del usuario está bloqueada.')
    || (/ORA-12514|ORA-12505/.test(t) && 'El servicio indicado no existe en ese servidor.')
    || (/ORA-12541|NJS-503|NJS-040/.test(t) && 'No se pudo conectar con el servidor (¿servidor o puerto incorrectos?).')
    || (/DPI-1067|ORA-03156|ORA-12170|ORA-01013/.test(t) && 'La consulta tardó demasiado y se canceló.')
    || (/ORA-00942/.test(t) && 'La tabla o vista no existe, o el usuario no tiene permiso.');
  return falla(502, mensaje || t.replace(/^(ORA-\d+:|NJS-\d+:|DPI-\d+:)\s*/, '') || 'No se pudo consultar el origen.');
}

const TIPOS_NUMERO = new Set([oracledb.DB_TYPE_NUMBER, oracledb.DB_TYPE_BINARY_FLOAT, oracledb.DB_TYPE_BINARY_DOUBLE, oracledb.DB_TYPE_BINARY_INTEGER]);
const TIPOS_TIEMPO = new Set([oracledb.DB_TYPE_DATE, oracledb.DB_TYPE_TIMESTAMP, oracledb.DB_TYPE_TIMESTAMP_TZ, oracledb.DB_TYPE_TIMESTAMP_LTZ]);
const tipoDe = (dbType) => (TIPOS_NUMERO.has(dbType) ? 'numero' : TIPOS_TIEMPO.has(dbType) ? 'tiempo' : 'texto');
const tipoDeNombre = (t) => (t === 'NUMBER' || t === 'FLOAT' || t.startsWith('BINARY_') ? 'numero' : t === 'DATE' || t.startsWith('TIMESTAMP') ? 'tiempo' : 'texto');

// Oracle entrega DATE y TIMESTAMP como Date con la hora de la base tomada como hora local de este equipo:
// se escribe con los mismos campos locales para mostrar la hora tal como está guardada.
const dos = (n) => String(n).padStart(2, '0');
const fechaLocal = (d) => (Number.isNaN(d.getTime()) ? null
  : `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`);

// Transacción de solo lectura, siempre revertida al terminar.
async function enLectura(conn, trabajo) {
  const c = await (await poolDe(conn)).getConnection();
  try {
    c.callTimeout = TIEMPO_CONSULTA_MS;
    await c.execute('set transaction read only');
    return await trabajo(c);
  } finally {
    await c.rollback().catch(() => {});
    await c.close().catch(() => {});
  }
}

export async function probar(conn) {
  let c;
  try {
    c = await oracledb.getConnection(credenciales(conn));
    c.callTimeout = 15000;
    const r = await c.execute(`
      select o.owner, count(*) from all_objects o
      where o.object_type in ('TABLE', 'VIEW') and o.owner in (select username from all_users where oracle_maintained = 'N')
      group by o.owner order by o.owner`, [], { outFormat: oracledb.OUT_FORMAT_ARRAY });
    return {
      base: conn.base_datos, version: `Oracle ${c.oracleServerVersionString || ''}`.trim(),
      esquemas: r.rows.map(([nombre, tablas]) => ({ nombre, tablas: Number(tablas) })),
    };
  } catch (err) {
    throw traducir(err);
  } finally {
    await c?.close().catch(() => {});
  }
}

export async function tablas(conn) {
  try {
    return await enLectura(conn, async (c) => {
      const r = await c.execute(`
        select table_name, column_name, data_type from all_tab_columns
        where owner = :dueno and data_type_owner is null and table_name not like 'BIN$%'
        order by table_name, column_id`, { dueno: conn.esquema }, { outFormat: oracledb.OUT_FORMAT_ARRAY });
      return agruparTablas(r.rows.map(([tabla, columna, tipo]) => ({ tabla, columna, tipo: tipoDeNombre(tipo), tipoDb: tipo })),
        (t) => `select * from "${conn.esquema}"."${t.replace(/"/g, '')}" fetch first 100 rows only`, (t) => `"${conn.esquema}"."${t.replace(/"/g, '')}"`);
    });
  } catch (err) {
    throw traducir(err);
  }
}

export async function ejecutar(conn, consulta, { limite }) {
  try {
    const r = await enLectura(conn, (c) => c.execute(consulta, [], {
      outFormat: oracledb.OUT_FORMAT_ARRAY, maxRows: limite + 1, fetchAsString: [oracledb.CLOB], autoCommit: false,
    }));
    if (!r.metaData) throw falla(400, 'La consulta no devuelve columnas.');
    const nombres = r.metaData.map((m) => m.name);
    sinRepetidas(nombres);
    const columnas = r.metaData.map((m) => ({ nombre: m.name, tipo: tipoDe(m.dbType) }));
    const truncado = r.rows.length > limite;
    const filas = comoObjetos(nombres, truncado ? r.rows.slice(0, limite) : r.rows, (v, i) => {
      if (v === null || v === undefined) return null;
      if (columnas[i].tipo === 'tiempo') return v instanceof Date ? fechaLocal(v) : String(v);
      if (columnas[i].tipo === 'numero') return Number(v);
      if (Buffer.isBuffer(v)) return '(binario)';
      if (typeof v === 'object') { v.destroy?.(); return '(binario)'; } // BLOB y otros objetos grandes
      return typeof v === 'string' ? v.slice(0, 1000) : v;
    });
    return { columnas, filas, truncado };
  } catch (err) {
    throw traducir(err);
  }
}
