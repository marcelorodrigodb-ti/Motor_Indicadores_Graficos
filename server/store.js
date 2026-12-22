// Metadatos de la aplicación (usuarios, sesiones, permisos, orígenes, tableros, alertas, imágenes…) en PostgreSQL.
// Las consultas de datos van siempre a los orígenes, no aquí.
//
// Uso en los demás módulos (todo es asíncrono):
//   await db.una('select … where id = $1', [id])      → la primera fila o undefined
//   await db.todas('select …', [..])                   → arreglo de filas
//   await db.ejecutar('update …', [..])                → { cambios, filas }
//   await transaccion(async (tx) => { await tx.ejecutar(…); … })   → o se aplica todo o nada (tx tiene los mismos métodos)
import pg from 'pg';
import { DATABASE_URL } from './config.js';
import { MIGRACIONES } from './esquema.js';
import { importarSqlite } from './importar-sqlite.js';

// bigint (contadores, marcas de tiempo en milisegundos) llega como número: caben de sobra en un double.
pg.types.setTypeParser(20, (v) => Number(v));

const LLAVE_ARRANQUE = 7340011; // candado para que dos procesos no migren a la vez

// Todas las tablas del sistema viven en el esquema «data» de la base (el esquema «public» queda sin usar).
// Cada conexión arranca con ese esquema como camino de búsqueda: en las consultas no hace falta escribir «data.».
export const ESQUEMA = 'data';

export const pool = new pg.Pool({
  ...(DATABASE_URL ? { connectionString: DATABASE_URL } : {}),
  options: `-c search_path=${ESQUEMA}`,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  application_name: 'motor-grafico-sistema',
});
// Una conexión en reposo que se cae no debe tumbar el servidor.
pool.on('error', (err) => console.error('PostgreSQL (conexión en reposo):', err.message));

const mensajeDe = (err) => err?.message || err?.errors?.map((e) => e.message).filter(Boolean).join('; ') || err?.code || 'sin detalle';

// Sin la clave: solo para mostrar a dónde se conecta.
export function destino() {
  try {
    if (DATABASE_URL) {
      const u = new URL(DATABASE_URL);
      return `${u.hostname || 'localhost'}:${u.port || 5432}/${decodeURIComponent(u.pathname.slice(1))} como ${decodeURIComponent(u.username)}`;
    }
  } catch { /* dirección ilegible */ }
  return `${process.env.PGHOST || 'localhost'}:${process.env.PGPORT || 5432}/${process.env.PGDATABASE || '?'} como ${process.env.PGUSER || '?'}`;
}

const metodos = (ejecutor) => ({
  todas: async (sql, params) => (await ejecutor.query(sql, params)).rows,
  una: async (sql, params) => (await ejecutor.query(sql, params)).rows[0],
  ejecutar: async (sql, params) => {
    const r = await ejecutor.query(sql, params);
    return { cambios: r.rowCount ?? 0, filas: r.rows };
  },
});

export const db = metodos(pool);

// ¿Fue un valor repetido en una columna única?
export const esDuplicado = (err) => err?.code === '23505';

// Ejecuta varias operaciones como una sola: o se aplican todas o ninguna. Dentro hay que usar «tx», no «db».
export async function transaccion(trabajo) {
  const cliente = await pool.connect();
  let roto = false;
  try {
    await cliente.query('begin');
    const resultado = await trabajo(metodos(cliente));
    await cliente.query('commit');
    return resultado;
  } catch (err) {
    try { await cliente.query('rollback'); } catch { roto = true; } // la conexión se perdió: se descarta
    throw err;
  } finally {
    cliente.release(roto);
  }
}

async function iniciar() {
  if (!DATABASE_URL && !process.env.PGDATABASE) {
    throw new Error('Falta la conexión a PostgreSQL. Agrega en .env, por ejemplo:\n  DATABASE_URL=postgresql://usuario:clave@127.0.0.1:5432/motor_grafico');
  }
  let cliente;
  try {
    cliente = await pool.connect();
  } catch (err) {
    throw new Error(`No se pudo conectar a PostgreSQL (${destino()}): ${mensajeDe(err)}\nRevisa DATABASE_URL en .env y que el servicio de PostgreSQL esté activo.`);
  }
  try {
    await cliente.query('select pg_advisory_lock($1)', [LLAVE_ARRANQUE]);
    try {
      await cliente.query(`create schema if not exists ${ESQUEMA}`);
    } catch (err) {
      throw new Error(`No se pudo crear el esquema «${ESQUEMA}» en la base (${destino()}): ${mensajeDe(err)}\nEl usuario de la base necesita permiso para crear en ella.`);
    }
    // Si el esquema ya existía a nombre de otro usuario, «create schema if not exists» no hace nada y lo siguiente
    // fallaría con un mensaje confuso: se avisa aquí, con el comando que lo arregla.
    const acceso = (await cliente.query(
      `select current_user as yo, pg_get_userbyid(nspowner) as dueno,
              has_schema_privilege(current_user, nspname, 'USAGE') as uso, has_schema_privilege(current_user, nspname, 'CREATE') as crear
         from pg_namespace where nspname = $1`, [ESQUEMA])).rows[0];
    if (acceso && !(acceso.uso && acceso.crear)) {
      const nombre = /^[a-z_][a-z0-9_]*$/.test(acceso.yo) ? acceso.yo : `"${acceso.yo.replaceAll('"', '""')}"`;
      throw new Error(`El esquema «${ESQUEMA}» ya existe en la base (${destino()}) a nombre de «${acceso.dueno}» y el usuario «${acceso.yo}» no tiene permiso para usarlo.\nCon un administrador de PostgreSQL, conectado a esa misma base, ejecuta:\n  ALTER SCHEMA ${ESQUEMA} OWNER TO ${nombre};`);
    }
    await cliente.query('create table if not exists migraciones (version integer primary key, nombre text not null, aplicada timestamptz not null default now())');
    const hechas = new Set((await cliente.query('select version from migraciones')).rows.map((r) => r.version));
    for (const m of MIGRACIONES) {
      if (hechas.has(m.version)) continue;
      await cliente.query('begin');
      try {
        await cliente.query(m.sql);
        await cliente.query('insert into migraciones (version, nombre) values ($1, $2)', [m.version, m.nombre]);
        await cliente.query('commit');
      } catch (err) {
        await cliente.query('rollback');
        throw new Error(`No se pudo preparar la base (migración ${m.version}, ${m.nombre}): ${mensajeDe(err)}`);
      }
      console.log(`Base de datos: migración ${m.version} aplicada (${m.nombre}).`);
    }
    await importarSqlite(cliente);
  } finally {
    try { await cliente.query('select pg_advisory_unlock($1)', [LLAVE_ARRANQUE]); } catch { /* se libera al cerrar la conexión */ }
    cliente.release();
  }
}

try {
  await iniciar();
} catch (err) {
  console.error(`\n${err.message}\n`);
  process.exit(1);
}

export const cerrarBase = () => pool.end();
