// De los datos de un widget a lo que se dibuja: tipos, formatos, unidades, umbrales, colores y opciones de ECharts.
import { PALETAS } from './tema.js';

// Color de la tarjeta donde va el gráfico: los separadores de porciones lo usan para verse como un hueco limpio (no como un marco oscuro).
const marcoDe = () => (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue('--superficie').trim()) || '#ffffff';
import { PALETAS_GRAFICO, paletaGlobal, fuenteActual, fondoActual, FUENTES } from './apariencia.js';

// ---------------------------------------------------------------- Tipos de visualización
export const GRUPOS_TIPO = ['Series', 'Proporciones', 'Indicadores', 'Datos', 'Contenido'];
export const TIPOS = [
  { valor: 'tiempo', etiqueta: 'Serie de tiempo', grupo: 'Series', ayuda: 'Líneas sobre un eje de fechas' },
  { valor: 'lineas', etiqueta: 'Líneas', grupo: 'Series', ayuda: 'Evolución por categoría' },
  { valor: 'area', etiqueta: 'Área', grupo: 'Series', ayuda: 'Líneas con relleno' },
  { valor: 'barras', etiqueta: 'Barras', grupo: 'Series', ayuda: 'Comparar categorías' },
  { valor: 'barras_h', etiqueta: 'Barras horizontales', grupo: 'Series', ayuda: 'Ranking y nombres largos' },
  { valor: 'dispersion', etiqueta: 'Dispersión', grupo: 'Series', ayuda: 'Relación entre dos números' },
  { valor: 'histograma', etiqueta: 'Histograma', grupo: 'Series', ayuda: 'Cómo se reparten los valores' },
  { valor: 'apilado', etiqueta: 'Barras apiladas', grupo: 'Series', ayuda: 'Varias series sumadas en una sola barra' },
  { valor: 'combinado', etiqueta: 'Barras y línea', grupo: 'Series', ayuda: 'Barras con una línea sobre otro eje' },
  { valor: 'cascada', etiqueta: 'Cascada', grupo: 'Series', ayuda: 'Cómo suben y bajan los valores hasta un total' },
  { valor: 'burbujas', etiqueta: 'Burbujas', grupo: 'Series', ayuda: 'Dos números y el tamaño de cada burbuja' },
  { valor: 'velas', etiqueta: 'Velas', grupo: 'Series', ayuda: 'Apertura, cierre, mínimo y máximo' },
  { valor: 'torta', etiqueta: 'Torta', grupo: 'Proporciones', ayuda: 'Partes de un total' },
  { valor: 'anillo', etiqueta: 'Dona', grupo: 'Proporciones', ayuda: 'Partes de un total, con el total al centro' },
  { valor: 'embudo', etiqueta: 'Embudo', grupo: 'Proporciones', ayuda: 'Etapas que van perdiendo volumen' },
  { valor: 'arbol', etiqueta: 'Mapa de árbol', grupo: 'Proporciones', ayuda: 'Rectángulos según su peso, con niveles si eliges «Agrupar por»' },
  { valor: 'sankey', etiqueta: 'Flujo (Sankey)', grupo: 'Proporciones', ayuda: 'Cuánto pasa de un origen a un destino' },
  { valor: 'podio', etiqueta: 'Ranking / Podio', grupo: 'Proporciones', ayuda: '1.º, 2.º y 3.º lugar con color propio y el resto en lista' },
  { valor: 'kpi', etiqueta: 'Estadística (KPI)', grupo: 'Indicadores', ayuda: 'Un número grande, con tendencia' },
  { valor: 'indicador', etiqueta: 'Indicador con meta', grupo: 'Indicadores', ayuda: 'Valor, meta y avance' },
  { valor: 'kpis', etiqueta: 'Panel de indicadores', grupo: 'Indicadores', ayuda: 'Varios números a la vez' },
  { valor: 'medidor', etiqueta: 'Medidor', grupo: 'Indicadores', ayuda: 'Aguja con zonas de color' },
  { valor: 'velocimetro', etiqueta: 'Velocímetro', grupo: 'Indicadores', ayuda: 'Dial completo con escala y aguja' },
  { valor: 'sparkline', etiqueta: 'Tarjeta con tendencia', grupo: 'Indicadores', ayuda: 'Un número grande con su mini gráfico de fondo' },
  { valor: 'barra_medidor', etiqueta: 'Medidor de barras', grupo: 'Indicadores', ayuda: 'Una barra de avance por fila' },
  { valor: 'estado', etiqueta: 'Estado', grupo: 'Indicadores', ayuda: 'Una celda de color por fila' },
  { valor: 'tabla', etiqueta: 'Tabla', grupo: 'Datos', ayuda: 'Filas y columnas' },
  { valor: 'mapa_calor', etiqueta: 'Mapa de calor', grupo: 'Datos', ayuda: 'Intensidad en una cuadrícula' },
  { valor: 'radar', etiqueta: 'Radar', grupo: 'Datos', ayuda: 'Comparar perfiles' },
  { valor: 'texto', etiqueta: 'Texto', grupo: 'Contenido', ayuda: 'Títulos, notas y explicaciones' },
  { valor: 'imagen', etiqueta: 'Imagen', grupo: 'Contenido', ayuda: 'Un logo, un plano o una foto de la biblioteca' },
  { valor: 'reloj', etiqueta: 'Reloj', grupo: 'Contenido', ayuda: 'Hora y fecha, con la zona horaria que elijas' },
];
export const etiquetaTipo = (t) => TIPOS.find((x) => x.valor === t)?.etiqueta || t;
export const ZONAS_RELOJ = [
  ['', 'La del equipo que mira el panel'], ['America/Santiago', 'Chile (Santiago)'], ['America/Argentina/Buenos_Aires', 'Argentina (Buenos Aires)'], ['America/Lima', 'Perú (Lima)'], ['America/Bogota', 'Colombia (Bogotá)'],
  ['America/Mexico_City', 'México (Ciudad de México)'], ['America/Sao_Paulo', 'Brasil (São Paulo)'], ['America/New_York', 'Nueva York'], ['America/Los_Angeles', 'Los Ángeles'], ['Europe/London', 'Londres'], ['Europe/Madrid', 'Madrid'],
  ['Europe/Rome', 'Roma'], ['Asia/Dubai', 'Dubái'], ['Asia/Shanghai', 'Shanghái'], ['Asia/Tokyo', 'Tokio'], ['UTC', 'UTC'],
];
export const SIN_CONSULTA = ['texto', 'imagen', 'reloj']; // no leen datos: su contenido es el propio texto o la imagen

// Tamaño inicial (en celdas) de cada tipo cuando se agrega a la rejilla.
export const TAMANO_INICIAL = {
  barras: { w: 24, h: 35 }, barras_h: { w: 24, h: 35 }, lineas: { w: 24, h: 35 }, area: { w: 24, h: 35 }, tiempo: { w: 32, h: 35 }, dispersion: { w: 24, h: 35 }, histograma: { w: 24, h: 35 },
  torta: { w: 16, h: 35 }, anillo: { w: 16, h: 35 }, embudo: { w: 20, h: 35 }, arbol: { w: 24, h: 35 },
  kpi: { w: 12, h: 20 }, indicador: { w: 16, h: 25 }, kpis: { w: 24, h: 20 }, medidor: { w: 12, h: 30 }, barra_medidor: { w: 20, h: 30 }, estado: { w: 24, h: 25 },
  apilado: { w: 24, h: 35 }, combinado: { w: 24, h: 35 }, cascada: { w: 24, h: 35 }, burbujas: { w: 24, h: 35 }, velas: { w: 24, h: 35 }, sankey: { w: 32, h: 40 }, podio: { w: 20, h: 40 }, velocimetro: { w: 16, h: 30 }, sparkline: { w: 16, h: 20 },
  tabla: { w: 48, h: 40 }, mapa_calor: { w: 32, h: 35 }, radar: { w: 20, h: 35 }, texto: { w: 16, h: 15 }, imagen: { w: 16, h: 25 }, reloj: { w: 12, h: 20 },
};

