// Apariencia de la interfaz: color de acento, fondo del tema oscuro, paleta de los gráficos, fuente, tamaño de letra y densidad.
// Todo se guarda en este navegador y se aplica con atributos en <html> (los estilos hacen el resto).
import { useSyncExternalStore } from 'react';

const CLAVE = 'mg_apariencia';
const EVENTO = 'motor:apariencia';

export const ACENTOS = [
  { valor: 'azul', etiqueta: 'Azul', color: '#4f8cff' },
  { valor: 'violeta', etiqueta: 'Violeta', color: '#8b7bff' },
  { valor: 'turquesa', etiqueta: 'Turquesa', color: '#22d3c5' },
  { valor: 'verde', etiqueta: 'Verde', color: '#34d399' },
  { valor: 'naranja', etiqueta: 'Naranja', color: '#ff9f43' },
  { valor: 'rosa', etiqueta: 'Rosa', color: '#ff6fae' },
];

// Fondo del tema oscuro. Los colores completos están en moderno.css (por data-fondo); aquí solo lo que usan las muestras
// del diálogo y los gráficos («tarjeta» es el color sobre el que se dibujan).
export const FONDOS = [
  { valor: 'oceano', etiqueta: 'Océano', detalle: 'Azul tenue', muestra: ['#1a263a', '#25344d', '#405477'], tarjeta: '#25344d' },
  { valor: 'zafiro', etiqueta: 'Zafiro', detalle: 'Azul profundo', muestra: ['#17223d', '#213052', '#394e7f'], tarjeta: '#213052' },
  { valor: 'medianoche', etiqueta: 'Medianoche', detalle: 'Casi negro', muestra: ['#070b15', '#0e1525', '#1d2842'], tarjeta: '#0e1525' },
];

