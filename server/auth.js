// Usuarios, contraseñas (scrypt), sesiones por cookie y bloqueo tras intentos fallidos.
import crypto from 'node:crypto';
import { db } from './store.js';
import { HTTPS } from './config.js';
import { falla } from './errores.js';

const COOKIE = 'mg_sid';
const SESION_CORTA = 12 * 3600e3;
const SESION_LARGA = 30 * 24 * 3600e3;
const MAX_FALLOS = 10;
const BLOQUEO = 15 * 60e3;

// ---------- Contraseñas ----------
export function hashClave(clave) {
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(clave, sal, 64);
  return `scrypt$${sal.toString('base64')}$${hash.toString('base64')}`;
}

function claveCorrecta(clave, guardada) {
  const [esquema, sal, hash] = String(guardada).split('$');
  if (esquema !== 'scrypt' || !sal || !hash) return false;
  const esperado = Buffer.from(hash, 'base64');
  const obtenido = crypto.scryptSync(clave, Buffer.from(sal, 'base64'), esperado.length);
  return crypto.timingSafeEqual(esperado, obtenido);
}

// Un hash de relleno hace que un usuario inexistente tarde lo mismo que uno real.
const RELLENO = hashClave(crypto.randomBytes(8).toString('hex'));

// ---------- Bloqueo por dirección ----------
// También lo usan las contraseñas de presentaciones públicas (clave «pub:…»).
const fallos = new Map(); // clave -> { n, desde }
export function bloqueada(clave) {
  const f = fallos.get(clave);
  if (!f) return false;
  if (Date.now() - f.desde > BLOQUEO) { fallos.delete(clave); return false; }
  return f.n >= MAX_FALLOS;
}
export function anotarFallo(clave) {
  const f = fallos.get(clave);
  if (!f || Date.now() - f.desde > BLOQUEO) fallos.set(clave, { n: 1, desde: Date.now() });
  else f.n++;
  if (fallos.size > 5000) fallos.clear();
}
export const olvidarFallos = (clave) => fallos.delete(clave);
const intentosRestantes = (clave) => Math.max(MAX_FALLOS - (fallos.get(clave)?.n || 0), 0);
export const ipDe = (req) => req.socket.remoteAddress || '?';

// ---------- Contraseñas nuevas ----------
export function revisarClaveNueva(clave, usuario) {
  if (typeof clave !== 'string' || clave.length < 10) throw falla(400, 'La contraseña debe tener al menos 10 caracteres.');
  if (clave.length > 200) throw falla(400, 'La contraseña es demasiado larga.');
  if (usuario && clave.toLowerCase() === String(usuario).toLowerCase()) throw falla(400, 'La contraseña no puede ser igual al usuario.');
  if (/^(.)\1+$/.test(clave)) throw falla(400, 'La contraseña es demasiado simple.');
}

export const verificarClave = (clave, guardada) => claveCorrecta(String(clave || ''), guardada);

// ---------- Sesiones ----------
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