// ---------------------------------------------------------------- Unidades y formatos
export const FORMATOS = [
  { valor: 'numero', etiqueta: 'Número' }, { valor: 'entero', etiqueta: 'Entero' }, { valor: 'moneda', etiqueta: 'Moneda ($)' }, { valor: 'porcentaje', etiqueta: 'Porcentaje (%)' },
];
export const UNIDADES = [
  { grupo: 'General', items: [['', 'Ninguna (usar el formato)'], ['numero', 'Número'], ['porcentaje', 'Porcentaje (0–100)'], ['porcentaje_unidad', 'Porcentaje (0,0–1,0)'], ['unidades', 'Unidades (u)'], ['personalizada', 'Personalizada…']] },
  { grupo: 'Dinero', items: [['moneda_clp', 'Pesos chilenos ($)'], ['moneda_usd', 'Dólares (US$)'], ['moneda_eur', 'Euros (€)']] },
  { grupo: 'Peso y volumen', items: [['kg', 'Kilos (kg)'], ['ton', 'Toneladas (t)'], ['litros', 'Litros (L)']] },
  { grupo: 'Tiempo', items: [['milisegundos', 'Milisegundos'], ['segundos', 'Segundos'], ['minutos', 'Minutos'], ['horas', 'Horas']] },
  { grupo: 'Otras', items: [['bytes', 'Bytes (KB, MB, GB)'], ['grados', 'Grados (°C)']] },
];
export const AGREGACIONES = [
  { valor: 'primera', etiqueta: 'Primera fila' }, { valor: 'ultima', etiqueta: 'Última fila' }, { valor: 'suma', etiqueta: 'Suma' }, { valor: 'promedio', etiqueta: 'Promedio' },
  { valor: 'minimo', etiqueta: 'Mínimo' }, { valor: 'maximo', etiqueta: 'Máximo' }, { valor: 'cuenta', etiqueta: 'Cantidad de filas' },
];

const miles = (n, dec, max) => n.toLocaleString('es-CL', dec === null || dec === undefined ? { maximumFractionDigits: max } : { minimumFractionDigits: dec, maximumFractionDigits: dec });
const antiguas = { numero: 'numero', entero: 'numero', moneda: 'moneda_clp', porcentaje: 'porcentaje' };
export const unidadDe = (cfg) => cfg?.unidad || antiguas[cfg?.formato || 'numero'] || 'numero';

function duracion(seg, dec) {
  const a = Math.abs(seg);
  if (a < 1) return `${miles(seg * 1000, dec ?? 0, 0)} ms`;
  if (a < 60) return `${miles(seg, dec, 1)} s`;
  if (a < 3600) return `${miles(seg / 60, dec, 1)} min`;
  if (a < 86400) return `${miles(seg / 3600, dec, 1)} h`;
  return `${miles(seg / 86400, dec, 1)} d`;
}

// Formatea un número según la unidad y los decimales del widget. «cfg» también puede ser el nombre de un formato antiguo.
export function formatear(valor, cfg) {
  const c = typeof cfg === 'string' ? { formato: cfg } : cfg || {};
  if (valor === null || valor === undefined || valor === '') return c.sin_valor || '';
  const n = Number(valor);
  if (!Number.isFinite(n)) return String(valor);
  const dec = c.decimales ?? (c.formato === 'entero' && !c.unidad ? 0 : null);
  switch (unidadDe(c)) {
    case 'porcentaje': return `${miles(n, dec, 2)}%`;
    case 'porcentaje_unidad': return `${miles(n * 100, dec, 1)}%`;
    case 'moneda_clp': return `$${miles(n, dec ?? 0, 0)}`;
    case 'moneda_usd': return `US$${miles(n, dec ?? 2, 2)}`;
    case 'moneda_eur': return `€${miles(n, dec ?? 2, 2)}`;
    case 'kg': return `${miles(n, dec, 2)} kg`;
    case 'ton': return `${miles(n, dec, 2)} t`;
    case 'litros': return `${miles(n, dec, 2)} L`;
    case 'unidades': return `${miles(n, dec, 2)} u`;
    case 'grados': return `${miles(n, dec, 1)} °C`;
    case 'segundos': return duracion(n, dec);
    case 'milisegundos': return duracion(n / 1000, dec);
    case 'minutos': return duracion(n * 60, dec);
    case 'horas': return duracion(n * 3600, dec);
    case 'bytes': {
      const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
      let i = 0; let x = Math.abs(n);
      while (x >= 1024 && i < u.length - 1) { x /= 1024; i += 1; }
      return `${miles(n < 0 ? -x : x, dec, 1)} ${u[i]}`;
    }
    case 'personalizada': return `${miles(n, dec, 2)}${c.unidad_texto ? ` ${c.unidad_texto}` : ''}`;
    default: return miles(n, dec, 2);
  }
}

