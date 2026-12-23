// Esquema de un tablero: dibuja cada widget de la primera pestaña en su lugar de la rejilla, con un icono según su tipo.
// No usa datos reales, así que es instantáneo y nunca muestra información del negocio.
const COL = 2.5; // ancho de una columna de la rejilla (48), en unidades del dibujo
const FILA = 1.8; // alto de una fila
const MARGEN = 2;

const COLORES = { barras: '#4d9dff', lineas: '#2ee6a6', area: '#2ee6a6', anillo: '#ffb84d', medidor: '#ffb84d', tabla: '#8ea2c9', kpi: '#b794ff', imagen: '#4fd1ff' };

// Los tipos nuevos se dibujan con el glifo del tipo más parecido.
const PARECIDO = { barras_h: 'barras', histograma: 'barras', tiempo: 'lineas', dispersion: 'lineas', torta: 'anillo', embudo: 'barras', arbol: 'tabla', barra_medidor: 'tabla', mapa_calor: 'tabla', radar: 'anillo', estado: 'tabla', indicador: 'kpi', kpis: 'kpi', texto: 'tabla', imagen: 'imagen', apilado: 'barras', combinado: 'barras', cascada: 'barras', velas: 'barras', burbujas: 'lineas', sankey: 'tabla', podio: 'tabla', velocimetro: 'medidor', sparkline: 'kpi', reloj: 'kpi' };

function Glifo({ tipo: tipoReal, w, h, color }) {
  const tipo = PARECIDO[tipoReal] || tipoReal;
  const p = Math.min(w, h) * 0.18;
  const x0 = p, y0 = p, ancho = w - 2 * p, alto = h - 2 * p;
  const base = { fill: color, opacity: 0.9 };
  switch (tipo) {
    case 'barras': {
      const alturas = [0.5, 0.8, 0.35, 0.95, 0.6];
      const n = Math.max(3, Math.min(5, Math.floor(ancho / 9)));
      const bw = ancho / (n * 1.6);
      return alturas.slice(0, n).map((a, i) => <rect key={i} x={x0 + i * (ancho / n) + bw * 0.3} y={y0 + alto * (1 - a)} width={bw} height={alto * a} rx="1" {...base} />);
    }
    case 'lineas':
    case 'area': {
      const ys = [0.7, 0.45, 0.6, 0.25, 0.4, 0.15];
      const pts = ys.map((y, i) => `${x0 + (ancho * i) / (ys.length - 1)},${y0 + alto * y}`).join(' ');
      return (
        <>
          {tipo === 'area' && <polygon points={`${x0},${y0 + alto} ${pts} ${x0 + ancho},${y0 + alto}`} fill={color} opacity="0.3" />}
          <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
        </>
      );
    }
    case 'anillo': {
      const r = Math.min(ancho, alto) / 2.2;
      const c = 2 * Math.PI * r;
      return (
        <g transform={`translate(${w / 2} ${h / 2}) rotate(-90)`} fill="none" strokeWidth={Math.max(2, r / 2.4)}>
          <circle r={r} stroke={color} opacity="0.25" />
          <circle r={r} stroke={color} strokeDasharray={`${c * 0.65} ${c}`} />
        </g>
      );
    }
    case 'medidor': {
      const r = Math.min(ancho / 2, alto * 0.85);
      const cx = w / 2, cy = y0 + alto * 0.85;
      const arco = (f) => `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r * Math.cos(Math.PI * (1 - f))} ${cy - r * Math.sin(Math.PI * f)}`;
      return (
        <g fill="none" strokeWidth={Math.max(2, r / 3)} strokeLinecap="round">
          <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} stroke={color} opacity="0.25" />
          <path d={arco(0.7)} stroke={color} />
        </g>
      );
    }
    case 'imagen': {
      const base = y0 + alto;
      return (
        <>
          <circle cx={x0 + ancho * 0.28} cy={y0 + alto * 0.3} r={Math.max(1.6, Math.min(ancho, alto) * 0.1)} fill={color} opacity="0.85" />
          <polygon points={`${x0},${base} ${x0 + ancho * 0.38},${y0 + alto * 0.45} ${x0 + ancho * 0.62},${y0 + alto * 0.72} ${x0 + ancho * 0.76},${y0 + alto * 0.58} ${x0 + ancho},${base}`} fill={color} opacity="0.5" />
        </>
      );
    }
    case 'tabla': {
      const filas = Math.max(2, Math.min(5, Math.floor(alto / 6)));
      return Array.from({ length: filas }, (_, i) => <rect key={i} x={x0} y={y0 + (alto / filas) * i} width={ancho} height={Math.max(1.4, alto / filas / 2.4)} rx="0.8" {...base} opacity={i === 0 ? 0.9 : 0.4} />);
    }
    default: // kpi
      return (
        <>
          <rect x={w / 2 - ancho * 0.3} y={h / 2 - alto * 0.22} width={ancho * 0.6} height={alto * 0.3} rx="1.5" {...base} />
          <rect x={w / 2 - ancho * 0.18} y={h / 2 + alto * 0.18} width={ancho * 0.36} height={Math.max(1.2, alto * 0.1)} rx="1" fill={color} opacity="0.4" />
        </>
      );
  }
}

export default function Miniatura({ bloques, titulo }) {
  if (!bloques?.length) return <div className="miniatura miniatura-vacia" role="img" aria-label={`${titulo}: panel vacío`}>Panel vacío</div>;
  const filas = Math.max(...bloques.map((b) => b.y + b.h));
  const ancho = 48 * COL + 2 * MARGEN;
  const alto = filas * FILA + 2 * MARGEN;
  return (
    <div className="miniatura" role="img" aria-label={`${titulo}: ${bloques.length} ${bloques.length === 1 ? 'widget' : 'widgets'}`}>
      <svg viewBox={`0 0 ${ancho} ${Math.max(alto, 50)}`} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        {bloques.map((b, i) => {
          const w = b.w * COL - 2, h = b.h * FILA - 2;
          const color = COLORES[b.tipo] || COLORES.kpi;
          return (
            <g key={i} transform={`translate(${MARGEN + b.x * COL + 1} ${MARGEN + b.y * FILA + 1})`}>
              <rect width={w} height={h} rx="3" className="mini-bloque" />
              <Glifo tipo={b.tipo} w={w} h={h} color={color} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
