// Configuración: se lee de variables de entorno y del archivo .env (que no pisa las ya definidas).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(path.join(RAIZ, '.env')); } catch { /* sin .env: valores por defecto */ }

const entero = (valor, defecto, min, max) => {
  const n = Number(valor);
  return Number.isInteger(n) ? Math.min(Math.max(n, min), max) : defecto;
};

export const PUERTO = entero(process.env.PORT, 3502, 1, 65535);
export const HOST = process.env.HOST || '127.0.0.1';
export const LOCAL = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
export const DATOS = path.resolve(RAIZ, process.env.DATA_DIR || 'data');
export const CLIENTE = path.join(RAIZ, 'client', 'dist');

// Base de datos del sistema (usuarios, permisos, tableros, textos, imágenes…): PostgreSQL. En .env:
//   DATABASE_URL=postgresql://usuario:clave@127.0.0.1:5432/motor_grafico
// También sirven las variables habituales de PostgreSQL (PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD).
export const DATABASE_URL = process.env.DATABASE_URL || '';

// Tamaño máximo de cada imagen que se sube (en MB).
export const MAX_IMAGEN_MB = entero(process.env.MAX_IMAGE_MB, 5, 1, 25);

// Filas máximas que devuelve una consulta a un widget (y tope absoluto).
export const MAX_FILAS = entero(process.env.MAX_ROWS, 5000, 100, 100000);
export const TIEMPO_CONSULTA_MS = entero(process.env.QUERY_TIMEOUT_MS, 30000, 1000, 300000);

// Cada cuánto el servidor mira qué alertas toca evaluar (ms). Cada alerta tiene su propio intervalo en minutos.
export const ALERTAS_TICK_MS = entero(process.env.ALERTAS_TICK_MS, 30000, 200, 600000);

export const TLS = { pfx: process.env.TLS_PFX, clave: process.env.TLS_PFX_PASSWORD, cert: process.env.TLS_CERT, key: process.env.TLS_KEY };
export const HTTPS = !!(TLS.pfx || (TLS.cert && TLS.key));

// Clave para cifrar las contraseñas de los orígenes. Sin APP_SECRET se genera una y se guarda en data/.
function leerSecreto() {
  const dado = process.env.APP_SECRET || '';
  if (dado.length >= 32) return dado;
  const archivo = path.join(DATOS, 'app.secret');
  try { return fs.readFileSync(archivo, 'utf8').trim(); } catch { /* primera ejecución */ }
  const nuevo = crypto.randomBytes(48).toString('base64url');
  fs.mkdirSync(DATOS, { recursive: true });
  fs.writeFileSync(archivo, nuevo, { mode: 0o600 });
  return nuevo;
}
export const SECRETO = leerSecreto();
