// Alertas: una regla vigila un número sacado de una consulta y avisa cuando cumple una condición.
// El servidor las evalúa solo, cada cierto número de minutos. Cada cambio de estado queda en un historial
// y puede avisar a una dirección web (webhook), por ejemplo Slack, Teams o n8n.
import { db, transaccion } from './store.js';
import { falla } from './errores.js';
import { cifrar, descifrar } from './cifrado.js';
import { ALERTAS_TICK_MS } from './config.js';
import { conexion } from './origenes.js';
import { ejecutarConsulta } from './consultas.js';
import { RANGOS, resolverRango, resolver } from './macros.js';
import { destinoProhibido } from './conectores/comun.js';

export const OPERADORES = ['>', '>=', '<', '<=', '==', '!='];
export const AGREGACIONES = ['ultima', 'primera', 'suma', 'promedio', 'minimo', 'maximo', 'cuenta'];
const SEVERIDADES = ['info', 'aviso', 'critica'];
const GUARDAR_EVENTOS = 200;
const ESPERA_AVISO_MS = 8000;

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const sinSecretos = ({ webhook, ...f }) => ({ ...f, activa: !!f.activa, tiene_webhook: !!webhook });

const SELECT = `select a.*, o.nombre as origen_nombre, o.tipo as origen_tipo from alertas a join origenes o on o.id = a.origen_id`;

export const listar = async () => (await db.todas(`${SELECT} order by lower(a.nombre), a.id`)).map(sinSecretos);

async function fila(id) {
  const f = await db.una(`${SELECT} where a.id = $1`, [id]);
  if (!f) throw falla(404, 'La alerta no existe.');
  return f;
}

