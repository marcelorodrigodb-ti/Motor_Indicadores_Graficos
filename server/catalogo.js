// Catálogo de datos: consultas guardadas para reutilizar y estado de los orígenes.
import { db } from './store.js';
import { falla } from './errores.js';
import { listar as listarOrigenes, conexion } from './origenes.js';
import { conectorDe } from './conectores/index.js';

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const salida = ({ creado_por, ...f }) => f;

export async function listar() {
  const filas = await db.todas(`
    select c.*, o.nombre as origen_nombre, o.tipo as origen_tipo, u.usuario as autor
    from consultas_guardadas c
    join origenes o on o.id = c.origen_id
    left join usuarios u on u.id = c.creado_por
    order by lower(c.nombre), c.id`);
  return filas.map(salida);
}

async function limpiar(entrada) {
  const nombre = texto(entrada?.nombre, 1000);
  if (!nombre || nombre.length > 80) throw falla(400, 'Escribe un nombre de hasta 80 caracteres.');
  const consulta = typeof entrada?.consulta === 'string' ? entrada.consulta.trim() : '';
  if (!consulta) throw falla(400, 'La consulta está vacía.');
  if (consulta.length > 20000 || consulta.includes('\0')) throw falla(400, 'La consulta no es válida (máximo 20.000 caracteres).');
  const origenId = Number(entrada?.origen_id);
  if (!Number.isInteger(origenId) || origenId < 1 || origenId > 2147483647 || !(await db.una('select 1 from origenes where id = $1', [origenId]))) {
    throw falla(400, 'Elige un origen que exista.');
  }
  return { nombre, descripcion: texto(entrada?.descripcion, 300), origen_id: origenId, consulta };
}

async function sinRepetir(nombre, salvoId = 0) {
  if (await db.una('select 1 from consultas_guardadas where lower(nombre) = lower($1) and id <> $2', [nombre, salvoId])) {
    throw falla(409, 'Ya hay una consulta guardada con ese nombre.');
  }
}

export async function crear(entrada, usuarioId) {
  const d = await limpiar(entrada);
  await sinRepetir(d.nombre);
  return (await db.una('insert into consultas_guardadas (nombre, descripcion, origen_id, consulta, creado_por) values ($1, $2, $3, $4, $5) returning id',
    [d.nombre, d.descripcion, d.origen_id, d.consulta, usuarioId])).id;
}

export async function actualizar(id, entrada) {
  if (!(await db.una('select 1 from consultas_guardadas where id = $1', [id]))) throw falla(404, 'La consulta no existe.');
  const d = await limpiar(entrada);
  await sinRepetir(d.nombre, id);
  await db.ejecutar('update consultas_guardadas set nombre = $1, descripcion = $2, origen_id = $3, consulta = $4, modificado = ahora_utc() where id = $5',
    [d.nombre, d.descripcion, d.origen_id, d.consulta, id]);
}

export async function eliminar(id) {
  if (!(await db.ejecutar('delete from consultas_guardadas where id = $1', [id])).cambios) throw falla(404, 'La consulta no existe.');
}

// Revisa todos los orígenes a la vez. Un origen caído no frena a los demás ni tumba la respuesta.
const ESPERA_MS = 10000;
const conLimite = (promesa) => Promise.race([promesa, new Promise((_, no) => setTimeout(() => no(falla(504, 'No respondió a tiempo.')), ESPERA_MS).unref())]);

export async function estadoOrigenes() {
  return Promise.all((await listarOrigenes()).map(async (o) => {
    const inicio = Date.now();
    try {
      const conn = await conexion(o.id);
      const r = await conLimite(conectorDe(o.tipo).probar(conn));
      return { id: o.id, ok: true, ms: Date.now() - inicio, base: r.base ?? '', version: r.version ?? '', detalle: r.detalle ?? '' };
    } catch (err) {
      return { id: o.id, ok: false, ms: Date.now() - inicio, error: err?.status ? err.message : 'No se pudo conectar.' };
    }
  }));
}
