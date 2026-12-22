// Qué puede hacer cada persona con un tablero. Es el mismo cálculo que hace el servidor (nivelDe en server/paneles.js):
// la pantalla lo usa para mostrar el resultado de los cambios antes de guardarlos.
export const ROLES = { admin: 'Administrador', editor: 'Editor', lector: 'Solo lectura' };

export const VISIBILIDADES = [
  ['privado', 'Solo quienes yo elija', 'Nadie más lo ve ni sabe que existe.'],
  ['lectura', 'Todos pueden verlo', 'Cualquier usuario con sesión lo ve, sin poder cambiarlo.'],
  ['edicion', 'Todos lo ven y los editores lo editan', 'Quienes tienen rol Editor también pueden modificarlo.'],
];

// null (sin acceso) | 'ver' | 'editar' | 'propietario'.
// «propio»: es quien creó el tablero. «explicito»: el permiso que se le dio a esa persona en este tablero.
export function nivelEfectivo({ visibilidad, rol, propio = false, explicito = null }) {
  if (rol === 'admin' || propio) return 'propietario';
  let nivel = explicito ?? null;
  if (!nivel && visibilidad === 'edicion' && rol === 'editor') nivel = 'editar';
  if (!nivel && (visibilidad === 'lectura' || visibilidad === 'edicion')) nivel = 'ver';
  if (nivel === 'editar' && rol === 'lector') nivel = 'ver';
  return nivel;
}

// Lo que ya le da a esa persona el acceso general del tablero, sin contar un permiso propio.
export const nivelGeneral = (visibilidad, rol) => nivelEfectivo({ visibilidad, rol });

// Una fila de la tabla de permisos: todo lo que la pantalla necesita saber de una persona.
export function filaDe(persona, { visibilidad, propietarioId, elegidos }) {
  const propio = persona.id === propietarioId;
  const explicito = elegidos[persona.id] ?? null;
  const general = nivelGeneral(visibilidad, persona.rol);
  const efectivo = nivelEfectivo({ visibilidad, rol: persona.rol, propio, explicito });
  const fijo = propio || persona.rol === 'admin'; // su acceso no se puede cambiar
  return {
    ...persona, propio, explicito, general, efectivo, fijo,
    ve: efectivo !== null,
    edita: efectivo === 'editar' || efectivo === 'propietario',
    // «Ver» no se puede quitar si el acceso general ya lo da (un permiso propio solo puede dar «ver» o «editar», no negarlos).
    // «Editar» sí: con el acceso general «los editores editan», un permiso propio de «ver» deja a esa persona solo en lectura.
    verBloqueado: fijo || general !== null,
    editarBloqueado: fijo || persona.rol === 'lector',
  };
}

// Qué pasa al mover el interruptor «Ver» o «Editar» de una persona: devuelve el permiso propio nuevo (o null para quitarlo).
export function permisoTrasVer(fila) {
  return fila.explicito ? null : 'ver';
}
export function permisoTrasEditar(fila) {
  if (!fila.edita) return fila.general === 'editar' ? null : 'editar'; // lo enciende: si el acceso general ya deja editar, basta quitar la restricción
  return fila.general === 'editar' || !fila.general ? 'ver' : null; // lo apaga: queda solo viendo; con acceso general «ver» alcanza con quitar su permiso
}

// ¿Está esta persona limitada a solo ver aunque el acceso general dejaría que edite?
export const restringida = (fila) => fila.general === 'editar' && fila.efectivo === 'ver';

// Cuántas personas pueden editar, solo ver o no tienen acceso.
export function resumenDe(filas) {
  const r = { editan: 0, ven: 0, sin: 0 };
  for (const f of filas) r[f.edita ? 'editan' : f.ve ? 'ven' : 'sin'] += 1;
  return r;
}

// Fecha de la base (UTC, «2026-12-22 14:47:36») a la hora de este equipo.
export function fechaLocal(texto) {
  if (!texto) return '';
  const d = new Date(`${texto.replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? texto : d.toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