// ---------- Validación ----------
function urlAviso(v) {
  const u = texto(v, 500);
  if (!u) return '';
  let url;
  try { url = new URL(u); } catch { throw falla(400, 'La dirección del aviso no es válida.'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw falla(400, 'La dirección del aviso debe empezar con http:// o https://.');
  if (url.username || url.password) throw falla(400, 'La dirección del aviso no puede llevar usuario ni contraseña.');
  if (destinoProhibido(url.hostname)) throw falla(400, 'Esa dirección no está permitida.');
  return url.toString();
}

async function limpiar(e) {
  const nombre = texto(e?.nombre, 1000);
  if (!nombre || nombre.length > 80) throw falla(400, 'Escribe un nombre de hasta 80 caracteres.');
  const consulta = typeof e?.consulta === 'string' ? e.consulta.trim() : '';
  if (!consulta || consulta.length > 20000 || consulta.includes('\0')) throw falla(400, 'Escribe la consulta (máximo 20.000 caracteres).');
  const origenId = Number(e?.origen_id);
  if (!Number.isInteger(origenId) || origenId < 1 || origenId > 2147483647 || !(await db.una('select 1 from origenes where id = $1', [origenId]))) {
    throw falla(400, 'Elige un origen que exista.');
  }
  const agregacion = AGREGACIONES.includes(e?.agregacion) ? e.agregacion : null;
  if (!agregacion) throw falla(400, 'Agregación no válida.');
  const columna = texto(e?.columna, 128);
  if (agregacion !== 'cuenta' && !columna) throw falla(400, 'Elige la columna que se vigila.');
  if (!OPERADORES.includes(e?.operador)) throw falla(400, 'Elige una condición válida.');
  const umbral = Number(e?.umbral);
  if (e?.umbral === '' || e?.umbral === null || !Number.isFinite(umbral)) throw falla(400, 'El umbral debe ser un número.');
  const intervalo = Number(e?.intervalo_min);
  if (!Number.isInteger(intervalo) || intervalo < 1 || intervalo > 1440) throw falla(400, 'La revisión debe ser cada 1 a 1440 minutos.');
  const repeticiones = Number(e?.repeticiones ?? 1);
  if (!Number.isInteger(repeticiones) || repeticiones < 1 || repeticiones > 20) throw falla(400, 'Las revisiones seguidas deben ser de 1 a 20.');
  return {
    nombre, descripcion: texto(e?.descripcion, 300), origen_id: origenId, consulta,
    rango: Object.hasOwn(RANGOS, e?.rango) ? e.rango : '1h',
    columna: agregacion === 'cuenta' ? '' : columna, agregacion, operador: e.operador, umbral,
    intervalo_min: intervalo, repeticiones, severidad: SEVERIDADES.includes(e?.severidad) ? e.severidad : 'aviso',
  };
}

async function sinRepetir(nombre, salvoId = 0) {
  if (await db.una('select 1 from alertas where lower(nombre) = lower($1) and id <> $2', [nombre, salvoId])) throw falla(409, 'Ya hay una alerta con ese nombre.');
}

export async function crear(entrada, usuarioId) {
  const d = await limpiar(entrada);
  await sinRepetir(d.nombre);
  const url = urlAviso(entrada?.webhook);
  // La dirección del aviso se cifra con el número de la alerta, que solo se conoce al guardarla: las dos cosas van juntas.
  return transaccion(async (tx) => {
    const { id } = await tx.una(`insert into alertas (nombre, descripcion, origen_id, consulta, rango, columna, agregacion, operador, umbral,
      intervalo_min, repeticiones, severidad, webhook_host, creado_por) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) returning id`,
    [d.nombre, d.descripcion, d.origen_id, d.consulta, d.rango, d.columna, d.agregacion, d.operador, d.umbral, d.intervalo_min, d.repeticiones, d.severidad,
      url ? new URL(url).host : '', usuarioId]);
    if (url) await tx.ejecutar('update alertas set webhook = $1 where id = $2', [cifrar(url, `alerta-${id}`), id]);
    return id;
  });
}

// «webhook» vacío o ausente conserva el guardado; «quitar_webhook: true» lo borra.
export async function actualizar(id, entrada) {
  await fila(id);
  const d = await limpiar(entrada);
  await sinRepetir(d.nombre, id);
  const url = urlAviso(entrada?.webhook);
  await transaccion(async (tx) => {
    await tx.ejecutar(`update alertas set nombre = $1, descripcion = $2, origen_id = $3, consulta = $4, rango = $5, columna = $6, agregacion = $7, operador = $8, umbral = $9,
      intervalo_min = $10, repeticiones = $11, severidad = $12, estado = 'nuevo', pendientes = 0, valor = null, ultima_eval = null, cambio_estado = null,
      ultimo_error = '', modificado = ahora_utc() where id = $13`,
    [d.nombre, d.descripcion, d.origen_id, d.consulta, d.rango, d.columna, d.agregacion, d.operador, d.umbral, d.intervalo_min, d.repeticiones, d.severidad, id]);
    if (url) await tx.ejecutar('update alertas set webhook = $1, webhook_host = $2 where id = $3', [cifrar(url, `alerta-${id}`), new URL(url).host, id]);
    else if (entrada?.quitar_webhook === true) await tx.ejecutar("update alertas set webhook = '', webhook_host = '' where id = $1", [id]);
  });
}

export async function eliminar(id) {
  if (!(await db.ejecutar('delete from alertas where id = $1', [id])).cambios) throw falla(404, 'La alerta no existe.');
}

export async function pausar(id, activa) {
  await fila(id);
  await db.ejecutar('update alertas set activa = $1 where id = $2', [activa ? 1 : 0, id]);
}

// ---------- Lectura del valor vigilado ----------
function agregar(valores, agregacion) {
  switch (agregacion) {
    case 'primera': return valores[0];
    case 'suma': return valores.reduce((a, b) => a + b, 0);
    case 'promedio': return valores.reduce((a, b) => a + b, 0) / valores.length;
    case 'minimo': return Math.min(...valores);
    case 'maximo': return Math.max(...valores);
    default: return valores[valores.length - 1]; // última
  }
}

// Ejecuta la consulta de la regla y devuelve { valor, filas, columnas } (valor null si no hay datos).
async function leerValor(r) {
  const conn = await conexion(r.origen_id);
  const consulta = resolver(r.consulta, conn.tipo, { rango: resolverRango({ rango: r.rango }, '1h'), vars: {} });
  const res = await ejecutarConsulta(r.origen_id, consulta, { limite: 2000, cache: false });
  const columnas = res.columnas.map((c) => c.nombre);
  if (r.agregacion === 'cuenta') return { valor: res.filas.length, filas: res.filas.length, columnas };
  if (!res.filas.length) return { valor: null, filas: 0, columnas };
  if (!columnas.includes(r.columna)) throw falla(400, `La consulta no devuelve la columna «${r.columna}».`);
  const numeros = res.filas.map((f) => (f[r.columna] === null || f[r.columna] === '' ? NaN : Number(f[r.columna]))).filter(Number.isFinite);
  if (!numeros.length) return { valor: null, filas: res.filas.length, columnas };
  return { valor: agregar(numeros, r.agregacion), filas: res.filas.length, columnas };
}

const COMPARAR = { '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '==': (a, b) => a === b, '!=': (a, b) => a !== b };
const cumple = (valor, operador, umbral) => COMPARAR[operador](valor, umbral);

const num = (n) => (Number.isInteger(n) ? n.toLocaleString('es-CL') : n.toLocaleString('es-CL', { maximumFractionDigits: 4 }));
const AGREGACION_TEXTO = { ultima: 'último valor', primera: 'primer valor', suma: 'suma', promedio: 'promedio', minimo: 'mínimo', maximo: 'máximo', cuenta: 'cantidad de filas' };
const describir = (r) => `${AGREGACION_TEXTO[r.agregacion]}${r.agregacion === 'cuenta' ? '' : ` de «${r.columna}»`} ${r.operador} ${num(r.umbral)}`;

// Vista previa desde el formulario (sin guardar ni cambiar estados).
export async function probar(entrada) {
  const d = await limpiar(entrada);
  try {
    const { valor, filas, columnas } = await leerValor(d);
    return { ok: true, valor, filas, columnas, cumple: valor === null ? null : cumple(valor, d.operador, d.umbral) };
  } catch (err) {
    return { ok: false, error: err?.status ? err.message : 'No se pudo consultar el origen.' };
  }
}

// ---------- Avisos ----------
const ROTULO = { disparada: 'DISPARADA', resuelta: 'resuelta', error: 'con error' };

async function enviar(url, cuerpo) {
  try {
    const r = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo),
      redirect: 'manual', signal: AbortSignal.timeout(ESPERA_AVISO_MS),
    });
    await r.arrayBuffer().catch(() => {});
    return r.status >= 200 && r.status < 300 ? 'enviado' : `falló: el destino respondió ${r.status}`;
  } catch (err) {
    return `falló: ${err?.name === 'TimeoutError' ? 'el destino no respondió a tiempo' : 'no se pudo conectar'}`;
  }
}