// Números grandes en los ejes: 12.500 → 12,5 mil.
const compacto = (v) => Intl.NumberFormat('es-CL', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
function formatearEje(v, cfg) {
  const u = unidadDe(cfg);
  if (u === 'numero') return cfg?.eje_abreviado ? compacto(v) : formatear(v, { ...cfg, decimales: cfg?.decimales ?? (Number.isInteger(v) ? 0 : 1) }); // 70.000 (o 70 mil si se pide abreviado)
  return formatear(v, { ...cfg, decimales: cfg.decimales ?? (Math.abs(v) >= 100 ? 0 : 1) });
}

// Fechas y horas que llegan como texto ISO se muestran en formato local; el resto, tal cual.
export function etiqueta(valor, columna) {
  if (valor === null || valor === undefined) return '';
  if (columna?.tipo === 'tiempo' && typeof valor === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return `${valor.slice(8)}-${valor.slice(5, 7)}-${valor.slice(0, 4)}`;
    const d = new Date(valor);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
  }
  return String(valor);
}

const num = (x) => (x === null || x === undefined || x === '' ? null : Number.isFinite(Number(x)) ? Number(x) : null);
const numeros = (filas, columna) => filas.map((f) => num(f[columna])).filter((v) => v !== null);

// Instante (ms) de un valor de fecha; null si no se entiende.
function instante(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v > 1e11 ? v : v * 1000;
  if (typeof v === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    const t = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : Date.parse(v);
    return Number.isNaN(t) ? null : t;
  }
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
}

// ---------------------------------------------------------------- Columnas, cálculos y agregaciones
export function columnasDe(widget, columnas) {
  const nombres = columnas.map((c) => c.nombre);
  const numericas = columnas.filter((c) => c.tipo === 'numero').map((c) => c.nombre);
  const cfg = widget.config || {};
  const categoria = nombres.includes(cfg.categoria) ? cfg.categoria : (columnas.find((c) => c.tipo !== 'numero') || columnas[0])?.nombre;
  let valores = (cfg.valores || []).filter((v) => nombres.includes(v));
  if (!valores.length) valores = numericas.filter((n) => n !== categoria);
  const valor = nombres.includes(cfg.valor) ? cfg.valor : numericas[0] || nombres[0];
  return { categoria, valores, valor };
}

export function agregar(filas, columna, agregacion = 'primera') {
  if (agregacion === 'cuenta') return filas.length;
  if (agregacion === 'primera') return num(filas[0]?.[columna]);
  if (agregacion === 'ultima') return num(filas[filas.length - 1]?.[columna]);
  const n = numeros(filas, columna);
  if (!n.length) return null;
  if (agregacion === 'suma') return n.reduce((a, b) => a + b, 0);
  if (agregacion === 'promedio') return n.reduce((a, b) => a + b, 0) / n.length;
  if (agregacion === 'minimo') return Math.min(...n);
  return Math.max(...n);
}
export const totalAnillo = (partes) => partes.reduce((a, d) => a + d.value, 0);

const CALCULOS = {
  ultimo: ['últ.', (n) => n[n.length - 1]], promedio: ['prom.', (n) => n.reduce((a, b) => a + b, 0) / n.length],
  minimo: ['mín.', (n) => Math.min(...n)], maximo: ['máx.', (n) => Math.max(...n)], suma: ['suma', (n) => n.reduce((a, b) => a + b, 0)],
};
export const OPCIONES_LEYENDA = [['ultimo', 'Último'], ['promedio', 'Promedio'], ['minimo', 'Mínimo'], ['maximo', 'Máximo'], ['suma', 'Suma']];

// ---------------------------------------------------------------- Colores y umbrales
export const UMBRALES_INICIALES = [{ valor: null, color: '#34d399' }, { valor: 80, color: '#ef4444' }];
export const UMBRALES_SEMAFORO = [{ valor: null, color: '#ef4444' }, { valor: 50, color: '#f5a524' }, { valor: 80, color: '#34d399' }];

export function umbralesDe(cfg) {
  const u = (cfg?.umbrales || []).filter((x) => x && typeof x.color === 'string');
  if (!u.length) return [];
  const [base, ...resto] = u;
  return [{ valor: -Infinity, color: base.color }, ...resto.filter((x) => Number.isFinite(x.valor)).sort((a, b) => a.valor - b.valor)];
}
export function colorUmbral(v, cfg, defecto = null) {
  const u = umbralesDe(cfg);
  if (!u.length || v === null || v === undefined || !Number.isFinite(Number(v))) return defecto;
  let c = u[0].color;
  for (const t of u) if (Number(v) >= t.valor) c = t.color;
  return c;
}

const aRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const luz = (h) => { const [r, g, b] = aRgb(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Aclara un color hacia el blanco, solo lo justo, hasta que se distinga del fondo (contraste mínimo 3:1).
export function legibleSobre(color, fondo, minimo = 3) {
  if (!/^#[0-9a-f]{6}$/i.test(color) || !/^#[0-9a-f]{6}$/i.test(fondo)) return color;
  let c = color;
  for (let k = 0.06; contraste(c, fondo) < minimo && k <= 0.8; k += 0.06) c = '#' + aRgb(color).map((v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join('');
  return c;
}

export function paletaDe(cfg, tema = 'oscuro') {
  const clave = cfg?.paleta || paletaGlobal();
  const p = PALETAS_GRAFICO.find((x) => x.valor === clave) || PALETAS_GRAFICO[0];
  const colores = p[tema] || p.oscuro;
  // En los fondos azules los tonos azul oscuro de algunas paletas se perderían: se aclaran lo justo.
  return tema === 'claro' ? colores : colores.map((c) => legibleSobre(c, fondoActual().tarjeta));
}
export function colorDe(cfg, nombre, i, paleta) {
  if (cfg?.colores_serie?.[nombre]) return cfg.colores_serie[nombre];
  if (cfg?.modo_color === 'fijo' && cfg.color_fijo) return cfg.color_fijo;
  return paleta[i % paleta.length];
}
// Color de un valor: según umbrales si el widget lo pide (si no, null).
export const colorPorValor = (v, cfg) => (cfg?.modo_color === 'umbrales' ? colorUmbral(v, cfg) : cfg?.modo_color === 'fijo' ? cfg.color_fijo || null : null);

const ESCALA_LETRA = { minima: 0.68, chica: 0.82, normal: 1, grande: 1.25, enorme: 1.6, gigante: 2.1 };
// Fuente propia del widget (si no tiene, la de la apariencia general).
export const fuenteDe = (cfg) => FUENTES.find((f) => f.valor === cfg?.fuente)?.pila || null;
export const escalaLetra = (cfg) => ESCALA_LETRA[cfg?.tam_letra] ?? 1;

// ---------------------------------------------------------------- Opciones de ECharts
const POS_LEYENDA = {
  abajo: { bottom: 0, left: 'center', orient: 'horizontal' }, arriba: { top: 0, left: 'center', orient: 'horizontal' },
  derecha: { right: 0, top: 'middle', orient: 'vertical' }, izquierda: { left: 0, top: 'middle', orient: 'vertical' },
};

function ctxDe(widget, tema) {
  const cfg = widget.config || {};
  const base = PALETAS[tema] || PALETAS.oscuro;
  const c = cfg.color_texto ? { ...base, texto: cfg.color_texto, textoTip: cfg.color_texto } : base;
  const esc = escalaLetra(cfg);
  const paleta = paletaDe(cfg, tema);
  return {
    c, cfg, esc, paleta, f: (v) => formatear(v, cfg), tema,
    letra: Math.round(12 * esc),
    base: { color: paleta, textStyle: { color: c.texto, fontFamily: fuenteDe(cfg) || fuenteActual(), fontSize: Math.round(12 * esc) }, animationDuration: 300 },
  };
}
const tooltipDe = (x, extra) => (x.cfg.tooltip === 'oculto'
  ? { show: false }
  : { backgroundColor: x.c.fondoTip, borderColor: x.c.bordeTip, textStyle: { color: x.c.textoTip, fontSize: x.letra }, ...extra });

function leyendaDe(x, nombres, extra = {}) {
  const l = x.cfg.leyenda || {};
  if (l.mostrar === false) return { show: false };
  const pos = POS_LEYENDA[l.posicion] || POS_LEYENDA.abajo;
  return {
    type: 'scroll', ...pos, itemWidth: 10, itemHeight: 10, textStyle: { color: x.c.texto, fontSize: x.letra }, pageTextStyle: { color: x.c.texto }, pageIconColor: x.c.texto,
    ...(nombres ? { data: nombres } : {}), ...extra,
  };
}
// Margen del dibujo para que la leyenda no se encime.
function margen(x, hayLeyenda) {
  const g = { left: 8, right: 18, top: 16, bottom: 8 };
  if (!hayLeyenda || x.cfg.leyenda?.mostrar === false) return g;
  const v = (x.cfg.leyenda?.valores || []).length;
  const ancho = 120 + v * 62;
  switch (x.cfg.leyenda?.posicion) {
    case 'arriba': g.top = 40; break;
    case 'derecha': g.right = ancho; break;
    case 'izquierda': g.left = ancho; break;
    default: g.bottom = 36;
  }
  return g;
}

function ejeCategoria(x, datosEje, esLinea) {
  return { type: 'category', data: datosEje, boundaryGap: !esLinea, axisLabel: { hideOverlap: true, color: x.c.texto, fontSize: x.letra, rotate: x.cfg.categoria_inclinacion || 0 }, axisLine: { lineStyle: { color: x.c.eje } }, axisTick: { lineStyle: { color: x.c.eje } } };
}
function ejeNumero(x, extra = {}) {
  return {
    type: x.cfg.escala === 'log' ? 'log' : 'value', min: x.cfg.min ?? undefined, max: x.cfg.max ?? undefined,
    axisLabel: { formatter: (v) => formatearEje(v, x.cfg), color: x.c.texto, fontSize: x.letra, hideOverlap: true, rotate: x.cfg.eje_inclinacion || 0 }, splitLine: { lineStyle: { color: x.c.linea } }, ...extra,
  };
}

// visualMap sin dibujo que pinta cada punto o barra según los umbrales.
function mapaUmbrales(cfg) {
  const u = umbralesDe(cfg);
  if (u.length < 1) return undefined;
  const pieces = u.map((t, i) => ({ ...(Number.isFinite(t.valor) ? { gte: t.valor } : {}), ...(u[i + 1] ? { lt: u[i + 1].valor } : {}), color: t.color }));
  return { type: 'piecewise', show: false, dimension: 1, pieces, seriesIndex: undefined };
}
function lineasUmbral(x) {
  if (x.cfg.mostrar_umbrales !== 'lineas') return undefined;
  const u = umbralesDe(x.cfg).filter((t) => Number.isFinite(t.valor));
  if (!u.length) return undefined;
  return { silent: true, symbol: 'none', label: { show: false }, data: u.map((t) => ({ yAxis: t.valor, lineStyle: { color: t.color, type: 'dashed', width: 1.5 } })) };
}

function cartesiano(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const { categoria, valores } = columnasDe(widget, columnas);
  if (!categoria || !valores.length) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const tipo = widget.tipo;
  const esLinea = tipo === 'lineas' || tipo === 'area' || tipo === 'tiempo';
  const horizontal = tipo === 'barras_h' || (tipo === 'barras' && cfg.horizontal === true);
  const marcas = filas.map((fila) => instante(fila[categoria]));
  const usaTiempo = tipo === 'tiempo' && marcas.filter((t) => t !== null).length >= filas.length * 0.7;
  const categorias = filas.map((fila) => etiqueta(fila[categoria], colCat));
  const umbrales = cfg.modo_color === 'umbrales' ? mapaUmbrales(cfg) : undefined;
  const nombres = valores;
  const ley = leyendaDe(x, nombres, {
    formatter: (n) => {
      const calcs = cfg.leyenda?.valores || [];
      if (!calcs.length) return n;
      const nums = numeros(filas, n);
      if (!nums.length) return n;
      return `${n}   ${calcs.map((k) => `${CALCULOS[k][0]} ${x.f(CALCULOS[k][1](nums))}`).join(' · ')}`;
    },
  });
  const hayLeyenda = valores.length > 1 || (cfg.leyenda?.valores || []).length > 0;
  const ejeC = usaTiempo
    ? { type: 'time', axisLabel: { color: x.c.texto, fontSize: x.letra, hideOverlap: true }, axisLine: { lineStyle: { color: x.c.eje } }, splitLine: { show: false } }
    : ejeCategoria(x, categorias, esLinea);
  const ejeV = ejeNumero(x);
  const relleno = cfg.relleno ?? (tipo === 'area' ? 22 : 0);
  // Tope del eje (la barra más alta, o la pila más alta): sirve para no escribir números en segmentos demasiado chicos.
  const tope = Math.max(0, ...(usaTiempo ? [0] : filas.map((fila) => (cfg.apilado ? valores.reduce((s, k) => s + Math.max(0, num(fila[k]) || 0), 0) : Math.max(0, ...valores.map((k) => num(fila[k]) || 0))))));
  const minimoEt = (cfg.etiquetas_minimo ?? 6) / 100;
  const series = valores.map((v, i) => {
    const col = colorDe(cfg, v, i, x.paleta);
    const datosS = usaTiempo
      ? filas.map((fila, k) => [marcas[k], num(fila[v])]).filter((p) => p[0] !== null).sort((a, b) => a[0] - b[0])
      : filas.map((fila) => num(fila[v]));
    // Los números pueden ir fuera de la barra, dentro de ella o aparecer solo al pasar el mouse. Los ceros no se escriben.
    const modoEt = cfg.etiquetas_modo || 'fuera';
    const fmtEt = (p) => {
      const v = Array.isArray(p.value) ? p.value[1] : p.value;
      if (v === 0 || v === null || v === undefined) return '';
      if (dentro && tope > 0 && Math.abs(v) / tope < minimoEt) return ''; // el segmento es muy chico: el número no cabe
      return x.f(v);
    };
    const tamEt = Math.max(9, x.letra - 2);
    const dentro = !esLinea && (modoEt === 'dentro' || (cfg.apilado && modoEt === 'fuera'));
    const etiquetas = cfg.etiquetas
      ? (modoEt === 'hover' ? { show: false }
        : { show: true, position: esLinea ? 'top' : dentro ? (horizontal ? 'insideRight' : 'inside') : horizontal ? 'right' : 'top', color: dentro ? '#fff' : x.c.texto, fontSize: tamEt, formatter: fmtEt })
      : undefined;
    const alPasar = cfg.etiquetas && modoEt === 'hover'
      ? { label: { show: true, position: esLinea ? 'top' : horizontal ? 'right' : 'top', color: x.c.textoTip, fontSize: tamEt, formatter: fmtEt } } : undefined;
    const marca = i === 0 ? lineasUmbral(x) : undefined;
    const comun = { name: v, data: datosS, ...(cfg.apilado ? { stack: 'total' } : {}), ...(etiquetas ? { label: etiquetas } : {}), ...(alPasar ? { emphasis: alPasar } : {}), ...(marca ? { markLine: marca } : {}) };
    if (esLinea) {
      return {
        ...comun, type: 'line', smooth: cfg.interpolacion === 'suave', step: cfg.interpolacion === 'escalon' ? 'middle' : false,
        showSymbol: cfg.puntos === 'siempre' || (cfg.puntos !== 'nunca' && filas.length <= 40), symbolSize: 6,
        lineStyle: { width: cfg.ancho_linea ?? 2, ...(umbrales ? {} : { color: col }) }, ...(umbrales ? {} : { itemStyle: { color: col } }),
        ...(relleno > 0 ? { areaStyle: { opacity: relleno / 100, ...(umbrales ? {} : { color: col }) } } : {}),
      };
    }
    // Un número dentro de la barra solo se escribe si cabe: si el texto es más ancho (o más alto) que la barra, se oculta
    // y aparece cuando la barra crece lo bastante (por ejemplo al agrandar el widget).
    const cabe = dentro && cfg.etiquetas && modoEt !== 'hover'
      ? { label: { ...etiquetas, overflow: 'truncate', ellipsis: '' }, labelLayout: (p) => ((horizontal ? p.labelRect.width + 8 > p.rect.width : p.labelRect.width + 4 > p.rect.width || p.labelRect.height + 4 > p.rect.height) ? { width: 1 } : {}) }
      : undefined;
    return { ...comun, ...(cabe || {}), type: 'bar', barMaxWidth: horizontal ? 30 : 48, itemStyle: { borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0], ...(umbrales ? {} : { color: col }) } };
  });
  const g = margen(x, hayLeyenda);
  return {
    ...x.base,
    grid: { ...g, containLabel: true },
    legend: hayLeyenda ? ley : { show: false },
    tooltip: tooltipDe(x, { trigger: cfg.tooltip === 'una' ? 'item' : 'axis', axisPointer: { type: esLinea ? 'line' : 'shadow' }, valueFormatter: (v) => x.f(v) }),
    ...(umbrales ? { visualMap: umbrales } : {}),
    xAxis: horizontal ? ejeV : ejeC,
    yAxis: horizontal ? { ...ejeC, inverse: true } : ejeV,
    series,
  };
}

function histograma(widget, datos, x) {
  const { cfg } = x;
  const { valor } = columnasDe(widget, datos.columnas);
  const n = numeros(datos.filas, valor);
  if (n.length < 2) return null;
  const min = Math.min(...n); const max = Math.max(...n);
  const k = cfg.cubos || 12;
  const ancho = (max - min) / k || 1;
  const cuenta = new Array(k).fill(0);
  for (const v of n) cuenta[Math.min(k - 1, Math.floor((v - min) / ancho))] += 1;
  const rotulos = cuenta.map((_, i) => `${formatear(min + i * ancho, { ...cfg, decimales: cfg.decimales ?? (ancho < 1 ? 2 : 0) })}`);
  return {
    ...x.base,
    grid: { ...margen(x, false), bottom: 24, containLabel: true },
    tooltip: tooltipDe(x, { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (p) => { const i = p[0].dataIndex; return `${formatear(min + i * ancho, cfg)} – ${formatear(min + (i + 1) * ancho, cfg)}<br/>${p[0].marker} <b>${cuenta[i]}</b> filas`; } }),
    xAxis: ejeCategoria(x, rotulos, false),
    yAxis: { type: 'value', minInterval: 1, axisLabel: { color: x.c.texto, fontSize: x.letra }, splitLine: { lineStyle: { color: x.c.linea } } },
    series: [{ type: 'bar', data: cuenta, barCategoryGap: '8%', itemStyle: { color: colorDe(cfg, valor, 0, x.paleta), borderRadius: [4, 4, 0, 0] }, ...(cfg.etiquetas ? { label: { show: true, position: 'top', color: x.c.texto } } : {}) }],
  };
}

function dispersion(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const numericas = columnas.filter((k) => k.tipo === 'numero').map((k) => k.nombre);
  const nombres = columnas.map((k) => k.nombre);
  const cx = nombres.includes(cfg.x) ? cfg.x : numericas[0];
  const cy = nombres.includes(cfg.y) ? cfg.y : numericas[1] || numericas[0];
  if (!cx || !cy) return null;
  const ct = nombres.includes(cfg.tamano) ? cfg.tamano : null;
  const cg = nombres.includes(cfg.grupo) ? cfg.grupo : null;
  const tam = ct ? numeros(filas, ct) : [];
  const tmin = tam.length ? Math.min(...tam) : 0; const tmax = tam.length ? Math.max(...tam) : 1;
  const grupos = new Map();
  for (const fila of filas) {
    const px = num(fila[cx]); const py = num(fila[cy]);
    if (px === null || py === null) continue;
    const g = cg ? etiqueta(fila[cg]) || '—' : cy;
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push([px, py, ct ? num(fila[ct]) : null]);
  }
  const lista = [...grupos.keys()].slice(0, 24);
  return {
    ...x.base,
    grid: { ...margen(x, lista.length > 1), containLabel: true },
    legend: lista.length > 1 ? leyendaDe(x, lista) : { show: false },
    tooltip: tooltipDe(x, { trigger: 'item', formatter: (p) => `${p.marker} ${p.seriesName}<br/>${cx}: <b>${formatear(p.value[0], cfg)}</b><br/>${cy}: <b>${formatear(p.value[1], cfg)}</b>${ct ? `<br/>${ct}: <b>${formatear(p.value[2], cfg)}</b>` : ''}` }),
    xAxis: { type: 'value', scale: true, name: cx, nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: x.c.texto }, axisLabel: { color: x.c.texto, fontSize: x.letra, formatter: compacto }, splitLine: { lineStyle: { color: x.c.linea } } },
    yAxis: ejeNumero(x, { scale: true, min: undefined, max: undefined }),
    series: lista.map((g, i) => ({
      name: g, type: 'scatter', data: grupos.get(g),
      symbolSize: ct ? (d) => (tmax === tmin ? 14 : 7 + (28 * ((d[2] ?? tmin) - tmin)) / (tmax - tmin)) : 11,
      itemStyle: { color: colorDe(cfg, g, i, x.paleta), opacity: 0.8 },
    })),
  };
}

function circular(widget, datos, x, dona) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const { categoria, valor } = columnasDe(widget, columnas);
  if (!categoria || !valor) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const partes = filas.map((fila) => ({ name: etiqueta(fila[categoria], colCat), value: num(fila[valor]) })).filter((d) => d.value !== null && d.value > 0);
  if (!partes.length) return null;
  const total = totalAnillo(partes);
  const pct = new Map(partes.map((d) => [d.name, total ? (d.value / total) * 100 : 0]));
  const pos = cfg.leyenda?.posicion || 'derecha';
  const oculta = cfg.leyenda?.mostrar === false;
  const centro = oculta ? ['50%', '50%'] : { derecha: ['34%', '50%'], izquierda: ['66%', '50%'], abajo: ['50%', '43%'], arriba: ['50%', '57%'] }[pos] || ['34%', '50%'];
  const radio = dona ? ['58%', '78%'] : ['0%', '76%'];
  const lateral = pos === 'derecha' || pos === 'izquierda';
  const conTotal = dona && cfg.centro !== 'nada';
  return {
    ...x.base,
    tooltip: tooltipDe(x, { trigger: 'item', formatter: (p) => `${p.marker} ${p.name}<br/><b>${x.f(p.value)}</b> · ${p.percent.toFixed(1)}%` }),
    legend: leyendaDe(x, undefined, { ...(lateral ? { orient: 'vertical' } : {}), formatter: (n) => `${n}  ${(pct.get(n) ?? 0).toFixed(1)}%` }),
    ...(conTotal ? { title: { text: x.f(total), subtext: 'Total', left: centro[0], top: centro[1], textAlign: 'center', textVerticalAlign: 'middle', itemGap: 2, textStyle: { color: x.c.textoTip, fontSize: Math.round(20 * x.esc), fontWeight: 700, fontFamily: fuenteActual() }, subtextStyle: { color: x.c.texto, fontSize: Math.round(11 * x.esc) } } } : {}),
    series: [{
      type: 'pie', radius: radio, center: centro, avoidLabelOverlap: true, minAngle: 2,
      data: partes.map((d, i) => ({ ...d, itemStyle: { color: colorDe(cfg, d.name, i, x.paleta) } })),
      label: cfg.etiquetas ? { show: true, color: x.c.texto, fontSize: x.letra, formatter: (p) => `${p.name}  ${p.percent.toFixed(0)}%` } : { show: false },
      labelLine: { show: !!cfg.etiquetas },
      itemStyle: { borderColor: marcoDe(), borderWidth: 3, borderRadius: dona ? 4 : 3 },
      emphasis: { scaleSize: 5 },
    }],
  };
}

function embudo(widget, datos, x) {
  const { columnas, filas } = datos;
  const { categoria, valor } = columnasDe(widget, columnas);
  if (!categoria || !valor) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const partes = filas.map((fila) => ({ name: etiqueta(fila[categoria], colCat), value: num(fila[valor]) })).filter((d) => d.value !== null && d.value > 0).sort((a, b) => b.value - a.value);
  if (!partes.length) return null;
  return {
    ...x.base,
    tooltip: tooltipDe(x, { trigger: 'item', formatter: (p) => `${p.marker} ${p.name}<br/><b>${x.f(p.value)}</b>` }),
    series: [{
      type: 'funnel', left: '8%', width: '84%', top: 8, bottom: 8, minSize: '12%', gap: 3, sort: 'descending',
      data: partes.map((d, i) => ({ ...d, itemStyle: { color: colorDe(x.cfg, d.name, i, x.paleta) } })),
      label: { show: true, position: 'inside', color: '#fff', fontSize: x.letra, formatter: (p) => `${p.name}  ${x.f(p.value)}` },
      itemStyle: { borderColor: marcoDe(), borderWidth: 2 },
    }],
  };
}

function arbol(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const { categoria, valor } = columnasDe(widget, columnas);
  if (!categoria || !valor) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const hoja = (fila, i) => ({ name: etiqueta(fila[categoria], colCat), value: num(fila[valor]) ?? 0, itemStyle: { color: colorDe(cfg, etiqueta(fila[categoria], colCat), i, x.paleta) } });
  let data;
  if (cfg.grupo && columnas.some((k) => k.nombre === cfg.grupo)) {
    const g = new Map();
    filas.forEach((fila, i) => { const k = etiqueta(fila[cfg.grupo]) || '—'; if (!g.has(k)) g.set(k, []); g.get(k).push(hoja(fila, g.size - 1 + i * 0)); });
    data = [...g.entries()].map(([name, children], i) => ({ name, children: children.map((h) => ({ ...h, itemStyle: { color: x.paleta[i % x.paleta.length] } })) }));
  } else data = filas.map(hoja).filter((d) => d.value > 0);
  if (!data.length) return null;
  return {
    ...x.base,
    tooltip: tooltipDe(x, { trigger: 'item', formatter: (p) => `${p.marker} ${p.name}<br/><b>${x.f(p.value)}</b>` }),
    series: [{
      type: 'treemap', data, roam: false, nodeClick: false, breadcrumb: { show: false }, left: 4, right: 4, top: 4, bottom: 4,
      label: { show: true, color: '#fff', fontSize: x.letra, formatter: (p) => `${p.name}\n${x.f(p.value)}` },
      upperLabel: { show: !!cfg.grupo, color: '#fff', height: 22 },
      itemStyle: { borderColor: marcoDe(), borderWidth: 2, gapWidth: 2, borderRadius: 4 },
    }],
  };
}

function radar(widget, datos, x) {
  const { columnas, filas } = datos;
  const { categoria, valores } = columnasDe(widget, columnas);
  if (valores.length < 3) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const maxPor = valores.map((v) => Math.max(...numeros(filas, v), 0));
  const lineas = filas.slice(0, 8);
  const rotulos = lineas.map((fila, i) => (categoria && !valores.includes(categoria) ? etiqueta(fila[categoria], colCat) : `Serie ${i + 1}`) || `Serie ${i + 1}`);
  return {
    ...x.base,
    legend: lineas.length > 1 ? leyendaDe(x, rotulos) : { show: false },
    tooltip: tooltipDe(x, { trigger: 'item' }),
    radar: {
      indicator: valores.map((v, i) => ({ name: v, max: (maxPor[i] || 1) * 1.15 })), radius: lineas.length > 1 ? '60%' : '66%', center: ['50%', lineas.length > 1 ? '48%' : '52%'],
      axisName: { color: x.c.texto, fontSize: x.letra }, splitLine: { lineStyle: { color: x.c.linea } }, splitArea: { show: false }, axisLine: { lineStyle: { color: x.c.linea } },
    },
    series: [{
      type: 'radar',
      data: lineas.map((fila, i) => {
        const col = colorDe(x.cfg, rotulos[i], i, x.paleta);
        return { name: rotulos[i], value: valores.map((v) => num(fila[v]) ?? 0), lineStyle: { color: col, width: x.cfg.ancho_linea ?? 2 }, itemStyle: { color: col }, areaStyle: { color: col, opacity: (x.cfg.relleno ?? 18) / 100 } };
      }),
    }],
  };
}

function mapaCalor(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const noNum = columnas.filter((k) => k.tipo !== 'numero').map((k) => k.nombre);
  const nombres = columnas.map((k) => k.nombre);
  const cx = nombres.includes(cfg.categoria) ? cfg.categoria : noNum[0] || nombres[0];
  const cy = nombres.includes(cfg.categoria2) ? cfg.categoria2 : noNum.find((n) => n !== cx) || nombres.find((n) => n !== cx);
  const { valor } = columnasDe(widget, columnas);
  if (!cx || !cy || !valor) return null;
  const colX = columnas.find((k) => k.nombre === cx); const colY = columnas.find((k) => k.nombre === cy);
  const xs = [...new Set(filas.map((fila) => etiqueta(fila[cx], colX)))]; const ys = [...new Set(filas.map((fila) => etiqueta(fila[cy], colY)))];
  const data = filas.map((fila) => [xs.indexOf(etiqueta(fila[cx], colX)), ys.indexOf(etiqueta(fila[cy], colY)), num(fila[valor])]).filter((d) => d[2] !== null);
  if (!data.length) return null;
  const vals = data.map((d) => d[2]);
  const umbrales = cfg.modo_color === 'umbrales' ? mapaUmbrales(cfg) : null;
  return {
    ...x.base,
    grid: { left: 8, right: 16, top: 10, bottom: cfg.leyenda?.mostrar === false ? 8 : 56, containLabel: true },
    tooltip: tooltipDe(x, { trigger: 'item', formatter: (p) => `${xs[p.value[0]]} · ${ys[p.value[1]]}<br/><b>${x.f(p.value[2])}</b>` }),
    xAxis: { ...ejeCategoria(x, xs, false), splitArea: { show: false } },
    yAxis: { ...ejeCategoria(x, ys, false), inverse: true },
    visualMap: umbrales
      ? { ...umbrales, dimension: 2 }
      : { type: 'continuous', dimension: 2, min: Math.min(...vals), max: Math.max(...vals), calculable: true, orient: 'horizontal', left: 'center', bottom: 6, itemHeight: 140, textStyle: { color: x.c.texto }, show: cfg.leyenda?.mostrar !== false, inRange: { color: [x.c.linea, x.paleta[0]] } },
    series: [{ type: 'heatmap', data, itemStyle: { borderColor: marcoDe(), borderWidth: 2, borderRadius: 3 }, label: cfg.etiquetas ? { show: true, color: '#fff', fontSize: Math.max(9, x.letra - 2), formatter: (p) => x.f(p.value[2]) } : { show: false }, emphasis: { itemStyle: { borderColor: x.c.textoTip } } }],
  };
}

function medidor(widget, datos, x) {
  const { cfg } = x;
  const { valor } = columnasDe(widget, datos.columnas);
  const v = agregar(datos.filas, valor, cfg.agregacion);
  if (v === null) return null;
  const min = cfg.min ?? 0;
  const max = cfg.max ?? Math.max(100, 10 ** Math.ceil(Math.log10(Math.max(v, 1) * 1.01)));
  const u = umbralesDe(cfg);
  const zonas = cfg.modo_color === 'umbrales' && u.length;
  const bandas = zonas ? u.map((t, i) => [Math.min(1, Math.max(0, ((u[i + 1]?.valor ?? max) - min) / (max - min))), t.color]) : null;
  const acento = (zonas && colorUmbral(v, cfg)) || colorDe(cfg, valor, 0, x.paleta);
  // Estilo: «relleno» (el arco se pinta hasta el valor, sin números) o «aguja» (como un velocímetro, con zonas de color).
  const aguja = cfg.medidor_estilo === 'aguja';
  const escala = cfg.medidor_escala || 'ninguna'; // ninguna | extremos (solo mínimo y máximo) | completa
  const franjas = bandas || [[0.5, '#4fc9a2'], [0.8, '#f0b266'], [1, '#ee8294']];
  if (cfg.medidor_estilo === 'zonas') {
    // Arco fino por fuera con las zonas de color (umbrales) y por dentro el relleno hasta el valor, como en Grafana.
    const etiquetaEje = escala === 'ninguna' ? { show: false } : { show: true, color: x.c.texto, distance: -46, fontSize: Math.max(9, x.letra - 2), formatter: (n) => x.f(n) };
    return {
      ...x.base,
      series: [
        { type: 'gauge', min, max, startAngle: 210, endAngle: -30, radius: '94%', center: ['50%', '60%'], silent: true, pointer: { show: false }, progress: { show: false },
          axisLine: { roundCap: false, lineStyle: { width: 5, color: bandas || [[1, x.c.linea]] } }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, detail: { show: false }, data: [{ value: v }] },
        { type: 'gauge', min, max, startAngle: 210, endAngle: -30, radius: '80%', center: ['50%', '60%'], splitNumber: 1,
          progress: { show: true, width: 18, roundCap: true, itemStyle: { color: acento } },
          axisLine: { roundCap: true, lineStyle: { width: 18, color: [[1, x.c.linea]] } },
          axisTick: { show: false }, splitLine: { show: false }, axisLabel: etiquetaEje, pointer: { show: false }, anchor: { show: false },
          title: { show: true, offsetCenter: [0, '48%'], color: x.c.texto, fontSize: x.letra },
          detail: { valueAnimation: true, offsetCenter: [0, '8%'], fontSize: Math.round(30 * x.esc), fontWeight: 700, color: acento, formatter: (n) => x.f(n) },
          data: [{ value: v, name: valor }] },
      ],
    };
  }
  return {
    ...x.base,
    series: [{
      type: 'gauge', min, max, startAngle: 210, endAngle: -30, radius: '92%', center: ['50%', '58%'], splitNumber: escala === 'completa' ? 5 : 1,
      progress: { show: !aguja, width: 16, roundCap: true, itemStyle: { color: acento } },
      axisLine: { roundCap: !aguja, lineStyle: { width: aguja ? 12 : 16, color: aguja ? franjas : [[1, x.c.linea]] } },
      axisTick: { show: aguja && escala === 'completa', distance: -12, length: 4, lineStyle: { color: x.c.fondoTip, width: 1 } },
      splitLine: { show: aguja && escala !== 'ninguna', distance: -14, length: 12, lineStyle: { color: x.c.fondoTip, width: 2 } },
      axisLabel: { show: escala !== 'ninguna', color: x.c.texto, distance: aguja ? 18 : 20, fontSize: Math.max(9, x.letra - 2), formatter: (n) => compacto(n) },
      pointer: { show: aguja, length: '60%', width: 6, itemStyle: { color: x.c.textoTip } }, anchor: { show: aguja, size: 10, itemStyle: { color: x.c.textoTip } },
      title: { show: true, offsetCenter: [0, '66%'], color: x.c.texto, fontSize: x.letra },
      detail: { valueAnimation: true, offsetCenter: [0, aguja ? '38%' : '12%'], fontSize: Math.round(26 * x.esc), fontWeight: 700, color: acento === colorDe(cfg, valor, 0, x.paleta) ? x.c.textoTip : acento, formatter: (n) => x.f(n) },
      data: [{ value: v, name: valor }],
    }],
  };
}

function barraMedidor(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const { categoria, valor } = columnasDe(widget, columnas);
  if (!categoria || !valor) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const lista = filas.map((fila) => ({ n: etiqueta(fila[categoria], colCat), v: num(fila[valor]) })).filter((d) => d.v !== null).slice(0, 40);
  if (!lista.length) return null;
  const min = cfg.min ?? Math.min(0, ...lista.map((d) => d.v));
  const max = cfg.max ?? (Math.max(...lista.map((d) => d.v)) * 1.08 || 1);
  return {
    ...x.base,
    grid: { left: 8, right: 70, top: 6, bottom: 6, containLabel: true },
    tooltip: tooltipDe(x, { trigger: 'item', formatter: (p) => `${p.marker} ${p.name}<br/><b>${x.f(p.value)}</b>` }),
    xAxis: { type: 'value', min, max, show: false },
    yAxis: { type: 'category', inverse: true, data: lista.map((d) => d.n), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: x.c.texto, fontSize: x.letra } },
    series: [{
      type: 'bar', data: lista.map((d, i) => ({ value: d.v, name: d.n, itemStyle: { color: colorPorValor(d.v, cfg) || colorDe(cfg, d.n, cfg.modo_color === 'paleta' ? i : 0, x.paleta), borderRadius: 6 } })),
      showBackground: true, backgroundStyle: { color: x.c.linea, borderRadius: 6 }, barWidth: '55%',
      label: { show: true, position: 'right', color: x.c.textoTip, fontSize: x.letra, fontWeight: 600, formatter: (p) => x.f(p.value) },
    }],
  };
}

// ---------------------------------------------------------------- Tipos nuevos
const apilado = (widget, datos, x) => cartesiano({ ...widget, tipo: 'barras' }, datos, { ...x, cfg: { ...x.cfg, apilado: true, horizontal: false } });

function burbujas(widget, datos, x) {
  const numericas = datos.columnas.filter((k) => k.tipo === 'numero').map((k) => k.nombre);
  return dispersion(widget, datos, { ...x, cfg: { ...x.cfg, tamano: x.cfg.tamano || numericas[2] || '' } });
}

function combinado(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const { categoria, valores } = columnasDe(widget, columnas);
  if (!categoria || !valores.length) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const cats = filas.map((fila) => etiqueta(fila[categoria], colCat));
  let lineas = (cfg.linea_columnas || []).filter((v) => valores.includes(v));
  if (!lineas.length && valores.length > 1) lineas = [valores[valores.length - 1]];
  const barras = valores.filter((v) => !lineas.includes(v));
  const secundario = cfg.eje_secundario !== false && lineas.length > 0 && barras.length > 0;
  const fmt = (p) => { const v = Array.isArray(p.value) ? p.value[1] : p.value; return v === 0 || v === null || v === undefined ? '' : x.f(v); };
  const etiquetas = (pos) => (cfg.etiquetas ? (cfg.etiquetas_modo === 'hover' ? { show: false } : { show: true, position: pos, color: x.c.texto, fontSize: Math.max(9, x.letra - 2), formatter: fmt }) : undefined);
  const series = [
    ...barras.map((v, i) => ({
      name: v, type: 'bar', barMaxWidth: 44, data: filas.map((f) => num(f[v])), itemStyle: { color: colorDe(cfg, v, i, x.paleta), borderRadius: [4, 4, 0, 0] },
      ...(etiquetas(cfg.etiquetas_modo === 'dentro' ? 'inside' : 'top') ? { label: etiquetas(cfg.etiquetas_modo === 'dentro' ? 'inside' : 'top') } : {}),
    })),
    ...lineas.map((v, i) => {
      const col = colorDe(cfg, v, barras.length + i, x.paleta);
      return {
        name: v, type: 'line', yAxisIndex: secundario ? 1 : 0, smooth: cfg.interpolacion === 'suave', symbolSize: 7, data: filas.map((f) => num(f[v])),
        lineStyle: { width: cfg.ancho_linea ?? 2.5, color: col }, itemStyle: { color: col }, z: 5,
        ...(etiquetas('top') ? { label: etiquetas('top') } : {}),
      };
    }),
  ];
  const hay = valores.length > 1;
  return {
    ...x.base,
    grid: { ...margen(x, hay), containLabel: true, ...(secundario ? { right: 16 } : {}) },
    legend: hay ? leyendaDe(x, valores) : { show: false },
    tooltip: tooltipDe(x, { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => x.f(v) }),
    xAxis: ejeCategoria(x, cats, false),
    yAxis: secundario ? [ejeNumero(x), ejeNumero(x, { splitLine: { show: false } })] : ejeNumero(x),
    series,
  };
}

function cascada(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const { categoria, valor } = columnasDe(widget, columnas);
  if (!categoria || !valor) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const cats = []; const base = []; const sube = []; const baja = []; const total = [];
  let acum = 0;
  for (const fila of filas) {
    const v = num(fila[valor]);
    if (v === null) continue;
    cats.push(etiqueta(fila[categoria], colCat));
    if (v >= 0) { base.push(acum); sube.push(v); baja.push(0); } else { base.push(acum + v); sube.push(0); baja.push(-v); }
    total.push(0);
    acum += v;
  }
  if (!cats.length) return null;
  if (cfg.cascada_total !== false) { cats.push('Total'); base.push(0); sube.push(0); baja.push(0); total.push(acum); }
  const verde = '#4fc9a2'; const rojo = '#ee8294'; const azul = colorDe(cfg, valor, 0, x.paleta);
  const et = (pos) => (cfg.etiquetas && cfg.etiquetas_modo !== 'hover' ? { show: true, position: pos, color: '#fff', fontSize: Math.max(9, x.letra - 2), formatter: (p) => (p.value ? x.f(p.seriesName === 'Disminución' ? -p.value : p.value) : '') } : { show: false });
  const pos = cfg.etiquetas_modo === 'fuera' || !cfg.etiquetas_modo ? 'inside' : 'inside';
  return {
    ...x.base,
    grid: { ...margen(x, false), containLabel: true },
    legend: { show: false },
    tooltip: tooltipDe(x, { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (p) => {
      const i = p[0].dataIndex;
      const delta = sube[i] ? sube[i] : baja[i] ? -baja[i] : total[i];
      return `${cats[i]}<br/><b>${x.f(delta)}</b>${total[i] ? '' : `<br/>Acumulado: ${x.f(base[i] + (sube[i] || 0))}`}`;
    } }),
    xAxis: ejeCategoria(x, cats, false),
    yAxis: ejeNumero(x),
    series: [
      { name: 'base', type: 'bar', stack: 'c', silent: true, itemStyle: { color: 'transparent' }, emphasis: { disabled: true }, data: base },
      { name: 'Aumento', type: 'bar', stack: 'c', barMaxWidth: 48, itemStyle: { color: verde }, label: et(pos), emphasis: { label: { show: true, color: '#fff', formatter: (p) => (p.value ? x.f(p.value) : '') } }, data: sube },
      { name: 'Disminución', type: 'bar', stack: 'c', barMaxWidth: 48, itemStyle: { color: rojo }, label: et(pos), emphasis: { label: { show: true, color: '#fff', formatter: (p) => (p.value ? x.f(-p.value) : '') } }, data: baja },
      { name: 'Total', type: 'bar', stack: 'c', barMaxWidth: 48, itemStyle: { color: azul }, label: et(pos), emphasis: { label: { show: true, color: '#fff', formatter: (p) => (p.value ? x.f(p.value) : '') } }, data: total },
    ],
  };
}

function velas(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const nombres = columnas.map((k) => k.nombre);
  const numericas = columnas.filter((k) => k.tipo === 'numero').map((k) => k.nombre);
  const pick = (clave, i) => (nombres.includes(cfg[clave]) ? cfg[clave] : numericas[i]);
  const [ap, ci, mi, ma] = [pick('vela_apertura', 0), pick('vela_cierre', 1), pick('vela_minimo', 2), pick('vela_maximo', 3)];
  const { categoria } = columnasDe(widget, columnas);
  if (!categoria || !ap || !ci || !mi || !ma) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const datosV = filas.map((f) => [num(f[ap]), num(f[ci]), num(f[mi]), num(f[ma])]);
  return {
    ...x.base,
    grid: { ...margen(x, false), containLabel: true },
    tooltip: tooltipDe(x, { trigger: 'axis', axisPointer: { type: 'cross' }, formatter: (p) => {
      const d = p[0]; const v = d.value.slice(1);
      return `${d.name}<br/>Apertura: <b>${x.f(v[0])}</b><br/>Cierre: <b>${x.f(v[1])}</b><br/>Mínimo: ${x.f(v[2])}<br/>Máximo: ${x.f(v[3])}`;
    } }),
    xAxis: ejeCategoria(x, filas.map((f) => etiqueta(f[categoria], colCat)), false),
    yAxis: ejeNumero(x, { scale: true }),
    series: [{ type: 'candlestick', data: datosV, itemStyle: { color: '#4fc9a2', color0: '#ee8294', borderColor: '#4fc9a2', borderColor0: '#ee8294' } }],
  };
}

function sankey(widget, datos, x) {
  const { columnas, filas } = datos;
  const { cfg } = x;
  const nombres = columnas.map((k) => k.nombre);
  const texto = columnas.filter((k) => k.tipo !== 'numero').map((k) => k.nombre);
  const origen = nombres.includes(cfg.origen_col) ? cfg.origen_col : texto[0] || nombres[0];
  const destino = nombres.includes(cfg.destino_col) ? cfg.destino_col : texto[1] || nombres[1];
  const { valor } = columnasDe(widget, columnas);
  if (!origen || !destino || origen === destino || !valor) return null;
  const enlaces = new Map();
  for (const f of filas) {
    const a = String(f[origen] ?? ''); const b = String(f[destino] ?? ''); const v = num(f[valor]);
    if (!a || !b || a === b || v === null || v <= 0) continue;
    const k = `${a}\u0000${b}`;
    enlaces.set(k, (enlaces.get(k) || 0) + v);
  }
  if (!enlaces.size) return null;
  const nodos = new Set();
  const links = [...enlaces.entries()].slice(0, 300).map(([k, v]) => { const [a, b] = k.split('\u0000'); nodos.add(a); nodos.add(b); return { source: a, target: b, value: v }; });
  return {
    ...x.base,
    tooltip: tooltipDe(x, { trigger: 'item', formatter: (p) => (p.dataType === 'edge' ? `${p.data.source} → ${p.data.target}<br/><b>${x.f(p.data.value)}</b>` : `${p.name}<br/><b>${x.f(p.value)}</b>`) }),
    series: [{
      type: 'sankey', left: 12, right: 130, top: 12, bottom: 12, nodeGap: 10, nodeWidth: 14, draggable: false, emphasis: { focus: 'adjacency' },
      data: [...nodos].map((n, i) => ({ name: n, itemStyle: { color: colorDe(cfg, n, i, x.paleta) } })),
      links, lineStyle: { color: 'gradient', opacity: 0.35, curveness: 0.5 },
      label: { color: x.c.texto, fontSize: x.letra },
    }],
  };
}

function velocimetro(widget, datos, x) {
  const { cfg } = x;
  const { valor } = columnasDe(widget, datos.columnas);
  const v = agregar(datos.filas, valor, cfg.agregacion);
  if (v === null) return null;
  const min = cfg.min ?? 0;
  const max = cfg.max ?? Math.max(100, 10 ** Math.ceil(Math.log10(Math.max(v, 1) * 1.01)));
  const u = umbralesDe(cfg);
  const bandas = cfg.modo_color === 'umbrales' && u.length
    ? u.map((t, i) => [Math.min(1, Math.max(0, ((u[i + 1]?.valor ?? max) - min) / (max - min))), t.color])
    : [[0.5, '#4fc9a2'], [0.8, '#f0b266'], [1, '#ee8294']];
  return {
    ...x.base,
    series: [{
      type: 'gauge', min, max, startAngle: 225, endAngle: -45, radius: '95%', center: ['50%', '58%'], splitNumber: 5,
      axisLine: { lineStyle: { width: 10, color: bandas } },
      progress: { show: false },
      pointer: { length: '62%', width: 6, itemStyle: { color: x.c.textoTip } },
      anchor: { show: true, size: 12, itemStyle: { color: x.c.textoTip } },
      axisTick: { distance: -10, length: 5, lineStyle: { color: x.c.fondoTip, width: 1.5 } },
      splitLine: { distance: -12, length: 12, lineStyle: { color: x.c.fondoTip, width: 2.5 } },
      axisLabel: { color: x.c.texto, distance: 16, fontSize: Math.max(9, x.letra - 2), formatter: (n) => compacto(n) },
      title: { show: true, offsetCenter: [0, '78%'], color: x.c.texto, fontSize: x.letra },
      detail: { valueAnimation: true, offsetCenter: [0, '52%'], fontSize: Math.round(24 * x.esc), fontWeight: 700, color: colorUmbral(v, cfg) || x.c.textoTip, formatter: () => x.f(v) },
      data: [{ value: v, name: valor }],
    }],
  };
}

const CONSTRUCTORES = {
  apilado, combinado, cascada, burbujas, velas, sankey, velocimetro,
  barras: cartesiano, barras_h: cartesiano, lineas: cartesiano, area: cartesiano, tiempo: cartesiano,
  histograma, dispersion, torta: (w, d, x) => circular(w, d, x, false), anillo: (w, d, x) => circular(w, d, x, true),
  embudo, arbol, radar, mapa_calor: mapaCalor, medidor, barra_medidor: barraMedidor,
};
export const dibujaConECharts = (tipo) => tipo in CONSTRUCTORES;

export function opcionGrafico(widget, datos, tema = 'oscuro') {
  const construir = CONSTRUCTORES[widget.tipo];
  return construir ? construir(widget, datos, ctxDe(widget, tema)) : null;
}

// ---------------------------------------------------------------- Indicadores (se dibujan con HTML)
function variacion(filas, columna, modo) {
  if (!modo || modo === 'ninguna') return null;
  const serie = numeros(filas, columna);
  if (serie.length < 2) return null;
  const ult = serie[serie.length - 1];
  const ref = modo === 'anterior' ? serie[serie.length - 2] : serie[0];
  return ref === 0 ? null : ((ult - ref) / Math.abs(ref)) * 100;
}
// Verde si la variación va en el sentido bueno, rojo si no.
export function colorVariacion(pct, mejor) {
  if (pct === null || pct === 0) return null;
  const bueno = mejor === 'bajo' ? pct < 0 : pct > 0;
  return bueno ? '#34d399' : '#f87171';
}

export function datosKpi(widget, datos) {
  const cfg = widget.config || {};
  const { valor } = columnasDe(widget, datos.columnas);
  const v = agregar(datos.filas, valor, cfg.agregacion);
  const crudo = datos.filas[0]?.[valor];
  const texto = v === null
    ? ((cfg.agregacion || 'primera') === 'primera' && crudo !== undefined && crudo !== null ? formatear(crudo, cfg) : cfg.sin_valor || '—')
    : formatear(v, cfg);
  const delta = variacion(datos.filas, valor, cfg.comparar);
  return { texto, valor: v, columna: valor, color: colorPorValor(v, cfg), delta, colorDelta: colorVariacion(delta, cfg.mejor) };
}
export const valorKpi = datosKpi;

export function datosIndicador(widget, datos) {
  const cfg = widget.config || {};
  const k = datosKpi(widget, datos);
  const meta = cfg.meta ?? (cfg.meta_columna ? num(datos.filas[0]?.[cfg.meta_columna]) : null);
  const pct = meta && k.valor !== null ? (k.valor / meta) * 100 : null;
  const porAvance = pct === null ? null : pct >= 100 ? '#34d399' : pct >= 70 ? '#f5a524' : '#f87171';
  return { ...k, meta, metaTexto: meta === null ? null : formatear(meta, cfg), pct, color: k.color || porAvance };
}

export function datosKpis(widget, datos) {
  const cfg = widget.config || {};
  const nombres = datos.columnas.map((c) => c.nombre);
  let cols = (cfg.valores || []).filter((v) => nombres.includes(v));
  if (!cols.length) cols = datos.columnas.filter((c) => c.tipo === 'numero').map((c) => c.nombre);
  return cols.slice(0, 12).map((n) => {
    const v = agregar(datos.filas, n, cfg.agregacion);
    const delta = variacion(datos.filas, n, cfg.comparar);
    return { nombre: n, valor: v, texto: v === null ? cfg.sin_valor || '—' : formatear(v, cfg), color: colorPorValor(v, cfg), delta, colorDelta: colorVariacion(delta, cfg.mejor) };
  });
}

export function datosEstado(widget, datos) {
  const cfg = widget.config || {};
  const { categoria, valor } = columnasDe(widget, datos.columnas);
  const colCat = datos.columnas.find((c) => c.nombre === categoria);
  const u = umbralesDe(cfg);
  return datos.filas.slice(0, 200).map((fila) => {
    const v = num(fila[valor]);
    return {
      nombre: etiqueta(fila[categoria], colCat), valor: v,
      texto: v === null ? (fila[valor] == null ? cfg.sin_valor || '—' : String(fila[valor])) : formatear(v, cfg),
      color: u.length ? colorUmbral(v, cfg, null) : null,
    };
  });
}

// Mini gráfico de fondo de un KPI: la evolución de la columna a lo largo de las filas.
export function opcionTendencia(widget, datos, tema = 'oscuro') {
  const x = ctxDe(widget, tema);
  const { valor } = columnasDe(widget, datos.columnas);
  const serie = datos.filas.map((f) => num(f[valor]));
  if (serie.filter((v) => v !== null).length < 2) return null;
  const col = colorPorValor(agregar(datos.filas, valor, widget.config?.agregacion), widget.config) || colorDe(widget.config, valor, 0, x.paleta);
  return {
    animationDuration: 400,
    grid: { left: 0, right: 0, top: 6, bottom: 0 },
    xAxis: { type: 'category', show: false, boundaryGap: false, data: serie.map((_, i) => i) },
    yAxis: { type: 'value', show: false, scale: true },
    series: [{
      type: 'line', data: serie, smooth: true, showSymbol: false, silent: true, lineStyle: { width: 2, color: col },
      areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: `${col}55` }, { offset: 1, color: `${col}00` }] } },
    }],
  };
}

