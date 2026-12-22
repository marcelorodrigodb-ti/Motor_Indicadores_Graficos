// Orígenes de datos guardados: validación (la hace cada conector con sus campos), contraseña o token
// cifrado y lectura de la conexión lista para usar.
import { db, transaccion } from './store.js';
import { cifrar, descifrar } from './cifrado.js';
import { CONECTORES } from './conectores/index.js';
import { falla } from './errores.js';

const aOrigen = ({ clave_cifrada, config, ...o }) => ({ ...o, config: JSON.parse(config), tiene_clave: !!clave_cifrada });

export const listar = async () => (await db.todas('select * from origenes order by lower(nombre), id')).map(aOrigen);

async function fila(id) {
  const n = Number(id);
  const f = Number.isInteger(n) && n >= 1 && n <= 2147483647 ? await db.una('select * from origenes where id = $1', [n]) : undefined;
  if (!f) throw falla(404, 'El origen no existe.');
  return f;
}
export const obtener = async (id) => aOrigen(await fila(id));

// Conexión plana (los campos del conector al mismo nivel) con la clave descifrada.
export async function conexion(id) {
  const f = await fila(id);
  return { id: f.id, tipo: f.tipo, nombre: f.nombre, ...JSON.parse(f.config), clave: descifrar(f.clave_cifrada, f.id) };
}

function limpiar(entrada) {
  const tipo = typeof entrada?.tipo === 'string' ? entrada.tipo.trim() : '';
  if (!Object.hasOwn(CONECTORES, tipo)) throw falla(400, 'Tipo de origen no válido.');
  const clave = typeof entrada?.clave === 'string' ? entrada.clave : '';
  if (clave.length > 2000 || clave.includes('\0')) throw falla(400, `${CONECTORES[tipo].meta.secreto} no es válida.`);
  const nombre = typeof entrada?.nombre === 'string' ? entrada.nombre.trim() : '';
  return { tipo, nombre, config: CONECTORES[tipo].modulo.limpiar(entrada?.config || {}), clave };
}

const nombreValido = (nombre) => {
  if (!nombre || nombre.length > 60) throw falla(400, 'Escribe un nombre de hasta 60 caracteres.');
};

// Al editar sin escribir la clave se reutiliza la guardada, solo si el destino no cambió.
async function conClave(id, datos) {
  if (!id || datos.clave) return datos;
  const antes = await conexion(id);
  if (!antes.clave) return datos;
  const destino = CONECTORES[datos.tipo].meta.destino;
  const movido = antes.tipo !== datos.tipo || destino.some((campo) => antes[campo] !== datos.config[campo]);
  if (movido) throw falla(400, 'Cambiaste el destino o el usuario: escribe la contraseña (o el token) de nuevo.');
  return { ...datos, clave: antes.clave };
}

// Datos listos para probar una conexión sin guardarla (el nombre no hace falta).
export async function paraProbar(entrada) {
  const id = entrada?.id ? Number(entrada.id) : 0;
  const datos = await conClave(id, limpiar(entrada));
  return { id, tipo: datos.tipo, ...datos.config, clave: datos.clave };
}

export async function crear(entrada) {
  const d = limpiar(entrada);
  nombreValido(d.nombre);
  // La clave se cifra con el número del origen, que solo se conoce al guardarlo: las dos cosas van juntas.
  return transaccion(async (tx) => {
    const { id } = await tx.una('insert into origenes (nombre, tipo, config) values ($1, $2, $3) returning id', [d.nombre, d.tipo, JSON.stringify(d.config)]);
    await tx.ejecutar('update origenes set clave_cifrada = $1 where id = $2', [cifrar(d.clave, id), id]);
    return id;
  });
}

export async function actualizar(id, entrada) {
  await fila(id);
  const d = await conClave(Number(id), limpiar(entrada));
  nombreValido(d.nombre);
  await db.ejecutar('update origenes set nombre = $1, tipo = $2, config = $3, clave_cifrada = $4 where id = $5',
    [d.nombre, d.tipo, JSON.stringify(d.config), cifrar(d.clave, id), Number(id)]);
}

export async function eliminar(id) {
  await fila(id);
  await db.ejecutar('delete from origenes where id = $1', [Number(id)]);
}