function cookieDe(req) {
  for (const parte of String(req.headers.cookie || '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === COOKIE) return parte.slice(i + 1).trim();
  }
  return null;
}

const atributos = (extra) => ['Path=/', 'HttpOnly', 'SameSite=Lax', HTTPS && 'Secure', extra].filter(Boolean).join('; ');

export async function iniciarSesion(req, res, { usuario, clave, recordar }) {
  const ip = ipDe(req);
  if (bloqueada(ip)) throw falla(429, 'Demasiados intentos fallidos. Espera 15 minutos.');
  const nombre = String(usuario || '');
  // Un nombre imposible (con carácter nulo o enorme) no puede existir: se trata como usuario inexistente.
  const fila = nombre.includes('\0') || nombre.length > 200 ? undefined
    : await db.una('select id, usuario, clave_hash, rol, activo, debe_cambiar_clave from usuarios where lower(usuario) = lower($1)', [nombre]);
  const bien = claveCorrecta(String(clave || ''), fila?.clave_hash || RELLENO) && fila?.activo === 1;
  if (!bien) {
    anotarFallo(ip);
    const quedan = intentosRestantes(ip);
    throw falla(401, `Usuario o contraseña incorrectos.${quedan <= 3 ? ` Te quedan ${quedan} ${quedan === 1 ? 'intento' : 'intentos'}.` : ''}`);
  }
  olvidarFallos(ip);
  await db.ejecutar('update usuarios set ultimo_acceso = ahora_utc() where id = $1', [fila.id]);
  const token = crypto.randomBytes(32).toString('base64url');
  const duracion = recordar ? SESION_LARGA : SESION_CORTA;
  await db.ejecutar('insert into sesiones (token_hash, usuario_id, expira) values ($1, $2, $3)', [hashToken(token), fila.id, Date.now() + duracion]);
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; ${atributos(`Max-Age=${Math.floor(duracion / 1000)}`)}`);
  return { id: fila.id, usuario: fila.usuario, rol: fila.rol, debe_cambiar_clave: !!fila.debe_cambiar_clave };
}

export async function cerrarSesion(req, res) {
  const token = cookieDe(req);
  if (token) await db.ejecutar('delete from sesiones where token_hash = $1', [hashToken(token)]);
  res.setHeader('Set-Cookie', `${COOKIE}=; ${atributos('Max-Age=0')}`);
}

// Cambia la contraseña del propio usuario. Las demás sesiones se cierran; esta sigue abierta.
// En el primer ingreso (contraseña provisional) también se puede elegir el nombre de usuario.
const NOMBRE_USUARIO_RE = /^[\p{L}\p{N}._@-]{3,40}$/u;
export async function cambiarClavePropia(req, { actual, nueva, usuario: nombreNuevo }) {
  const ip = ipDe(req);
  if (bloqueada(ip)) throw falla(429, 'Demasiados intentos fallidos. Espera 15 minutos.');
  const fila = await db.una('select clave_hash from usuarios where id = $1', [req.usuario.id]);
  if (!claveCorrecta(String(actual || ''), fila.clave_hash)) {
    anotarFallo(ip);
    throw falla(400, 'La contraseña actual no es correcta.');
  }
  let nombre = req.usuario.usuario;
  if (nombreNuevo !== undefined && String(nombreNuevo).trim() !== nombre) {
    if (!req.usuario.debe_cambiar_clave) throw falla(403, 'El nombre de usuario solo se puede elegir en el primer ingreso.');
    nombre = String(nombreNuevo).trim();
    if (!NOMBRE_USUARIO_RE.test(nombre)) throw falla(400, 'El usuario debe tener entre 3 y 40 caracteres: letras, números, punto, guion o @.');
    if (await db.una('select 1 from usuarios where lower(usuario) = lower($1) and id <> $2', [nombre, req.usuario.id])) throw falla(409, 'Ese usuario ya existe.');
  }
  revisarClaveNueva(nueva, nombre);
  if (nueva === actual) throw falla(400, 'La contraseña nueva debe ser distinta de la actual.');
  olvidarFallos(ip);
  try {
    await db.ejecutar('update usuarios set usuario = $1, clave_hash = $2, debe_cambiar_clave = 0 where id = $3', [nombre, hashClave(nueva), req.usuario.id]);
  } catch (err) {
    if (err?.code === '23505') throw falla(409, 'Ese usuario ya existe.');
    throw err;
  }
  await db.ejecutar('delete from sesiones where usuario_id = $1 and token_hash <> $2', [req.usuario.id, hashToken(cookieDe(req) || '')]);
}

export async function usuarioDe(req) {
  const token = cookieDe(req);
  if (!token) return null;
  return (await db.una(`
    select u.id, u.usuario, u.rol, u.debe_cambiar_clave from sesiones s join usuarios u on u.id = s.usuario_id
    where s.token_hash = $1 and s.expira > $2 and u.activo = 1`, [hashToken(token), Date.now()])) || null;
}

const limpiarSesiones = () => db.ejecutar('delete from sesiones where expira <= $1', [Date.now()])
  .catch((err) => console.error('sesiones vencidas:', err.message));
setInterval(limpiarSesiones, 3600e3).unref();
limpiarSesiones();

// ---------- Middleware ----------
export async function exigirSesion(req, res, next) {
  try {
    const usuario = await usuarioDe(req);
    if (!usuario) return next(falla(401, 'La sesión terminó. Vuelve a entrar.'));
    // Con la contraseña provisional solo se puede elegir la propia.
    if (usuario.debe_cambiar_clave && req.path !== '/auth/clave') return next(falla(403, 'Debes cambiar tu contraseña antes de continuar.'));
    req.usuario = usuario;
    next();
  } catch (err) {
    next(err);
  }
}

// Quien puede cambiar cosas: admin y editor. El lector solo mira.
export const exigirEdicion = (req, res, next) =>
  next(req.usuario.rol === 'lector' ? falla(403, 'Tu usuario solo puede ver.') : undefined);
export const exigirAdmin = (req, res, next) =>
  next(req.usuario.rol !== 'admin' ? falla(403, 'Solo un administrador puede hacer esto.') : undefined);

// ---------- Usuario inicial ----------
// Con la base vacía se crea un administrador: la clave sale de ADMIN_PASSWORD o, si no está, se
// genera una al azar y se muestra una sola vez en la consola.
export async function crearAdministradorInicial() {
  if ((await db.una('select count(*) as n from usuarios')).n > 0) return;
  const usuario = process.env.ADMIN_USER || 'admin';
  let clave = process.env.ADMIN_PASSWORD || '';
  const generada = !clave;
  if (generada) clave = crypto.randomBytes(12).toString('base64url');
  // La clave inicial es provisional: en el primer ingreso se obliga a elegir una propia.
  await db.ejecutar("insert into usuarios (usuario, clave_hash, rol, debe_cambiar_clave) values ($1, $2, 'admin', 1)", [usuario, hashClave(clave)]);
  console.log(`Usuario inicial creado: ${usuario}${generada ? `  clave: ${clave}  (anótala: no se vuelve a mostrar)` : ''}`);
}
