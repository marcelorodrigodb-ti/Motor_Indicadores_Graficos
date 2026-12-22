// Conector SQL Server (paquete mssql / tedious, autenticación de SQL Server). SQL Server no tiene
// sesiones de solo lectura: la protección real es el permiso del usuario (db_datareader).
import sql from 'mssql';
import { falla } from '../errores.js';
import { TIEMPO_CONSULTA_MS } from '../config.js';
import { validarSql } from '../sql-guard.js';
import { CAMPO_SSL, limpiarCampos, mensajeRed, sinRepetidas, comoObjetos, agruparTablas } from './comun.js';

const CAMPOS = [
  {
    nombre: 'host', etiqueta: 'Servidor', tipo: 'texto', obligatorio: true, ejemplo: 'SERVIDOR o SERVIDOR\\INSTANCIA', max: 270,
    patron: /^[A-Za-z0-9._-]{1,200}(\\[A-Za-z0-9_$#-]{1,64})?$/, mensajePatron: 'El servidor no es válido.',
  },
  { nombre: 'puerto', etiqueta: 'Puerto', tipo: 'numero', opcional: true, ejemplo: '1433 (vacío si usas instancia)', ayuda: 'Déjalo vacío para usar 1433, o para resolver la instancia con SQL Browser.' },
  { nombre: 'base_datos', etiqueta: 'Base de datos', tipo: 'texto', obligatorio: true },
  { nombre: 'esquema', etiqueta: 'Esquema', tipo: 'texto', obligatorio: true, defecto: 'dbo' },
  { nombre: 'usuario', etiqueta: 'Usuario', tipo: 'texto', obligatorio: true },
  CAMPO_SSL,
];

export const meta = {
  etiqueta: 'SQL Server', lenguaje: 'sql', campos: CAMPOS, secreto: 'Contraseña', destino: ['host', 'puerto', 'usuario'],
  ayudaConsulta: 'Consulta T-SQL de solo lectura (SELECT o WITH). Usa un usuario con permisos de solo lectura.',
  ejemploConsulta: 'select region, sum(ventas) as total from dbo.ventas group by region',
};

export const limpiar = (entrada) => limpiarCampos(entrada, CAMPOS);
export const validar = (consulta) => validarSql(consulta, 'tsql');

function configuracion(conn) {
  const [servidor, instancia] = conn.host.split('\\');
  // Con instancia y sin puerto, SQL Browser resuelve el puerto; sin instancia se usa 1433.
  const puerto = conn.puerto || (instancia ? 0 : 1433);
  return {
    server: servidor, ...(puerto ? { port: puerto } : {}), database: conn.base_datos, user: conn.usuario, password: conn.clave || '',
    connectionTimeout: 8000, requestTimeout: TIEMPO_CONSULTA_MS,
    pool: { max: 4, min: 0, idleTimeoutMillis: 30000 },
    options: {
      encrypt: conn.ssl !== 'disable', trustServerCertificate: conn.ssl !== 'verify', ...(instancia ? { instanceName: instancia } : {}),
      readOnlyIntent: true, enableArithAbort: true, appName: 'motor-grafico',
    },
  };
}

const pools = new Map(); // id del origen -> { huella, promesa }
function poolDe(conn) {
  const huella = JSON.stringify([conn.host, conn.puerto, conn.base_datos, conn.usuario, conn.clave, conn.ssl]);
  const actual = pools.get(conn.id);
  if (actual?.huella === huella) return actual.promesa;
  actual?.promesa.then((p) => p.close()).catch(() => {});
  const pool = new sql.ConnectionPool(configuracion(conn));
  pool.on('error', () => {});
  const promesa = pool.connect().catch((err) => { pools.delete(conn.id); throw err; });
  pools.set(conn.id, { huella, promesa });
  return promesa;
}

export async function cerrar(id) {
  const actual = pools.get(id);
  pools.delete(id);
  await actual?.promesa.then((p) => p.close()).catch(() => {});
}

function traducir(err) {
  if (err.status) return err;
  const mensajes = {
    ELOGIN: 'Usuario o contraseña incorrectos, o sin acceso a esa base de datos.',
    ETIMEOUT: 'El servidor tardó demasiado en responder.',
    ESOCKET: 'No se pudo conectar con el servidor (¿servidor o puerto incorrectos, o TCP/IP desactivado?).',
    ECONNCLOSED: 'La conexión con el servidor se cerró.',
  };
  return falla(502, mensajeRed(err) || mensajes[err.code] || err.message || 'No se pudo consultar el origen.');
}

const NUMERICOS = new Set(['tinyint', 'smallint', 'int', 'bigint', 'decimal', 'numeric', 'float', 'real', 'money', 'smallmoney']);
const TIEMPO = new Set(['date', 'datetime', 'datetime2', 'smalldatetime', 'datetimeoffset']);
const tipoDe = (t) => (NUMERICOS.has(t) ? 'numero' : TIEMPO.has(t) ? 'tiempo' : 'texto');

// Fecha sin zona horaria: se muestra la hora tal como está en la base (tedious la entrega como UTC).
function convertirFecha(v, declaracion) {
  if (!(v instanceof Date) || Number.isNaN(v.getTime())) return null;
  const iso = v.toISOString();
  return declaracion === 'date' ? iso.slice(0, 10) : declaracion === 'datetimeoffset' ? iso : iso.slice(0, 19);
}

export async function probar(conn) {
  let pool;
  try {
    pool = await new sql.ConnectionPool(configuracion(conn)).connect();
    const info = (await pool.request().query(`select db_name() as base, cast(serverproperty('productversion') as varchar(50)) as version,
      cast(serverproperty('productmajorversion') as int) as mayor`)).recordset[0];
    const esquemas = (await pool.request().query(`select table_schema as nombre, count(*) as tablas from information_schema.tables
      group by table_schema order by 1`)).recordset;
    return { base: info.base, version: `SQL Server ${info.version}`, esquemas: esquemas.map((e) => ({ nombre: e.nombre, tablas: e.tablas })) };
  } catch (err) {
    throw traducir(err);
  } finally {
    await pool?.close().catch(() => {});
  }
}

export async function tablas(conn) {
  try {
    const pool = await poolDe(conn);
    const r = await pool.request().input('esquema', sql.NVarChar, conn.esquema).query(`
      select table_name as tabla, column_name as columna, data_type as tipo from information_schema.columns
      where table_schema = @esquema order by table_name, ordinal_position`);
    return agruparTablas(r.recordset.map((f) => ({ tabla: f.tabla, columna: f.columna, tipo: tipoDe(f.tipo.toLowerCase()), tipoDb: f.tipo })),
      (t) => `select top 100 * from [${conn.esquema.replace(/]/g, ']]')}].[${t.replace(/]/g, ']]')}]`,
      (t) => `[${conn.esquema.replace(/]/g, ']]')}].[${t.replace(/]/g, ']]')}]`);
  } catch (err) {
    throw traducir(err);
  }
}

// La consulta se ejecuta tal cual y se leen filas hasta límite + 1: entonces se cancela. Así no hace
// falta envolverla (SQL Server no admite ORDER BY dentro de una subconsulta sin TOP).
export async function ejecutar(conn, consulta, { limite }) {
  try {
    const pool = await poolDe(conn);
    const pedido = pool.request();
    pedido.stream = true;
    pedido.arrayRowMode = true;
    const { meta: columnasMeta, filas, truncado } = await new Promise((resolve, reject) => {
      let meta = null;
      const filas = [];
      let cancelado = false;
      let listo = false;
      const terminar = (fn) => { if (!listo) { listo = true; fn(); } };
      pedido.on('recordset', (columnas) => { meta = Array.isArray(columnas) ? columnas : Object.values(columnas).sort((a, b) => a.index - b.index); });
      pedido.on('row', (fila) => {
        if (filas.length > limite) return;
        filas.push(fila);
        if (filas.length > limite && !cancelado) { cancelado = true; pedido.cancel(); }
      });
      pedido.on('error', (err) => { if (cancelado) terminar(() => resolve({ meta, filas, truncado: true })); else terminar(() => reject(err)); });
      pedido.on('done', () => terminar(() => resolve({ meta, filas, truncado: filas.length > limite })));
      pedido.query(consulta);
    });
    if (!columnasMeta) throw falla(400, 'La consulta no devuelve columnas.');
    const nombres = columnasMeta.map((c) => c.name);
    // Con columnas repetidas el controlador las junta: la fila trae más valores que columnas.
    if (filas[0] && filas[0].length !== nombres.length) throw falla(400, 'Hay columnas repetidas: ponles un alias distinto con AS.');
    sinRepetidas(nombres);
    const declaraciones = columnasMeta.map((c) => String(c.type?.declaration || '').toLowerCase());
    const columnas = nombres.map((nombre, i) => ({ nombre, tipo: tipoDe(declaraciones[i]) }));
    const datos = comoObjetos(nombres, truncado ? filas.slice(0, limite) : filas, (v, i) => {
      if (v === null || v === undefined) return null;
      if (columnas[i].tipo === 'tiempo') return convertirFecha(v, declaraciones[i]);
      if (columnas[i].tipo === 'numero') return Number(v);
      if (Buffer.isBuffer(v)) return '(binario)';
      if (typeof v === 'boolean') return v ? 'true' : 'false';
      return typeof v === 'object' ? JSON.stringify(v).slice(0, 1000) : v;
    });
    return { columnas, filas: datos, truncado };
  } catch (err) {
    throw traducir(err);
  }
}
