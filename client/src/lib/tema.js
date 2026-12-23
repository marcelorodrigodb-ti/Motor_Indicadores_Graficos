// Tema de la interfaz: oscuro por defecto, con opción de claro. Se guarda en este navegador.
import { useSyncExternalStore } from 'react';
import { fondoActual } from './apariencia.js';

const CLAVE = 'mg_tema';
const EVENTO = 'motor:tema';

export const temaActual = () => (localStorage.getItem(CLAVE) === 'claro' ? 'claro' : 'oscuro');

export function aplicarTema(tema = temaActual()) {
  if (tema === 'claro') document.documentElement.dataset.tema = 'claro'; else delete document.documentElement.dataset.tema;
}

export function cambiarTema(tema) {
  if (tema === 'claro') localStorage.setItem(CLAVE, 'claro'); else localStorage.removeItem(CLAVE);
  aplicarTema(tema);
  window.dispatchEvent(new Event(EVENTO));
}

const suscribir = (cb) => {
  window.addEventListener(EVENTO, cb);
  window.addEventListener('storage', cb); // otra pestaña
  return () => { window.removeEventListener(EVENTO, cb); window.removeEventListener('storage', cb); };
};

export function useTema() {
  const tema = useSyncExternalStore(suscribir, temaActual);
  return [tema, () => cambiarTema(tema === 'claro' ? 'oscuro' : 'claro')];
}

// Colores de los gráficos: más claros sobre fondo oscuro para que se lean bien. Los del tema oscuro dependen del fondo elegido.
const SERIES_OSCURO = ['#6f9cf2', '#f0b266', '#4fc9a2', '#ee8294', '#a99af0', '#55c6c6', '#dccb6b', '#c4a07b'];
const OSCURO = {
  medianoche: { texto: '#93a1bb', eje: '#34425f', linea: '#1d2940', fondoTip: '#0e1627', bordeTip: '#27344f', textoTip: '#e6ebf5' },
  oceano: { texto: '#b3c0d6', eje: '#5b729a', linea: '#364763', fondoTip: '#152032', bordeTip: '#475e85', textoTip: '#f2f6fd' },
  zafiro: { texto: '#b3bdd6', eje: '#5b6e9a', linea: '#304169', fondoTip: '#131d35', bordeTip: '#3f568d', textoTip: '#f2f5fd' },
};
export const PALETAS = {
  get oscuro() { return { series: SERIES_OSCURO, ...(OSCURO[fondoActual().valor] || OSCURO.medianoche) }; },
  claro: {
    series: ['#2458d1', '#f28c00', '#1f8a53', '#c41230', '#7a5cff', '#00a3a3', '#b8a600', '#8a5a2b'],
    texto: '#5f6b7c', eje: '#c3ccd9', linea: '#e8ebf0', fondoTip: '#ffffff', bordeTip: '#dde2ea', textoTip: '#1c2430',
  },
};