// ---------------------------------------------------------------- Ranking / Podio (se dibuja con HTML)
export const COLORES_PODIO = ['#f2b01e', '#a9b4c4', '#c9803f']; // oro, plata, bronce
export function datosPodio(widget, datos) {
  const cfg = widget.config || {};
  const { columnas, filas } = datos;
  const { categoria, valor } = columnasDe(widget, columnas);
  if (!categoria || !valor) return null;
  const colCat = columnas.find((k) => k.nombre === categoria);
  const asc = cfg.podio_orden === 'asc';
  const lista = filas.map((f) => ({ nombre: etiqueta(f[categoria], colCat), valor: num(f[valor]) })).filter((d) => d.valor !== null)
    .sort((a, b) => (asc ? a.valor - b.valor : b.valor - a.valor)).slice(0, cfg.podio_max || 8);
  if (!lista.length) return null;
  const colores = [0, 1, 2].map((i) => (cfg.podio_colores && cfg.podio_colores[i]) || COLORES_PODIO[i]);
  const tope = Math.max(...lista.map((d) => Math.abs(d.valor))) || 1;
  const con = lista.map((d, i) => ({ ...d, lugar: i + 1, texto: formatear(d.valor, cfg), pct: Math.max(4, (Math.abs(d.valor) / tope) * 100), color: i < 3 ? colores[i] : null }));
  return { podio: con.slice(0, 3), resto: cfg.podio_resto === false ? [] : con.slice(3), columna: valor };
}
