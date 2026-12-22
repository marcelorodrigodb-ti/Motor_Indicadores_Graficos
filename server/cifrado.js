// Contraseñas de conexión cifradas con AES-256-GCM. El identificador del origen viaja como dato
// autenticado: una contraseña copiada a otra fila no se puede descifrar.
import crypto from 'node:crypto';
import { SECRETO } from './config.js';
import { falla } from './errores.js';

const clave = crypto.createHash('sha256').update(SECRETO).digest();

export function cifrar(texto, id) {
  if (!texto) return '';
  const iv = crypto.randomBytes(12);
  const cifrador = crypto.createCipheriv('aes-256-gcm', clave, iv);
  cifrador.setAAD(Buffer.from(String(id)));
  const datos = Buffer.concat([cifrador.update(texto, 'utf8'), cifrador.final()]);
  return Buffer.concat([iv, cifrador.getAuthTag(), datos]).toString('base64');
}

export function descifrar(guardado, id) {
  if (!guardado) return '';
  const crudo = Buffer.from(guardado, 'base64');
  const descifrador = crypto.createDecipheriv('aes-256-gcm', clave, crudo.subarray(0, 12));
  descifrador.setAAD(Buffer.from(String(id)));
  descifrador.setAuthTag(crudo.subarray(12, 28));
  try {
    return Buffer.concat([descifrador.update(crudo.subarray(28)), descifrador.final()]).toString('utf8');
  } catch {
    throw falla(500, 'No se puede descifrar la contraseña del origen (¿cambió APP_SECRET?). Edita el origen y escríbela de nuevo.');
  }
}
