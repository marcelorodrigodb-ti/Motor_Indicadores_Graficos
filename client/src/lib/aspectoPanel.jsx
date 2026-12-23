// Aspecto de cada panel en la lista: color, icono y etiquetas (se eligen en Configuración > General).
export const COLORES_PANEL = [
  { valor: 'azul', etiqueta: 'Azul', hex: '#3b6fd8' },
  { valor: 'violeta', etiqueta: 'Violeta', hex: '#7c5cdb' },
  { valor: 'verde', etiqueta: 'Verde', hex: '#2f9e6b' },
  { valor: 'naranja', etiqueta: 'Naranja', hex: '#e5890a' },
  { valor: 'turquesa', etiqueta: 'Turquesa', hex: '#1fa3b8' },
  { valor: 'rojo', etiqueta: 'Rojo', hex: '#d6455d' },
  { valor: 'rosa', etiqueta: 'Rosa', hex: '#d5509a' },
  { valor: 'dorado', etiqueta: 'Dorado', hex: '#b8960f' },
];
const ORDEN_AUTO = ['violeta', 'azul', 'verde', 'naranja', 'turquesa', 'rojo'];
export const colorDe = (p) => (COLORES_PANEL.find((c) => c.valor === p.color) || COLORES_PANEL.find((c) => c.valor === ORDEN_AUTO[p.id % ORDEN_AUTO.length])).hex;

const D = {
  tablero: <><rect x="3" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" /></>,
  barras: <><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></>,
  linea: <><path d="M3 17l5-6 4 3 8-9" /><path d="M3 21h18" /></>,
  torta: <><path d="M12 3v9h9" /><path d="M20.5 15A9 9 0 1 1 9 3.5" /></>,
  caja: <><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" /><path d="M3.3 7.5L12 12.5l8.7-5M12 22V12.5" /></>,
  camion: <><path d="M2 6h11v10H2zM13 10h4l4 3v3h-8" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
  personas: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5" /><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c1.9.7 3.2 2.5 3.5 5.2" /></>,
  fabrica: <><path d="M3 21V10l6 4V10l6 4V6h3v15H3z" /><path d="M7 17h2M12 17h2" /></>,
  escudo: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /><path d="M8.5 12l2.5 2.5L15.5 10" /></>,
  termometro: <><path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z" /></>,
  carpeta: <><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" /></>,
  dinero: <><circle cx="12" cy="12" r="9" /><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.7-2.5 1.8 0 2.5 5 1.3 5 3.8 0 1.1-1.1 1.8-2.5 1.8-1.1 0-2-.4-2.5-1.2M12 6.5V8m0 8v1.5" /></>,
  reloj: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  globo: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></>,
  engranaje: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  cereza: <><circle cx="8" cy="17" r="3.5" /><circle cx="16.500" cy="16" r="3.5" /><path d="M8 13.500C8 9 10 5.500 13.500 4M16.500 12.500C16.500 8.500 15 6 13.500 4" /><path d="M13.500 4c2 0 3.800.5 5 2-2 1-4 1-5-2z" /></>,
  naranja: <><circle cx="12" cy="13.500" r="7.500" /><path d="M12 6c0-1.500.700-2.500 2-3" /><path d="M12 6c1-1.800 3-2.500 5-2-1 1.800-3 2.500-5 2z" /><path d="M8 12.500c1.200-1 2.500-1.500 4-1.500" /></>,
  manzana: <><path d="M12 7.500c-2-2-7-1.500-7 3.500 0 5 3 10 5.200 10 1 0 1.300-.500 1.800-.500s.800.500 1.800.500C16 21 19 16 19 11c0-5-5-5.500-7-3.500z" /><path d="M12 7.500c0-2 .5-3.500 2-4.500" /></>,
  uva: <><circle cx="8.500" cy="11" r="2.200" /><circle cx="12.500" cy="11" r="2.200" /><circle cx="16.500" cy="11" r="2.200" /><circle cx="10.500" cy="15" r="2.200" /><circle cx="14.500" cy="15" r="2.200" /><circle cx="12.500" cy="19" r="2.200" /><path d="M12.500 8.800V5c1.500 0 3 .5 4 2" /></>,
  cajas: <><rect x="3" y="14" width="8" height="6" rx="1" /><rect x="13" y="14" width="8" height="6" rx="1" /><rect x="8" y="6" width="8" height="6" rx="1" /></>,
  pallet: <><rect x="4" y="4" width="7" height="6" rx="1" /><rect x="13" y="4" width="7" height="6" rx="1" /><path d="M3 14h18v3H3zM5 17v3M12 17v3M19 17v3" /></>,
  avion: <><path d="M21 16v-2l-8-5V3.500a1.500 1.500 0 0 0-3 0V9l-8 5v2l8-2.500V19l-2 1.500V22l3.500-1 3.500 1v-1.500L13 19v-5.500z" /></>,
  barco: <><path d="M3 17l2 4h14l2-4H3z" /><path d="M6 17v-6h12v6M12 11V4M12 4l5 3-5 2" /></>,
  tractor: <><circle cx="7" cy="17" r="3.500" /><circle cx="18" cy="18" r="2" /><path d="M10.500 17H16M4 14V7h6l1.500 4H17l2.500 3v2" /></>,
  contenedor: <><rect x="2" y="6" width="20" height="12" rx="1" /><path d="M6 6v12M10 6v12M14 6v12M18 6v12" /></>,
  frio: <><path d="M12 2v20M4.500 6.500l15 11M19.500 6.500l-15 11" /><path d="M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500" /></>,
  gota: <><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" /></>,
  sol: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400" /></>,
  planta: <><path d="M12 21v-9M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2.500-5-6-5 0 3.500 2.500 5 6 5z" /></>,
  balanza: <><path d="M12 3v18M6 21h12M5 7h14" /><path d="M5 7l-3 7a3.500 3.500 0 0 0 6 0L5 7zM19 7l-3 7a3.500 3.500 0 0 0 6 0l-3-7z" /></>,
  canasto: <><path d="M3 10h18l-2 10H5L3 10zM8 10l3-6M16 10l-3-6M9 14v3M12 14v3M15 14v3" /></>,
  hoja: <><path d="M20 4C9 4 4 9 4 15c0 2 .6 3.6 1.5 5C7 14 11 11 16 10c-4 2-7 5-8.5 10C17 20 20 13 20 4z" /></>,
};
export const ICONOS_PANEL = [
  ['tablero', 'Tablero'], ['barras', 'Barras'], ['linea', 'Tendencia'], ['torta', 'Torta'], ['caja', 'Stock'], ['camion', 'Despachos'], ['personas', 'Personal'], ['fabrica', 'Fábrica'],
  ['escudo', 'Calidad'], ['termometro', 'Temperatura'], ['carpeta', 'Carpeta'], ['dinero', 'Costos'], ['reloj', 'Tiempo'], ['globo', 'Global'], ['engranaje', 'Proceso'], ['hoja', 'Hoja'],
  ['cereza', 'Cereza'], ['naranja', 'Naranja'], ['manzana', 'Manzana'], ['uva', 'Uva'], ['cajas', 'Cajas'], ['pallet', 'Pallet'], ['avion', 'Avión'], ['barco', 'Barco'],
  ['tractor', 'Campo'], ['contenedor', 'Contenedor'], ['frio', 'Frío'], ['gota', 'Riego'], ['sol', 'Clima'], ['planta', 'Planta'], ['balanza', 'Peso'], ['canasto', 'Cosecha'],
];
export function IconoPanel({ nombre, tam = 20 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{D[nombre] || D.tablero}</svg>
  );
}
