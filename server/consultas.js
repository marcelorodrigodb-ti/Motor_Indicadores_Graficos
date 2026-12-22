// Ejecución de consultas contra un origen. Cada lectura se hace una sola vez por periodo (el que fija el tablero: 1, 5, 15… minutos,
// alineado al reloj): todas las personas y recargas dentro del mismo periodo reciben la misma respuesta, y nadie puede forzar otra lectura.
import crypto from 'node:crypto';
import { conexion } from './origenes.js';
import { conectorDe } from './conectores/index.js';
import { MAX_FILAS } from './config.js';
import { falla } from './errores.js';

const MINUTO = 60000;
const lecturas = new Map(); // clave -> { inicio, fin, datos: promesa }
const MAX_LECTURAS = 300; // tope de resultados en memoria

// Un origen no recibe más de unas pocas consultas a la vez: un tablero con muchos widgets (o muchas personas mirándolo)
// no tumba una base de datos. Las demás esperan su turno; si la fila crece demasiado se rechaza con un mensaje claro.
const SIMULTANEAS = 4;
const MAX_EN_ESPERA = 60;
const turnos = new Map(); // origen -> { activas, espera: [] }

function conTurno(origenId, trabajo) {
  let t = turnos.get(origenId);
  if (!t) { t = { activas: 0, espera: [] }; turnos.set(origenId, t); }
  const correr = () => {
    t.activas += 1;
    return Promise.resolve().then(trabajo).finally(() => {
      t.activas -= 1;
      const siguiente = t.espera.shift();
      if (siguiente) siguiente();
      else if (t.activas === 0) turnos.delete(origenId);
    });
  };
  if (t.activas < SIMULTANEAS) return correr();
  if (t.espera.length >= MAX_EN_ESPERA) return Promise.reject(falla(503, 'El origen está muy ocupado. Inténtalo de nuevo en un momento.'));
  return new Promise((resolver, rechazar) => { t.espera.push(() => correr().then(resolver, rechazar)); });
}

function recordar(clave, cargar, periodo) {
  const ahora = Date.now();
  const inicio = Math.floor(ahora / periodo) * periodo;
  let entrada = lecturas.get(clave);
  if (entrada?.inicio !== inicio) {
    for (const [k, e] of lecturas) if (e.fin <= ahora) lecturas.delete(k);
    entrada = { inicio, fin: inicio + periodo, datos: Promise.resolve().then(cargar) };
    lecturas.set(clave, entrada);
    if (lecturas.size > MAX_LECTURAS) lecturas.delete(lecturas.keys().next().value);
  }
  return entrada.datos.then((datos) => ({ datos, minuto: entrada.inicio, proxima: entrada.fin }));
}

export function olvidarOrigen(id) {
  for (const k of lecturas.keys()) if (k.startsWith(`${id}:`)) lecturas.delete(k);
}

// opciones.cache = false: lectura directa (probar una consulta siempre va a la base).
export async function ejecutarConsulta(origenId, consulta, { limite = MAX_FILAS, cache = true, cadaMin = 1 } = {}) {
  const conn = await conexion(origenId);
  const conector = conectorDe(conn.tipo);
  const texto = conector.validar(consulta);
  const tope = Math.min(Math.max(Number(limite) || MAX_FILAS, 1), MAX_FILAS);
  const leer = () => conTurno(conn.id, () => conector.ejecutar(conn, texto, { limite: tope }));
  if (!cache) return { ...(await leer()), minuto: Date.now() };
  const periodo = Math.max(Math.floor(Number(cadaMin)) || 1, 1) * MINUTO;
  const clave = `${conn.id}:${crypto.createHash('sha1').update(texto).digest('hex')}:${tope}:${periodo}`;
  const { datos, minuto, proxima } = await recordar(clave, leer, periodo);
  return { ...datos, minuto, proxima };
}
