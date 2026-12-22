// Conectores MySQL y MariaDB (paquete mysql2). Misma lógica; solo cambia la variable de tiempo máximo.
import mysqlDriver from 'mysql2/promise';
import { falla } from '../errores.js';
import { TIEMPO_CONSULTA_MS } from '../config.js';
import { validarSql } from '../sql-guard.js';
import { CAMPO_HOST, CAMPO_PUERTO, CAMPO_SSL, limpiarCampos, revisarHost, mensajeRed, sinRepetidas, comoObjetos, agruparTablas } from './comun.js';

const CAMPOS = [
  CAMPO_HOST, CAMPO_PUERTO(3306),
  { nombre: 'base_datos', etiqueta: 'Base de datos', tipo: 'texto', obligatorio: true },
  { nombre: 'usuario', etiqueta: 'Usuario', tipo: 'texto', obligatorio: true },
  CAMPO_SSL,
];

// Códigos de tipo de columna del protocolo MySQL.
const NUMERICOS = new Set([0, 1, 2, 3, 4, 5, 8, 9, 13, 246]); // decimal, enteros, float, double, year
const TIEMPO = new Set([7, 10, 12, 14]); // timestamp, date, datetime, newdate
const tipoDe = (codigo) => (NUMERICOS.has(codigo) ? 'numero' : TIEMPO.has(codigo) ? 'tiempo' : 'texto');
const NUM_DB = new Set(['tinyint', 'smallint', 'mediumint', 'int', 'bigint', 'decimal', 'float', 'double', 'year']);
const TIEMPO_DB = new Set(['date', 'datetime', 'timestamp']);
const tipoDb = (t) => (NUM_DB.has(t) ? 'numero' : TIEMPO_DB.has(t) ? 'tiempo' : 'texto');

const opciones = (conn) => ({
  host: conn.host, port: conn.puerto, user: conn.usuario, password: conn.clave || '', database: conn.base_datos,
  connectTimeout: 8000, charset: 'utf8mb4', multipleStatements: false,
  // Las fechas llegan como texto (sin pasar por la zona horaria de este equipo) y los decimales como número.
  dateStrings: true, decimalNumbers: true, supportBigNumbers: true, bigNumberStrings: false,
  ...(conn.ssl === 'disable' ? {} : { ssl: { rejectUnauthorized: conn.ssl === 'verify' } }),
});

function traducir(err) {
  if (err.status) return err;
  const mensajes = {
    ER_ACCESS_DENIED_ERROR: 'Usuario o contraseña incorrectos.',
    ER_DBACCESS_DENIED_ERROR: 'Este usuario no tiene acceso a esa base de datos.',
    ER_BAD_DB_ERROR: 'La base de datos no existe.',
    ER_DUP_FIELDNAME: 'Hay columnas repetidas: ponles un alias distinto con AS.',
    ER_QUERY_TIMEOUT: 'La consulta tardó demasiado y se canceló.',
    PROTOCOL_SEQUENCE_TIMEOUT: 'La consulta tardó demasiado y se canceló.',
    HANDSHAKE_NO_SSL_SUPPORT: 'El servidor no admite conexiones cifradas: elige «Sin cifrar».',
  };
  return falla(502, mensajeRed(err) || mensajes[err.code] || err.sqlMessage || err.message || 'No se pudo consultar el origen.');
}

// «Hora» de una fecha en texto: 2026-12-21 08:30:00 → 2026-12-21T08:30:00 (se interpreta como hora local).
// Las fechas «cero» de MySQL (0000-00-00) quedan vacías.
const fecha = (v) => (typeof v === 'string' ? (v.startsWith('0000') ? null : v.length > 10 ? v.replace(' ', 'T') : v) : v);

