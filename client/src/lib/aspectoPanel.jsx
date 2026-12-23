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
  hoja: <><path d="M20 4C9 4 4 9 4 15c0 2 .6 3.6 1.5 5C7 14 11 11 16 10c-4 2-7 5-8.5 10C17 20 20 13 20 4z" /></>,
};
export const ICONOS_PANEL = [
  ['tablero', 'Tablero'], ['barras', 'Barras'], ['linea', 'Tendencia'], ['torta', 'Torta'], ['caja', 'Stock'], ['camion', 'Despachos'], ['personas', 'Personal'], ['fabrica', 'Planta'],
  ['escudo', 'Calidad'], ['termometro', 'Temperatura'], ['carpeta', 'Carpeta'], ['dinero', 'Costos'], ['reloj', 'Tiempo'], ['globo', 'Global'], ['engranaje', 'Proceso'], ['hoja', 'Fruta'],
];
export function IconoPanel({ nombre, tam = 20 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{D[nombre] || D.tablero}</svg>
  );
}
