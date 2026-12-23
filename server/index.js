// Arranque del servidor de Motor Gráfico. Uso: node server/index.js  (configuración en .env)
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { PUERTO, HOST, LOCAL, HTTPS, TLS, RAIZ } from './config.js';
import { destino, cerrarBase } from './store.js'; // conecta con PostgreSQL y prepara las tablas antes de seguir
import { crearAdministradorInicial } from './auth.js';
import { crearApp } from './app.js';
import { iniciarAlertas } from './alertas.js';
import { migrarRejilla } from './paneles.js';

// Fuera de la propia máquina, sin cifrado la contraseña viaja en claro.
if (!LOCAL && !HTTPS) console.warn('Aviso: sin HTTPS (TLS_PFX o TLS_CERT y TLS_KEY) la contraseña viaja sin cifrar por la red.');

console.log(`Base de datos: PostgreSQL ${destino()}`);
await crearAdministradorInicial();
await migrarRejilla();

const archivo = (p) => fs.readFileSync(path.resolve(RAIZ, p));
const app = crearApp();
const servidor = HTTPS
  ? https.createServer(TLS.pfx ? { pfx: archivo(TLS.pfx), passphrase: TLS.clave } : { cert: archivo(TLS.cert), key: archivo(TLS.key) }, app)
  : http.createServer(app);

// Una conexión sin actividad se cierra, para que nadie agote el servidor dejándolas abiertas.
servidor.timeout = 120000;
servidor.headersTimeout = 30000;
servidor.maxConnections = 500;

// Una tarea en segundo plano que falle se anota y el servidor sigue atendiendo.
process.on('unhandledRejection', (err) => console.error('promesa sin atender', err?.stack || err));

servidor.listen(PUERTO, HOST, () => {
  console.log(`Motor Gráfico en ${HTTPS ? 'https' : 'http'}://${HOST}:${PUERTO}`);
  iniciarAlertas();
});
servidor.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `El puerto ${PUERTO} ya está en uso.` : err.message);
  process.exit(1);
});

// Al cerrar el servicio (Ctrl+C o cierre ordenado) se terminan las conexiones con la base.
for (const señal of ['SIGINT', 'SIGTERM']) {
  process.once(señal, () => {
    servidor.close();
    cerrarBase().catch(() => {}).finally(() => process.exit(0));
  });
}