export async function avisoDePrueba(entrada) {
  const url = urlAviso(entrada?.url);
  if (!url) throw falla(400, 'Escribe la dirección del aviso.');
  const texto_ = 'Motor Gráfico: aviso de prueba. Si lo lees, el aviso llega bien.';
  return { resultado: await enviar(url, { text: texto_, texto: texto_, prueba: true }) };
}

function notificar(r, tipo, valor, mensaje) {
  if (!r.webhook) return Promise.resolve('');
  let url;
  try { url = descifrar(r.webhook, `alerta-${r.id}`); } catch { return Promise.resolve('falló: no se pudo leer la dirección del aviso'); }
  const linea = `[${ROTULO[tipo] || tipo}] ${mensaje}`;
  return enviar(url, {
    text: linea, texto: linea, alerta: r.nombre, estado: tipo, severidad: r.severidad, valor, umbral: r.umbral, operador: r.operador,
    columna: r.columna, agregacion: r.agregacion, origen: r.origen_nombre, ts: new Date().toISOString(),
  });
}

async function anotar(alertaId, tipo, valor, mensaje, aviso) {
  await db.ejecutar('insert into alerta_eventos (alerta_id, ts, tipo, valor, mensaje, aviso) values ($1, $2, $3, $4, $5, $6)', [alertaId, Date.now(), tipo, valor, mensaje, aviso]);
  await db.ejecutar('delete from alerta_eventos where alerta_id = $1 and id not in (select id from alerta_eventos where alerta_id = $1 order by id desc limit $2)',
    [alertaId, GUARDAR_EVENTOS]);
}

// ---------- Evaluación ----------
const enCurso = new Set();

