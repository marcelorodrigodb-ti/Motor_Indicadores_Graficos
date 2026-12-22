// Iconos de los tipos de visualización (trazos simples, heredan el color del texto).
const P = {
  tiempo: <><path d="M3 18l5-6 4 3 4-8 5 5" /><path d="M3 21h18" opacity=".4" /></>,
  lineas: <path d="M3 17l5-5 4 3 5-8 4 4" />,
  area: <><path d="M3 17l5-5 4 3 5-8 4 4v6H3z" fill="currentColor" fillOpacity=".25" /><path d="M3 17l5-5 4 3 5-8 4 4" /></>,
  barras: <><rect x="4" y="11" width="4" height="9" rx="1" /><rect x="10" y="5" width="4" height="15" rx="1" /><rect x="16" y="14" width="4" height="6" rx="1" /></>,
  barras_h: <><rect x="4" y="4" width="9" height="4" rx="1" /><rect x="4" y="10" width="15" height="4" rx="1" /><rect x="4" y="16" width="6" height="4" rx="1" /></>,
  dispersion: <><circle cx="6" cy="16" r="1.6" /><circle cx="10" cy="11" r="1.6" /><circle cx="14" cy="14" r="2.2" /><circle cx="18" cy="7" r="1.6" /><circle cx="8" cy="6" r="1.2" /></>,
  histograma: <><rect x="3" y="14" width="3.4" height="6" /><rect x="6.8" y="9" width="3.4" height="11" /><rect x="10.6" y="4" width="3.4" height="16" /><rect x="14.4" y="8" width="3.4" height="12" /><rect x="18.2" y="15" width="3" height="5" /></>,
  torta: <><circle cx="12" cy="12" r="8" /><path d="M12 12V4M12 12l6 5.5" /></>,
  anillo: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.6" /></>,
  embudo: <><path d="M4 5h16l-3 5H7zM7.5 12h9l-2 4h-5zM10 18h4v2h-4z" fill="currentColor" fillOpacity=".25" /></>,
  arbol: <><rect x="3" y="4" width="10" height="9" rx="1" /><rect x="15" y="4" width="6" height="5" rx="1" /><rect x="15" y="11" width="6" height="9" rx="1" /><rect x="3" y="15" width="10" height="5" rx="1" /></>,
  kpi: <><path d="M5 17V9l-2 1.5M10 9h4v8M10 13h3M17 9h3v8" /></>,
  indicador: <><rect x="3" y="13" width="18" height="4" rx="2" /><rect x="3" y="13" width="11" height="4" rx="2" fill="currentColor" fillOpacity=".5" /><path d="M5 8h6" /></>,
  kpis: <><rect x="3" y="4" width="8" height="7" rx="1.5" /><rect x="13" y="4" width="8" height="7" rx="1.5" /><rect x="3" y="13" width="8" height="7" rx="1.5" /><rect x="13" y="13" width="8" height="7" rx="1.5" /></>,
  medidor: <><path d="M4 17a8 8 0 1116 0" /><path d="M12 17l4-5" /></>,
  barra_medidor: <><rect x="3" y="5" width="18" height="3.4" rx="1.7" /><rect x="3" y="5" width="12" height="3.4" rx="1.7" fill="currentColor" fillOpacity=".5" /><rect x="3" y="12" width="18" height="3.4" rx="1.7" /><rect x="3" y="12" width="7" height="3.4" rx="1.7" fill="currentColor" fillOpacity=".5" /><rect x="3" y="19" width="18" height="2" rx="1" /></>,
  estado: <><rect x="3" y="4" width="6" height="6" rx="1.5" fill="currentColor" fillOpacity=".5" /><rect x="10" y="4" width="6" height="6" rx="1.5" /><rect x="17" y="4" width="4" height="6" rx="1.5" /><rect x="3" y="12" width="6" height="6" rx="1.5" /><rect x="10" y="12" width="6" height="6" rx="1.5" fill="currentColor" fillOpacity=".5" /></>,
  tabla: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 9v11" /></>,
  mapa_calor: <><rect x="3" y="4" width="5" height="5" fill="currentColor" fillOpacity=".25" /><rect x="9.5" y="4" width="5" height="5" fill="currentColor" fillOpacity=".7" /><rect x="16" y="4" width="5" height="5" fill="currentColor" fillOpacity=".4" /><rect x="3" y="10.5" width="5" height="5" fill="currentColor" fillOpacity=".8" /><rect x="9.5" y="10.5" width="5" height="5" fill="currentColor" fillOpacity=".3" /><rect x="16" y="10.5" width="5" height="5" fill="currentColor" fillOpacity=".9" /><rect x="3" y="17" width="5" height="3" fill="currentColor" fillOpacity=".5" /></>,
  radar: <><path d="M12 3l8 6-3 10H7L4 9z" /><path d="M12 8l4 3-1.5 5h-5L8 11z" fill="currentColor" fillOpacity=".3" /></>,
  texto: <><path d="M5 6h14M5 11h14M5 16h9" /></>,
  imagen: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.6" /><path d="M3.5 18l5.5-5.5 3.5 3.5 2.5-2.5 5.5 5.5" /></>,
};

export default function IconoTipo({ tipo, tam = 22 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[tipo] || P.kpi}
    </svg>
  );
}
