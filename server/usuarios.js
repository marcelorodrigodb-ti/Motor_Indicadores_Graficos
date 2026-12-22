// Administración de usuarios (solo para administradores).
import { db, transaccion, esDuplicado } from './store.js';
import { falla } from './errores.js';
import { hashClave, revisarClaveNueva } from './auth.js';

const ROLES = ['admin', 'editor', 'lector'];
const NOMBRE_RE = /^[\p{L}\p{N}._@-]{3,40}$/u;

// Todo cambio que pueda dejar al sistema sin administradores se hace con este candado: dos peticiones a la vez no se saltan la regla.
const LLAVE_ADMINS = 7340021;
const bloquearAdmins = (tx) => tx.ejecutar('select pg_advisory_xact_lock($1)', [LLAVE_ADMINS]);

export const listar = () => db.todas(`
  select u.id, u.usuario, u.rol, u.activo, u.creado, u.ultimo_acceso, u.debe_cambiar_clave,
         (select count(*) from sesiones s where s.usuario_id = u.id and s.expira > $1) as sesiones
  from usuarios u order by lower(u.usuario), u.id`, [Date.now()]);

async function buscar(id, q = db) {
  const u = await q.una('select id, usuario, rol, activo from usuarios where id = $1', [id]);
  if (!u) throw falla(404, 'El usuario no existe.');
  return u;
}

// Siempre debe quedar al menos un administrador activo, o nadie podría administrar.
const quedaOtroAdmin = async (id, q) => (await q.una("select count(*) as n from usuarios where rol = 'admin' and activo = 1 and id <> $1", [id])).n > 0;

export async function crear({ usuario, clave, rol }) {
  const nombre = typeof usuario === 'string' ? usuario.trim() : '';
  if (!NOMBRE_RE.test(nombre)) throw falla(400, 'El usuario debe tener entre 3 y 40 caracteres: letras, números, punto, guion o @.');
  if (!ROLES.includes(rol)) throw falla(400, 'Rol no válido.');
  revisarClaveNueva(clave, nombre);
  if (await db.una('select 1 from usuarios where lower(usuario) = lower($1)', [nombre])) throw falla(409, 'Ese usuario ya existe.');
  try {
    return (await db.una('insert into usuarios (usuario, clave_hash, rol, debe_cambiar_clave) values ($1, $2, $3, 1) returning id', [nombre, hashClave(clave), rol])).id;
  } catch (err) {
    if (esDuplicado(err)) throw falla(409, 'Ese usuario ya existe.'); // otra petición lo creó justo antes
    throw err;
  }
}

export async function actualizar(id, { rol, activo, clave }, actorId) {
  await transaccion(async (tx) => {
    await bloquearAdmins(tx);
    const u = await buscar(id, tx);
    if (rol !== undefined) {
      if (!ROLES.includes(rol)) throw falla(400, 'Rol no válido.');
      if (u.rol === 'admin' && rol !== 'admin' && !(await quedaOtroAdmin(id, tx))) throw falla(400, 'Debe quedar al menos un administrador activo.');
      await tx.ejecutar('update usuarios set rol = $1 where id = $2', [rol, id]);
    }
    if (activo !== undefined) {
      if (typeof activo !== 'boolean') throw falla(400, 'Valor no válido.');
      if (!activo) {
        if (id === actorId) throw falla(400, 'No puedes desactivar tu propio usuario.');
        if (u.rol === 'admin' && !(await quedaOtroAdmin(id, tx))) throw falla(400, 'Debe quedar al menos un administrador activo.');
      }
      await tx.ejecutar('update usuarios set activo = $1 where id = $2', [activo ? 1 : 0, id]);
      if (!activo) await tx.ejecutar('delete from sesiones where usuario_id = $1', [id]);
    }
    if (clave !== undefined && clave !== '') {
      revisarClaveNueva(clave, u.usuario);
      // La clave la eligió un administrador: la persona deberá cambiarla al entrar (salvo que sea la propia).
      await tx.ejecutar('update usuarios set clave_hash = $1, debe_cambiar_clave = $2 where id = $3', [hashClave(clave), id === actorId ? 0 : 1, id]);
      await tx.ejecutar('delete from sesiones where usuario_id = $1', [id]); // obliga a entrar de nuevo con la clave nueva
    }
    // Un cambio de rol se aplica de inmediato porque el rol se lee en cada petición.
  });
}

export async function eliminar(id, actorId) {
  await transaccion(async (tx) => {
    await bloquearAdmins(tx);
    const u = await buscar(id, tx);
    if (id === actorId) throw falla(400, 'No puedes eliminar tu propio usuario.');
    if (u.rol === 'admin' && u.activo && !(await quedaOtroAdmin(id, tx))) throw falla(400, 'Debe quedar al menos un administrador activo.');
    await tx.ejecutar('delete from usuarios where id = $1', [id]);
  });
}
