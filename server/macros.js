// Rango de tiempo y variables dentro de las consultas.
//
//   $__desde  $__hasta        inicio y fin del rango elegido (como fecha y hora del motor)
//   ${nombre}  o  $nombre     valor(es) de una variable del tablero, listos para «IN (...)»
//
// Los valores no se pegan tal cual: los de variables solo pueden ser opciones que la propia fuente de datos
// o el administrador del tablero declararon, y aun así se escapan según el motor. Un nombre desconocido
// (por ejemplo $1 o $$ de PostgreSQL) se deja intacto.
import { falla } from './errores.js';

const MIN = 60000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

// Rangos rápidos: duración hacia atrás desde el último minuto cerrado. «todo» no limita.
export const RANGOS = {
  '15m': { ms: 15 * MIN, etiqueta: 'Últimos 15 minutos' },
  '1h': { ms: HORA, etiqueta: 'Última hora' },
  '6h': { ms: 6 * HORA, etiqueta: 'Últimas 6 horas' },
  '24h': { ms: 24 * HORA, etiqueta: 'Últimas 24 horas' },
  '3d': { ms: 3 * DIA, etiqueta: 'Últimos 3 días' },
  '7d': { ms: 7 * DIA, etiqueta: 'Últimos 7 días' },
  '30d': { ms: 30 * DIA, etiqueta: 'Últimos 30 días' },
  '90d': { ms: 90 * DIA, etiqueta: 'Últimos 90 días' },
  '1a': { ms: 365 * DIA, etiqueta: 'Último año' },
  todo: { ms: null, etiqueta: 'Todo el historial' },
};
export const RANGO_INICIAL = 'todo';
const MIN_FECHA = Date.UTC(1970, 0, 1);
const MAX_FECHA = Date.UTC(2999, 11, 31, 23, 59, 59);

const minutoCerrado = () => Math.floor(Date.now() / MIN) * MIN;

// Rango pedido ({rango} o {desde, hasta} en milisegundos) → { desde, hasta, clave, etiqueta }.
export function resolverRango(pedido, porDefecto = RANGO_INICIAL) {
  const p = pedido && typeof pedido === 'object' ? pedido : {};
  if (p.desde !== undefined || p.hasta !== undefined) {
    const desde = Number(p.desde);
    const hasta = Number(p.hasta);
    if (!Number.isFinite(desde) || !Number.isFinite(hasta) || desde < MIN_FECHA || hasta > MAX_FECHA) throw falla(400, 'El rango de fechas no es válido.');
    if (hasta <= desde) throw falla(400, 'La fecha final debe ser posterior a la inicial.');
    return { desde: Math.floor(desde / MIN) * MIN, hasta: Math.floor(hasta / MIN) * MIN, clave: 'personalizado', etiqueta: 'Rango personalizado' };
  }
  const clave = Object.hasOwn(RANGOS, p.rango) ? p.rango : porDefecto;
  const r = RANGOS[clave] || RANGOS[RANGO_INICIAL];
  if (r.ms === null) return { desde: MIN_FECHA, hasta: MAX_FECHA, clave: 'todo', etiqueta: r.etiqueta };
  const hasta = minutoCerrado();
  return { desde: hasta - r.ms, hasta, clave, etiqueta: r.etiqueta };
}

// ---------- Dialectos ----------
const DIALECTOS = { postgres: 'sql', mysql: 'sql', mariadb: 'sql', sqlserver: 'tsql', oracle: 'oracle', mongodb: 'mongo', http: 'http' };
export const dialectoDe = (tipo) => DIALECTOS[tipo] || 'sql';

const dos = (n) => String(n).padStart(2, '0');
// Hora local del servidor, que es la que suelen tener las columnas de fecha sin zona.
function fechaLocal(ms, separador) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}${separador}${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
}

// Un texto no puede llevar barra invertida (en MySQL escapa), NUL ni caracteres de control.
// eslint-disable-next-line no-control-regex
const PROHIBIDO = /[\\\u0000-\u001f\u007f]/;
export const valorSeguro = (v) => (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && v.length <= 200 && !PROHIBIDO.test(v));

function texto(v, dialecto) {
  if (!valorSeguro(v)) throw falla(400, 'Un valor de filtro contiene caracteres no permitidos.');
  const s = String(v);
  if (dialecto === 'mongo') return JSON.stringify(s).slice(1, -1);
  if (dialecto === 'http') return encodeURIComponent(s);
  const comillas = `'${s.replaceAll("'", "''")}'`;
  return dialecto === 'tsql' ? `N${comillas}` : comillas;
}

function literal(v, dialecto) {
  if (typeof v === 'number' && dialecto !== 'mongo' && dialecto !== 'http') {
    if (!Number.isFinite(v)) throw falla(400, 'Un valor de filtro no es válido.');
    return String(v);
  }
  return texto(v, dialecto);
}

function lista(valores, dialecto) {
  if (!valores.length) return dialecto === 'mongo' || dialecto === 'http' ? '' : 'NULL';
  const partes = valores.map((v) => literal(v, dialecto));
  if (dialecto === 'mongo') return partes.join('","'); // se usa dentro de comillas: ["${v}"] → ["a","b"]
  return partes.join(dialecto === 'http' ? ',' : ', ');
}

function fecha(ms, dialecto) {
  if (dialecto === 'oracle') return `TIMESTAMP '${fechaLocal(ms, ' ')}'`;
  if (dialecto === 'mongo') return fechaLocal(ms, 'T');
  if (dialecto === 'http') return encodeURIComponent(fechaLocal(ms, 'T'));
  return `'${fechaLocal(ms, ' ')}'`;
}

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Reemplaza las macros de «consulta». «vars»: { nombre: [valores] } solo con las variables declaradas.
export function resolver(consulta, tipo, { rango, vars = {} } = {}) {
  const d = dialectoDe(tipo);
  const nombres = Object.keys(vars);
  const todos = ['__desde', '__hasta', ...nombres].sort((a, b) => b.length - a.length).map(escapar).join('|');
  const re = new RegExp(`\\$\\{(${todos})\\}|\\$(${todos})(?![A-Za-z0-9_])`, 'g');
  return consulta.replace(re, (_, a, b) => {
    const n = a || b;
    if (n === '__desde') return fecha(rango.desde, d);
    if (n === '__hasta') return fecha(rango.hasta, d);
    return lista(vars[n], d);
  });
}

export const usaMacros = (consulta, nombres = []) => new RegExp(`\\$\\{?(__desde|__hasta${nombres.map((n) => `|${escapar(n)}`).join('')})(?![A-Za-z0-9_])`).test(consulta);