export const FUENTES = [
  { valor: 'moderna', etiqueta: 'Moderna', muestra: 'Inter (incluida)', pila: "'Inter', 'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif" },
  { valor: 'apple', etiqueta: 'Apple (San Francisco)', muestra: 'SF Pro en Apple; Inter en el resto', pila: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Inter', 'Helvetica Neue', 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif" },
  { valor: 'redondeada', etiqueta: 'Redondeada', muestra: 'Nunito, Trebuchet', pila: "'Nunito', 'Varela Round', ui-rounded, 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif" },
  { valor: 'tecnica', etiqueta: 'Técnica (números fijos)', muestra: 'Cascadia, Consolas', pila: "'JetBrains Mono', 'Cascadia Code', 'Cascadia Mono', Consolas, 'SF Mono', ui-monospace, monospace" },
  { valor: 'editorial', etiqueta: 'Editorial (con serifa)', muestra: 'Georgia, Cambria', pila: "'Source Serif 4', Cambria, Georgia, 'Times New Roman', serif" },
  { valor: 'compacta', etiqueta: 'Compacta', muestra: 'Bahnschrift, Arial Narrow', pila: "Bahnschrift, 'Arial Narrow', 'Roboto Condensed', 'Segoe UI', system-ui, sans-serif" },
];

export const ESCALAS = [
  { valor: 'chica', etiqueta: 'Chica', px: 13.5 },
  { valor: 'normal', etiqueta: 'Normal', px: 15 },
  { valor: 'grande', etiqueta: 'Grande', px: 16.5 },
  { valor: 'enorme', etiqueta: 'Muy grande', px: 18 },
];

export const DENSIDADES = [
  { valor: 'comoda', etiqueta: 'Cómoda' },
  { valor: 'compacta', etiqueta: 'Compacta' },
];

// Colores de las series de los gráficos. Cada paleta tiene versión para fondo oscuro y para fondo claro.
export const PALETAS_GRAFICO = [
  { valor: 'clasica', etiqueta: 'Clásica', oscuro: ['#6f9cf2', '#f0b266', '#4fc9a2', '#ee8294', '#a99af0', '#55c6c6', '#dccb6b', '#c4a07b'], claro: ['#2458d1', '#f28c00', '#1f8a53', '#c41230', '#7a5cff', '#00a3a3', '#b8a600', '#8a5a2b'] },
  { valor: 'fria', etiqueta: 'Fría', oscuro: ['#4f8cff', '#22d3c5', '#8b7bff', '#38bdf8', '#2dd4a0', '#a5b4fc', '#67e8f9', '#7dd3a8'], claro: ['#1d4ed8', '#0f9b8e', '#6d4aff', '#0284c7', '#0f9d6b', '#4f46e5', '#0e7490', '#3f8f66'] },
  { valor: 'calida', etiqueta: 'Cálida', oscuro: ['#ff9f43', '#ff6b81', '#ffd166', '#f97316', '#fb7185', '#fbbf24', '#e879a8', '#d6a36a'], claro: ['#e67300', '#c41230', '#c79100', '#c2410c', '#be185d', '#b45309', '#a21caf', '#8a5a2b'] },
  { valor: 'vivida', etiqueta: 'Vívida', oscuro: ['#ff4d6d', '#ffd60a', '#2ee6a6', '#3a86ff', '#c77dff', '#ff9e00', '#00d1ff', '#9ef01a'], claro: ['#e0103a', '#d4a800', '#0aa874', '#1f6feb', '#9333ea', '#e07b00', '#0891b2', '#5ea800'] },
  { valor: 'pastel', etiqueta: 'Pastel', oscuro: ['#9ec5ff', '#ffd0a0', '#a7f0cf', '#ffb3c1', '#d4c5ff', '#a6efef', '#f5ec9b', '#e0c8a8'], claro: ['#6f9de8', '#f0b27a', '#6fd4a8', '#f08ca0', '#b49cf0', '#6fcfcf', '#d8c85a', '#c9a77f'] },
  { valor: 'daltonico', etiqueta: 'Apta para daltonismo', oscuro: ['#56b4e9', '#e69f00', '#009e73', '#f0e442', '#0072b2', '#d55e00', '#cc79a7', '#bbbbbb'], claro: ['#0072b2', '#e69f00', '#009e73', '#c4b800', '#56b4e9', '#d55e00', '#cc79a7', '#666666'] },
  { valor: 'monocromo', etiqueta: 'Un solo color', oscuro: ['#5b95ff', '#7aa9ff', '#99bdff', '#b8d1ff', '#3f78e0', '#2c62c8', '#d6e4ff', '#1f4fae'], claro: ['#1d4ed8', '#3b6fe0', '#6590ec', '#8fb0f4', '#163fa6', '#0f3188', '#bcd0f8', '#0b2563'] },
];

// Estilo de las tarjetas: «moderno» (el de siempre) o «corporativo» (tarjetas planas con franja de color en el título y números grandes).
export const ESTILOS = [
  { valor: 'moderno', etiqueta: 'Moderno', detalle: 'Tarjetas con brillo suave' },
  { valor: 'corporativo', etiqueta: 'Corporativo', detalle: 'Planas, con franja en el título' },
];

const POR_DEFECTO = { estilo: 'moderno', acento: 'azul', fondo: 'oceano', paleta: 'clasica', fuente: 'moderna', escala: 'normal', densidad: 'comoda' };

function leer() {
  try {
    const a = { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') };
    if (!FONDOS.some((f) => f.valor === a.fondo)) a.fondo = POR_DEFECTO.fondo;
    return a;
  } catch { return { ...POR_DEFECTO }; }
}

let actual = leer();

export function aplicarApariencia(a = actual) {
  const r = document.documentElement;
  r.dataset.acento = a.acento;
  r.dataset.fondo = a.fondo;
  r.dataset.fuente = a.fuente;
  r.dataset.densidad = a.densidad;
  r.dataset.estilo = ESTILOS.some((e) => e.valor === a.estilo) ? a.estilo : 'moderno';
  const esc = ESCALAS.find((e) => e.valor === a.escala) || ESCALAS[1];
  r.style.setProperty('--tam-base', `${esc.px}px`);
  const f = FUENTES.find((x) => x.valor === a.fuente) || FUENTES[0];
  r.style.setProperty('--fuente', f.pila);
}

export function cambiarApariencia(parte) {
  actual = { ...actual, ...parte };
  localStorage.setItem(CLAVE, JSON.stringify(actual));
  aplicarApariencia(actual);
  window.dispatchEvent(new Event(EVENTO));
}
export const restablecerApariencia = () => { actual = { ...POR_DEFECTO }; localStorage.removeItem(CLAVE); aplicarApariencia(actual); window.dispatchEvent(new Event(EVENTO)); };

const suscribir = (cb) => { window.addEventListener(EVENTO, cb); return () => window.removeEventListener(EVENTO, cb); };
const foto = () => actual;
export const useApariencia = () => useSyncExternalStore(suscribir, foto);

export const paletaGlobal = () => actual.paleta;
export const fondoActual = () => (FONDOS.find((f) => f.valor === actual.fondo) || FONDOS[0]);
export const fuenteActual = () => (FUENTES.find((x) => x.valor === actual.fuente) || FUENTES[0]).pila;
export const colorAcento = () => (ACENTOS.find((x) => x.valor === actual.acento) || ACENTOS[0]).color;
