// Rango de tiempo y variables que elige quien mira un tablero. Viajan en la dirección (?f=…) para poder compartirlos.
export const RANGOS = [
  { clave: '15m', etiqueta: 'Últimos 15 minutos' },
  { clave: '1h', etiqueta: 'Última hora' },
  { clave: '6h', etiqueta: 'Últimas 6 horas' },
  { clave: '24h', etiqueta: 'Últimas 24 horas' },
  { clave: '3d', etiqueta: 'Últimos 3 días' },
  { clave: '7d', etiqueta: 'Últimos 7 días' },
  { clave: '30d', etiqueta: 'Últimos 30 días' },
  { clave: '90d', etiqueta: 'Últimos 90 días' },
  { clave: '1a', etiqueta: 'Último año' },
  { clave: 'todo', etiqueta: 'Todo el historial' },
];

const fechaCorta = (ms) => new Date(ms).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function etiquetaRango(filtros, porDefecto) {
  if (filtros.desde !== undefined) return `${fechaCorta(filtros.desde)} → ${fechaCorta(filtros.hasta)}`;
  return RANGOS.find((r) => r.clave === (filtros.rango || porDefecto))?.etiqueta || 'Todo el historial';
}

// Lee ?f=<JSON>; cualquier cosa rara se ignora.
export function leerFiltros(texto) {
  if (!texto) return {};
  try {
    const f = JSON.parse(texto);
    if (!f || typeof f !== 'object') return {};
    const salida = {};
    if (typeof f.rango === 'string') salida.rango = f.rango;
    if (Number.isFinite(f.desde) && Number.isFinite(f.hasta)) { salida.desde = f.desde; salida.hasta = f.hasta; }
    if (f.vars && typeof f.vars === 'object') {
      salida.vars = Object.fromEntries(Object.entries(f.vars).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.map(String)]));
    }
    return salida;
  } catch { return {}; }
}

export const textoFiltros = (f) => (f.rango || f.desde !== undefined || (f.vars && Object.keys(f.vars).length) ? JSON.stringify(f) : null);

// Valores que se están viendo de una variable: lo elegido o, si no se tocó, su valor por defecto (todas las opciones si no hay).
export function elegidos(variable, filtros) {
  const pedido = filtros.vars?.[variable.nombre];
  if (pedido?.length) return pedido;
  const todas = variable.opciones.map(String);
  if (Array.isArray(variable.defecto)) {
    const d = variable.defecto.filter((x) => todas.includes(x));
    if (d.length) return d;
  }
  return todas;
}

export const sonTodas = (variable, valores) => variable.opciones.length > 0 && valores.length === variable.opciones.length;