// Una pasada: lee el valor, decide el estado y avisa solo cuando algo cambia.
export async function evaluar(id) {
  const r = await fila(id);
  if (enCurso.has(id)) throw falla(409, 'Esta alerta ya se está evaluando.');
  enCurso.add(id);
  try {
    let resultado; // { tipo: 'cumple'|'normal'|'sin_datos'|'error', valor, mensaje }
    try {
      const { valor } = await leerValor(r);
      if (valor === null) resultado = { tipo: 'sin_datos', valor: null, mensaje: `La consulta no devolvió datos para vigilar «${r.columna}».` };
      else resultado = { tipo: cumple(valor, r.operador, r.umbral) ? 'cumple' : 'normal', valor };
    } catch (err) {
      resultado = { tipo: 'error', valor: null, mensaje: err?.status ? err.message : 'No se pudo evaluar la alerta.' };
    }
    const ahora = Date.now();
    const antes = r.estado;
    let estado = antes, pendientes = r.pendientes, evento = null;

    if (resultado.tipo === 'error') {
      estado = 'error'; pendientes = 0;
      if (antes !== 'error') evento = { tipo: 'error', mensaje: `«${r.nombre}» no se pudo evaluar: ${resultado.mensaje}`, avisar: true };
    } else if (resultado.tipo === 'sin_datos') {
      estado = 'sin_datos'; pendientes = 0;
      if (antes !== 'sin_datos') evento = { tipo: 'sin_datos', mensaje: `«${r.nombre}»: ${resultado.mensaje}`, avisar: false };
    } else if (resultado.tipo === 'cumple') {
      pendientes += 1;
      if (pendientes >= r.repeticiones) {
        estado = 'disparada';
        if (antes !== 'disparada') evento = { tipo: 'disparada', mensaje: `«${r.nombre}» se disparó: ${describir(r)} (valor actual: ${num(resultado.valor)}).`, avisar: true };
      } else if (antes !== 'disparada') estado = 'pendiente';
    } else { // normal
      pendientes = 0;
      estado = 'ok';
      if (antes === 'disparada') evento = { tipo: 'resuelta', mensaje: `«${r.nombre}» volvió a la normalidad (valor actual: ${num(resultado.valor)}).`, avisar: true };
      else if (antes === 'error' || antes === 'sin_datos') evento = { tipo: 'normal', mensaje: `«${r.nombre}» volvió a evaluarse con normalidad (valor: ${num(resultado.valor)}).`, avisar: false };
    }

    const aviso = evento?.avisar ? await notificar(r, evento.tipo, resultado.valor, evento.mensaje) : '';
    await db.ejecutar(`update alertas set estado = $1, valor = $2, pendientes = $3, ultima_eval = $4, ultimo_error = $5,
      cambio_estado = case when estado <> $1 then $4 else cambio_estado end where id = $6`,
    [estado, resultado.valor, pendientes, ahora, resultado.tipo === 'error' ? resultado.mensaje : '', id]);
    if (evento) await anotar(id, evento.tipo, resultado.valor, evento.mensaje, aviso);
    return sinSecretos(await fila(id));
  } finally {
    enCurso.delete(id);
  }
}

export async function eventos(id, limite = 100) {
  await fila(id);
  return db.todas('select id, ts, tipo, valor, mensaje, aviso from alerta_eventos where alerta_id = $1 order by id desc limit $2',
    [id, Math.min(Math.max(Number(limite) || 100, 1), GUARDAR_EVENTOS)]);
}

// Para la campana de la barra superior: lo que está pasando ahora, sin consultas ni direcciones.
export async function resumen() {
  const activas = (await db.una('select count(*) as n from alertas where activa = 1')).n;
  const disparadas = await db.todas(`select id, nombre, severidad, valor, cambio_estado as desde from alertas where activa = 1 and estado = 'disparada'
    order by case severidad when 'critica' then 0 when 'aviso' then 1 else 2 end, lower(nombre), id`);
  const con_error = (await db.una("select count(*) as n from alertas where activa = 1 and estado = 'error'")).n;
  return { activas, disparadas, con_error };
}

// ---------- Programación ----------
let reloj = null;
let ocupado = false;

async function pasada() {
  if (ocupado) return;
  ocupado = true;
  try {
    const ahora = Date.now();
    const vencidas = await db.todas(`select id from alertas where activa = 1 and (ultima_eval is null or ultima_eval + intervalo_min * 60000 <= $1)
      order by (ultima_eval is not null), ultima_eval`, [ahora]);
    for (const { id } of vencidas) {
      try { await evaluar(id); } catch (err) { if (err?.status !== 404 && err?.status !== 409) console.error('alerta', id, err?.message); }
    }
  } catch (err) {
    console.error('alertas:', err?.message);
  } finally {
    ocupado = false;
  }
}

export function iniciarAlertas() {
  if (reloj) return;
  reloj = setInterval(pasada, ALERTAS_TICK_MS);
  reloj.unref();
  setTimeout(pasada, 2000).unref();
}