function crearConector(tipo, etiqueta, variableTiempo) {
  const pools = new Map(); // id del origen -> { huella, pool }
  const poolDe = (conn) => {
    const huella = JSON.stringify([conn.host, conn.puerto, conn.base_datos, conn.usuario, conn.clave, conn.ssl]);
    const actual = pools.get(conn.id);
    if (actual?.huella === huella) return actual.pool;
    actual?.pool.end().catch(() => {});
    const pool = mysqlDriver.createPool({ ...opciones(conn), connectionLimit: 4, idleTimeout: 30000, enableKeepAlive: true });
    pool.on('error', () => {});
    pools.set(conn.id, { huella, pool });
    return pool;
  };

  // Transacción de solo lectura con límite de tiempo, siempre revertida al terminar.
  async function enLectura(conn, trabajo) {
    const c = await poolDe(conn).getConnection();
    try {
      // MySQL usa max_execution_time (ms); MariaDB, max_statement_time (s). Se prueba la propia y luego la otra.
      const tiempos = variableTiempo === 'maria'
        ? [`set session max_statement_time = ${TIEMPO_CONSULTA_MS / 1000}`, `set session max_execution_time = ${TIEMPO_CONSULTA_MS}`]
        : [`set session max_execution_time = ${TIEMPO_CONSULTA_MS}`, `set session max_statement_time = ${TIEMPO_CONSULTA_MS / 1000}`];
      for (const sql of tiempos) { try { await c.query(sql); break; } catch { /* variable que no existe en este motor */ } }
      await c.query('start transaction read only');
      return await trabajo(c);
    } finally {
      await c.query('rollback').catch(() => {});
      c.release();
    }
  }

  return {
    meta: {
      etiqueta, lenguaje: 'sql', campos: CAMPOS, secreto: 'Contraseña', destino: ['host', 'puerto', 'usuario'],
      ayudaConsulta: 'Consulta SQL de solo lectura (SELECT o WITH).',
      ejemploConsulta: 'select region, sum(ventas) as total from ventas group by region',
    },
    limpiar(entrada) {
      const config = limpiarCampos(entrada, CAMPOS);
      revisarHost(config.host);
      return config;
    },
    validar: (consulta) => validarSql(consulta, 'mysql'),

    cerrar(id) {
      const actual = pools.get(id);
      pools.delete(id);
      return actual?.pool.end().catch(() => {});
    },

    async probar(conn) {
      let c;
      try {
        c = await mysqlDriver.createConnection(opciones(conn));
        const [[info]] = await c.query({ sql: 'select database() as base, version() as version', rowsAsArray: false });
        const [esquemas] = await c.query({
          sql: `select table_schema as nombre, count(*) as tablas from information_schema.tables
                where table_schema not in ('information_schema', 'performance_schema', 'mysql', 'sys') group by table_schema order by 1`,
          rowsAsArray: false,
        });
        return { base: info.base, version: `${etiqueta} ${info.version}`, esquemas: esquemas.map((e) => ({ nombre: e.nombre, tablas: Number(e.tablas) })) };
      } catch (err) {
        throw traducir(err);
      } finally {
        await c?.end().catch(() => c?.destroy());
      }
    },

    async tablas(conn) {
      try {
        const [filas] = await poolDe(conn).query({
          sql: `select table_name as tabla, column_name as columna, data_type as tipo from information_schema.columns
                where table_schema = ? order by table_name, ordinal_position`,
          values: [conn.base_datos], rowsAsArray: false,
        });
        return agruparTablas(filas.map((f) => ({ tabla: f.tabla, columna: f.columna, tipo: tipoDb(String(f.tipo).toLowerCase()), tipoDb: f.tipo })),
          (t) => `select * from \`${t.replace(/`/g, '``')}\` limit 100`, (t) => `\`${t.replace(/`/g, '``')}\``);
      } catch (err) {
        throw traducir(err);
      }
    },

    async ejecutar(conn, sql, { limite }) {
      try {
        const [filas, campos] = await enLectura(conn, (c) => c.query({
          sql: `select * from (\n${sql}\n) as mg_q limit ${limite + 1}`, rowsAsArray: true, timeout: TIEMPO_CONSULTA_MS + 5000,
        }));
        const columnas = campos.map((f) => ({ nombre: f.name, tipo: tipoDe(f.columnType ?? f.type) }));
        const nombres = columnas.map((c) => c.nombre);
        sinRepetidas(nombres);
        const truncado = filas.length > limite;
        const datos = comoObjetos(nombres, truncado ? filas.slice(0, limite) : filas, (v, i) => {
          if (v === null || v === undefined) return null;
          if (columnas[i].tipo === 'tiempo') return fecha(v);
          if (Buffer.isBuffer(v)) return '(binario)';
          if (typeof v === 'object') return JSON.stringify(v).slice(0, 1000);
          return v;
        });
        return { columnas, filas: datos, truncado };
      } catch (err) {
        throw traducir(err);
      }
    },
  };
}

export const mysql = crearConector('mysql', 'MySQL', 'mysql');
export const mariadb = crearConector('mariadb', 'MariaDB', 'maria');
