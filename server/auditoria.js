// Registro de auditoría: qué pasó, quién lo hizo y desde dónde. Nunca guarda contraseñas ni consultas completas.
import { db } from './store.js';

const MAX_FILAS = 20000;
let desdePoda = 0;

// Nunca falla hacia afuera: un problema del registro no debe tumbar la acción que se estaba registrando.
export async function auditar(quien, accion, detalle = '') {
  try {
    const usuario = quien?.usuario?.usuario ?? quien?.nombre ?? '';
    const ip = quien?.socket?.remoteAddress ?? quien?.ip ?? '';
    const limpio = (v, max) => String(v).slice(0, max).replaceAll('\0', ''); // PostgreSQL no guarda el carácter nulo
    await db.ejecutar('insert into auditoria (ts, usuario_id, usuario, accion, detalle, ip) values ($1, $2, $3, $4, $5, $6)',
      [Date.now(), quien?.usuario?.id ?? null, limpio(usuario, 60), limpio(accion, 100), limpio(detalle, 300), limpio(ip, 64)]);
    if (++desdePoda >= 200) {
      desdePoda = 0;
      await db.ejecutar('delete from auditoria where id <= (select max(id) from auditoria) - $1', [MAX_FILAS]);
    }
  } catch (err) {
    console.error('auditoría:', err.message);
  }
}

export function listarAuditoria({ limite = 200, texto = '' } = {}) {
  const n = Math.min(Math.max(Number(limite) || 200, 1), 1000);
  const q = `%${String(texto).trim().slice(0, 60).replaceAll('\0', '').replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  return db.todas(`select id, ts, usuario, accion, detalle, ip from auditoria
    where $1::text = '%%' or usuario ilike $1 escape '\\' or accion ilike $1 escape '\\' or detalle ilike $1 escape '\\'
    order by id desc limit $2`, [q, n]);
}
