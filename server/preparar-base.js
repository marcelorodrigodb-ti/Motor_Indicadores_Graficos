// Crea (si faltan) el esquema «data» y todas las tablas del sistema, sin encender el servidor.
// Lo usa el instalador justo después de crear el usuario y la base. Uso: node server/preparar-base.js
import { destino, cerrarBase, ESQUEMA } from './store.js'; // al importarlo se conecta y aplica las migraciones

console.log(`Esquema «${ESQUEMA}» y tablas listos en ${destino()}.`);
await cerrarBase();
