// Primer arranque con PostgreSQL: si existe la base anterior (data/motor.db, de cuando el sistema usaba SQLite), se copian sus
// datos tal cual: mismos números de identificación, contraseñas ya protegidas, orígenes con su clave cifrada y las sesiones vigentes.
// Se hace una sola vez y dentro de una transacción (o se copia todo o nada). El archivo anterior no se toca: queda como respaldo.
import fs from 'node:fs';
import path from 'node:path';
import { DATOS } from './config.js';

// En el orden en que se pueden insertar sin romper las referencias entre tablas.
const TABLAS = [
  { nombre: 'usuarios', identidad: true },
  { nombre: 'origenes', identidad: true },
  { nombre: 'paneles', identidad: true },
  { nombre: 'paneles_acceso' },
  { nombre: 'presentaciones', identidad: true },
  { nombre: 'consultas_guardadas', identidad: true },
  { nombre: 'alertas', identidad: true },
  { nombre: 'alerta_eventos', identidad: true },
  { nombre: 'auditoria', identidad: true },
  { nombre: 'sesiones', donde: 'expira > ?', parametros: () => [Date.now()] },
];

const LOTE_MAX_PARAMETROS = 30000;

async function copiar(cliente, archivo) {
  const { DatabaseSync } = await import('node:sqlite');
  const origen = new DatabaseSync(archivo, { readOnly: true });
  const resumen = [];
  let nulos = 0;
  try {
    const existentes = new Set(origen.prepare("select name from sqlite_master where type = 'table'").all().map((t) => t.name));
    if (!existentes.has('usuarios')) throw new Error('el archivo no tiene la tabla de usuarios');
    if (origen.prepare('pragma table_info(origenes)').all().some((c) => c.name === 'host')) {
      throw new Error('es de una versión muy antigua: ábrelo una vez con la versión anterior del sistema para actualizarlo');
    }

    const limpiar = (v) => {
      if (typeof v === 'string' && v.includes('\0')) { nulos += 1; return v.replaceAll('\0', ''); } // PostgreSQL no guarda el carácter nulo
      return v;
    };

    for (const t of TABLAS) {
      if (!existentes.has(t.nombre)) continue;
      const enSqlite = origen.prepare(`pragma table_info(${t.nombre})`).all().map((c) => c.name);
      const enPg = new Set((await cliente.query(
        'select column_name from information_schema.columns where table_schema = current_schema() and table_name = $1', [t.nombre],
      )).rows.map((r) => r.column_name));
      const columnas = enSqlite.filter((c) => enPg.has(c)); // lo que la versión anterior no tenía queda con su valor por defecto
      if (!columnas.length) continue;
      const filas = origen.prepare(`select ${columnas.map((c) => `"${c}"`).join(', ')} from ${t.nombre}${t.donde ? ` where ${t.donde}` : ''} order by rowid`)
        .all(...(t.parametros ? t.parametros() : []));
      const porLote = Math.max(1, Math.floor(LOTE_MAX_PARAMETROS / columnas.length));
      for (let i = 0; i < filas.length; i += porLote) {
        const lote = filas.slice(i, i + porLote);
        const valores = [];
        const marcas = lote.map((f, n) => `(${columnas.map((c, k) => { valores.push(limpiar(f[c])); return `$${n * columnas.length + k + 1}`; }).join(', ')})`);
        await cliente.query(`insert into ${t.nombre} (${columnas.map((c) => `"${c}"`).join(', ')})${t.identidad ? ' overriding system value' : ''} values ${marcas.join(', ')}`, valores);
      }
      const { n } = (await cliente.query(`select count(*)::int as n from ${t.nombre}`)).rows[0];
      if (n !== filas.length) throw new Error(`en «${t.nombre}» se leyeron ${filas.length} filas y se copiaron ${n}`);
      // El siguiente número de identificación sigue después del mayor que ya existe.
      if (t.identidad) await cliente.query(`select setval(pg_get_serial_sequence('${t.nombre}', 'id'), greatest(coalesce(max(id), 1), 1), count(*) > 0) from ${t.nombre}`);
      if (filas.length) resumen.push(`${t.nombre} ${filas.length}`);
    }
  } finally {
    origen.close();
  }
  return `${resumen.join(', ') || 'sin filas'}${nulos ? `; ${nulos} texto(s) con caracteres nulos limpiados` : ''}`;
}

// Se llama con el cliente que tiene el candado de arranque: dos procesos no importan a la vez.
export async function importarSqlite(cliente) {
  if ((await cliente.query("select 1 from sistema where clave = 'importacion_sqlite'")).rowCount) return;
  const archivo = path.join(DATOS, 'motor.db');
  const hayUsuarios = (await cliente.query('select 1 from usuarios limit 1')).rowCount > 0;
  let detalle;
  await cliente.query('begin');
  try {
    if (!fs.existsSync(archivo)) detalle = 'no había base anterior';
    else if (hayUsuarios) detalle = 'omitida: la base de PostgreSQL ya tenía usuarios';
    else detalle = `copiado desde ${path.basename(archivo)}: ${await copiar(cliente, archivo)}`;
    await cliente.query("insert into sistema (clave, valor) values ('importacion_sqlite', $1)", [detalle]);
    await cliente.query('commit');
  } catch (err) {
    await cliente.query('rollback');
    throw new Error(`No se pudo importar la base anterior (${archivo}): ${err.message}. No se cambió nada; el archivo sigue intacto.`);
  }
  console.log(`Base de datos: ${detalle}.`);
}
