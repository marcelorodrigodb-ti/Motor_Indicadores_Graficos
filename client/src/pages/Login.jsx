import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';
import { get } from '../lib/api.js';
import Marca from '../components/Marca.jsx';
import { useVersion } from '../lib/version.js';
import { cieloDe, relojDeEntrada } from '../lib/cielo.js';

const USUARIO_GUARDADO = 'mg_usuario';
const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const saludo = (ahora) => {
  const h = ahora.getHours();
  return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
};

const Icono = ({ children, tam = 18 }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const IUsuario = () => <Icono><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></Icono>;
const ICandado = () => <Icono><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></Icono>;
const IOjo = ({ tachado }) => <Icono><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{tachado && <path d="M3 3l18 18" />}</Icono>;
const IFlecha = () => <Icono><path d="M5 12h14M13 6l6 6-6 6" /></Icono>;
const ICalendario = () => <Icono><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18M9 16l2 2 4-4" /></Icono>;
const IPantalla = ({ tam }) => <Icono tam={tam}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4M10 8.5l4 2-4 2z" /></Icono>;
const IPaneles = () => <Icono tam={22}><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="5" rx="2" /><rect x="13" y="11" width="8" height="10" rx="2" /><rect x="3" y="14" width="8" height="7" rx="2" /></Icono>;
const IOrigenes = () => <Icono tam={22}><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></Icono>;
const IAlertas = () => <Icono tam={22}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" /></Icono>;
const IEscudo = () => <Icono><path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></Icono>;

// Fondo de ondas (como una gráfica de líneas) que fluyen despacio y se levantan donde pasa el mouse.
function Constelacion() {
  const lienzo = useRef(null);
  useEffect(() => {
    const c = lienzo.current;
    const ctx = c.getContext('2d');
    let w = 0; let h = 0; let raf; let t = 0;
    const raton = { x: -9999, y: 0, fuerza: 0, objetivo: 0 };
    const mover = (e) => { const r = c.getBoundingClientRect(); raton.x = e.clientX - r.left; raton.y = e.clientY - r.top; raton.objetivo = 1; };
    const salir = () => { raton.objetivo = 0; };
    const medir = () => {
      const r = c.parentElement.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height; c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    // Cada capa: altura base (fracción del alto), amplitud, frecuencia, velocidad, opacidad.
    const capas = [
      { b: 0.86, a: 26, f: 0.0042, v: 0.5, o: 0.1 }, { b: 0.78, a: 34, f: 0.0031, v: -0.38, o: 0.1 },
      { b: 0.7, a: 30, f: 0.0052, v: 0.62, o: 0.09 }, { b: 0.62, a: 24, f: 0.0036, v: -0.5, o: 0.08 }, { b: 0.54, a: 20, f: 0.006, v: 0.42, o: 0.07 },
    ];
    const y = (k, x) => {
      const e = capas[k];
      const base = e.b * h + e.a * Math.sin(x * e.f + t * e.v) + e.a * 0.5 * Math.sin(x * e.f * 2.3 - t * e.v * 1.3);
      const dx = (x - raton.x) / 140;
      return base - raton.fuerza * (60 + k * 8) * Math.exp(-dx * dx);
    };
    const dibujar = () => {
      t += 0.016;
      raton.fuerza += (raton.objetivo - raton.fuerza) * 0.06;
      ctx.clearRect(0, 0, w, h);
      const ancho = w > 900;
      // Barras que suben y bajan, repartidas por todo el ancho.
      const nb = Math.max(14, Math.round(w / 46));
      const bw = w / nb;
      for (let i = 0; i < nb; i++) {
        const alto = (0.3 + 0.28 * Math.sin(t * 0.7 + i * 0.9) + 0.18 * Math.sin(t * 1.3 + i * 2.1)) * h * 0.42;
        const g = ctx.createLinearGradient(0, h - alto, 0, h);
        g.addColorStop(0, 'rgba(200,222,255,0.2)'); g.addColorStop(1, 'rgba(200,222,255,0.02)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect(i * bw + bw * 0.18, h - alto, bw * 0.64, alto, [6, 6, 0, 0]); ctx.fill();
      }
      if (ancho) {
        // Gráfica de líneas "en vivo" (arriba a la izquierda): la serie avanza sola.
        const gx = w * 0.05; const gy = h * 0.07; const gw = w * 0.42; const gh = h * 0.17;
        ctx.strokeStyle = 'rgba(220,235,255,0.12)'; ctx.lineWidth = 1;
        for (let k = 0; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(gx, gy + (gh * k) / 3); ctx.lineTo(gx + gw, gy + (gh * k) / 3); ctx.stroke(); }
        const dato = (x) => 0.5 + 0.22 * Math.sin((x + t * 60) * 0.035) + 0.16 * Math.sin((x + t * 60) * 0.09 + 1.3) + 0.08 * Math.sin((x + t * 60) * 0.21);
        ctx.beginPath();
        for (let x = 0; x <= gw; x += 4) (x ? ctx.lineTo(gx + x, gy + gh * (1 - dato(x))) : ctx.moveTo(gx + x, gy + gh * (1 - dato(x))));
        ctx.strokeStyle = 'rgba(230,242,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.lineTo(gx + gw, gy + gh); ctx.lineTo(gx, gy + gh); ctx.closePath();
        const ga = ctx.createLinearGradient(0, gy, 0, gy + gh); ga.addColorStop(0, 'rgba(200,222,255,0.28)'); ga.addColorStop(1, 'rgba(200,222,255,0)');
        ctx.fillStyle = ga; ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx + gw, gy + gh * (1 - dato(gw)), 4, 0, 6.2832); ctx.fill();
        // Anillo con porciones que cambian (arriba, entre la gráfica y la tarjeta).
        const cx = w * 0.5; const cy = h * 0.16; const rr = Math.min(h * 0.1, 62);
        const partes = [0.4 + 0.12 * Math.sin(t * 0.8), 0.25 + 0.08 * Math.sin(t * 1.1 + 1), 0.2 + 0.06 * Math.sin(t * 0.9 + 2)];
        partes.push(1 - partes.reduce((u, v) => u + v, 0));
        let ang = -Math.PI / 2 + t * 0.25;
        partes.forEach((pt, k) => {
          const fin = ang + pt * 6.2832 - 0.05;
          ctx.beginPath(); ctx.arc(cx, cy, rr, ang, fin); ctx.strokeStyle = `rgba(${225 - k * 14},${238 - k * 10},255,${0.85 - k * 0.2})`; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();
          ang += pt * 6.2832;
        });
        ctx.lineCap = 'butt';
      }
      capas.forEach((e, k) => {
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w + 6; x += 6) ctx.lineTo(x, y(k, x));
        ctx.lineTo(w, h); ctx.closePath();
        const g = ctx.createLinearGradient(0, e.b * h - 50, 0, h);
        g.addColorStop(0, `rgba(210,228,255,${e.o * 1.6})`); g.addColorStop(1, 'rgba(210,228,255,0)');
        ctx.fillStyle = g; ctx.fill();
        ctx.beginPath();
        for (let x = 0; x <= w + 6; x += 6) (x ? ctx.lineTo(x, y(k, x)) : ctx.moveTo(x, y(k, x)));
        ctx.strokeStyle = `rgba(225,238,255,${0.16 + e.o})`; ctx.lineWidth = k === 0 ? 2 : 1.2; ctx.stroke();
      });
      // Puntos sobre la línea principal, como los datos de una gráfica.
      ctx.fillStyle = 'rgba(235,244,255,0.85)';
      for (let x = 60; x < w; x += 140) { ctx.beginPath(); ctx.arc(x, y(0, x), 3, 0, 6.2832); ctx.fill(); }
      if (!sinMovimiento()) raf = requestAnimationFrame(dibujar);
    };
    medir(); dibujar();
    window.addEventListener('resize', medir);
    window.addEventListener('mousemove', mover);
    document.addEventListener('mouseleave', salir);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', medir); window.removeEventListener('mousemove', mover); document.removeEventListener('mouseleave', salir); };
  }, []);
  return <canvas ref={lienzo} className="constelacion" aria-hidden="true" />;
}

const SECCIONES = [
  { clave: 'paneles', nombre: 'Paneles', Icono: IPaneles, texto: 'Tableros con gráficos, indicadores y tablas que se actualizan solos con tus datos.' },
  { clave: 'presentaciones', nombre: 'Presentaciones', Icono: IPantalla, texto: 'Paneles que rotan en pantallas y televisores, con enlace público o con contraseña.' },
  { clave: 'origenes', nombre: 'Orígenes', Icono: IOrigenes, texto: 'Conecta bases de datos y archivos, arma consultas y reutilízalas en cada panel.' },
  { clave: 'alertas', nombre: 'Alertas', Icono: IAlertas, texto: 'Avisos cuando un indicador sale de su rango, para actuar a tiempo.' },
];

// Presentación a la izquierda del login: título y secciones del sistema (cambian solas cada pocos segundos).
function Presentacion() {
  const [i, setI] = useState(0);
  const [fijo, setFijo] = useState(false);
  useEffect(() => {
    if (fijo || sinMovimiento()) return undefined;
    const id = setInterval(() => setI((n) => (n + 1) % SECCIONES.length), 4500);
    return () => clearInterval(id);
  }, [fijo]);
  const act = SECCIONES[i];
  return (
    <section className="login-izq">
      <h2>Motor Gráfico</h2>
      <div className="login-secciones" role="tablist" aria-label="Qué puedes hacer">
        {SECCIONES.map((x, k) => (
          <button key={x.clave} type="button" role="tab" aria-selected={k === i} className={k === i ? 'activa' : ''} onClick={() => { setI(k); setFijo(true); }}>
            <x.Icono /> {x.nombre}
          </button>
        ))}
      </div>
      <div className="login-seccion-texto" key={act.clave}>
        <h3><act.Icono /> {act.nombre}</h3>
        <p>{act.texto}</p>
      </div>
    </section>
  );
}

// Curva suave que pasa por los puntos (Catmull-Rom convertida a Bézier).
function suave(pts) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

// Activa una transición después de montar (para que los gráficos «crezcan» al aparecer).
function useMontado() {
  const [m, setM] = useState(sinMovimiento());
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setM(true))); return () => cancelAnimationFrame(id); }, []);
  return m;
}

const Cabecera = ({ titulo, valor }) => (
  <div className="mini-cab"><span className="mini-puntos"><i /><i /><i /></span><span className="mini-titulo">{titulo}</span>{valor && <b>{valor}</b>}</div>
);

const SERIE = [30, 44, 38, 58, 50, 66, 60, 74, 54, 68, 78, 62, 84, 76];
function MiniArea() {
  const [i, setI] = useState(null);
  const pts = SERIE.map((v, k) => [(k * 200) / (SERIE.length - 1), 74 - v * 0.7]);
  const linea = suave(pts);
  const alMover = (e) => { const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(SERIE.length - 1, Math.round(((e.clientX - r.left) / r.width) * (SERIE.length - 1))))); };
  return (
    <div className="mini" onMouseMove={alMover} onMouseLeave={() => setI(null)}>
      <Cabecera titulo="Producción por hora" valor={i === null ? null : `${(SERIE[i] * 41).toLocaleString('es-CL')} kg`} />
      <svg viewBox="0 0 200 80" preserveAspectRatio="none" className="mini-svg">
        <defs><linearGradient id="g-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="mini-area-a" stopOpacity="0.4" /><stop offset="1" className="mini-area-b" stopOpacity="0" /></linearGradient></defs>
        <path d={`${linea} L200 80 L0 80 Z`} fill="url(#g-area)" className="mini-relleno" />
        <path d={linea} pathLength="1" className="mini-trazo" />
        {i !== null && <><line x1={pts[i][0]} x2={pts[i][0]} y1="0" y2="80" className="mini-guia" /><circle cx={pts[i][0]} cy={pts[i][1]} r="3.2" className="mini-punto" /></>}
      </svg>
    </div>
  );
}

const BARRAS = [34, 22, 14, 52, 30, 26, 44, 40, 12, 38];
function MiniBarras() {
  const [a, setA] = useState(null);
  return (
    <div className="mini">
      <Cabecera titulo="Recepciones" valor={a === null ? null : `${BARRAS[a] * 12} bins`} />
      <div className="mini-barras" onMouseLeave={() => setA(null)}>
        {BARRAS.map((v, k) => <i key={k} className={a === k ? 'activa' : ''} style={{ '--h': `${v * 1.7}%`, '--k': k }} onMouseEnter={() => setA(k)} />)}
      </div>
    </div>
  );
}

const PARTES = [{ n: 'Fruta', v: 47, c: 'var(--mini-1)' }, { n: 'Gestión', v: 31, c: 'var(--mini-2)' }, { n: 'Almacén', v: 22, c: 'var(--mini-3)' }];
function MiniAnillo() {
  const montado = useMontado();
  const [a, setA] = useState(null);
  const R = 34;
  const C = 2 * Math.PI * R;
  let acumulado = 0;
  return (
    <div className="mini">
      <Cabecera titulo="Por servicio" />
      <div className="mini-anillo">
        <svg viewBox="0 0 100 100" onMouseLeave={() => setA(null)}>
          {PARTES.map((p, k) => {
            const largo = (p.v / 100) * C;
            const inicio = acumulado;
            acumulado += largo;
            return (
              <circle key={p.n} cx="50" cy="50" r={R} fill="none" strokeWidth={a === k ? 15 : 11}
                strokeDasharray={`${montado ? Math.max(largo - 3, 0) : 0} ${C}`} strokeDashoffset={-inicio} transform="rotate(-90 50 50)"
                className="mini-seg" style={{ stroke: p.c, transitionDelay: `${k * 150}ms` }} onMouseEnter={() => setA(k)} />
            );
          })}
        </svg>
        <div className="mini-anillo-centro"><b>{a === null ? '100%' : `${PARTES[a].v}%`}</b><span>{a === null ? 'Total' : PARTES[a].n}</span></div>
      </div>
    </div>
  );
}

function MiniMedidor() {
  const montado = useMontado();
  const [v, setV] = useState(72);
  return (
    <button type="button" className="mini mini-boton" onClick={() => setV(30 + Math.round(Math.random() * 65))} title="Haz clic para cambiar el valor" tabIndex={-1}>
      <Cabecera titulo="Avance de lote" />
      <div className="mini-medidor">
        <svg viewBox="0 0 100 56">
          <path d="M10 50 A40 40 0 0 1 90 50" pathLength="100" className="mini-pista" />
          <path d="M10 50 A40 40 0 0 1 90 50" pathLength="100" className="mini-avance" strokeDasharray={`${montado ? v : 0} 100`} />
        </svg>
        <b>{v}%</b>
      </div>
    </button>
  );
}

function Tarjetas() {
  return (
    <div className="escena-tarjetas" aria-hidden="true">
      <MiniArea /><MiniBarras /><MiniAnillo /><MiniMedidor />
    </div>
  );
}

// Olas del fondo: dos series, «Producción» (arriba) y «Despacho» (abajo), con su indicador de siempre. Ese indicador ahora se mueve
// con el reloj: en la de arriba avanza a lo largo del día (de 0 a 24 h) y en la de abajo a lo largo de la hora (de 0 a 60 min), y lo ya
// transcurrido va más vivo. No escribe la hora, solo se desplaza. Al mover el ratón aparece además la guía, que lee ambas series.
const N = 140;
const S1 = Array.from({ length: N }, (_, i) => 0.52 + 0.17 * Math.sin(i / 15) + 0.07 * Math.sin(i / 5 + 1));
const S2 = Array.from({ length: N }, (_, i) => 0.3 + 0.13 * Math.sin(i / 11 + 2) + 0.05 * Math.sin(i / 4));
const trazoOla = (s) => s.map((v, i) => `${i ? 'L' : 'M'}${((i * 1000) / (N - 1)).toFixed(1)} ${(200 * (1 - v)).toFixed(1)}`).join(' ');
const valorEn = (s, f) => { const x = f * (N - 1); const i = Math.min(Math.floor(x), N - 2); return s[i] + (s[i + 1] - s[i]) * (x - i); };
const cifra = (s, f) => Math.round(valorEn(s, f) * 2600).toLocaleString('es-CL');

const MARCAS_HORA = Array.from({ length: 25 }, (_, i) => ({ f: i / 24, larga: i % 6 === 0 })); // una por hora
const MARCAS_MIN = Array.from({ length: 13 }, (_, i) => ({ f: i / 12, larga: i % 3 === 0 })); // una cada 5 minutos

const Marcas = ({ s, marcas, clase }) => (
  <g className={clase}>
    {marcas.map(({ f, larga }) => {
      const y = 200 * (1 - valorEn(s, f));
      const r = larga ? 9 : 5;
      return <line key={f} className="ola-marca" x1={f * 1000} x2={f * 1000} y1={y - r} y2={y + r} />;
    })}
  </g>
);

function Olas({ referencia }) {
  const p1 = trazoOla(S1);
  const p2 = trazoOla(S2);
  return (
    <div className="olas" ref={referencia} aria-hidden="true">
      <svg viewBox="0 0 1000 200" preserveAspectRatio="none">
        <defs>
          <linearGradient id="g-o1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="ola-area-1" stopOpacity="0.2" /><stop offset="1" className="ola-area-1" stopOpacity="0" /></linearGradient>
          <linearGradient id="g-o2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="ola-area-2" stopOpacity="0.17" /><stop offset="1" className="ola-area-2" stopOpacity="0" /></linearGradient>
          <clipPath id="c-o1"><rect x="0" y="-30" width="0" height="270" /></clipPath>
          <clipPath id="c-o2"><rect x="0" y="-30" width="0" height="270" /></clipPath>
        </defs>
        <path d={`${p2} L1000 200 L0 200 Z`} fill="url(#g-o2)" />
        <path d={`${p1} L1000 200 L0 200 Z`} fill="url(#g-o1)" />
        <Marcas s={S2} marcas={MARCAS_MIN} clase="ola-marcas-2" />
        <Marcas s={S1} marcas={MARCAS_HORA} clase="ola-marcas-1" />
        <path d={p2} pathLength="1" className="ola-linea ola-2 ola-base" vectorEffect="non-scaling-stroke" />
        <path d={p1} pathLength="1" className="ola-linea ola-1 ola-base" vectorEffect="non-scaling-stroke" />
        <path d={p2} pathLength="1" className="ola-linea ola-2 ola-hecho" vectorEffect="non-scaling-stroke" clipPath="url(#c-o2)" />
        <path d={p1} pathLength="1" className="ola-linea ola-1 ola-hecho" vectorEffect="non-scaling-stroke" clipPath="url(#c-o1)" />
      </svg>
      <div className="ola-guia" />
      <i className="ola-punto ola-punto-1" /><i className="ola-punto ola-punto-2" />
      <div className="ola-etiqueta"><span><i />Producción <b data-v="1" /></span><span><i />Despacho <b data-v="2" /></span></div>
      <i className="ola-hilo ola-hilo-1" /><i className="ola-hilo ola-hilo-2" />
      <i className="ola-ahora ola-ahora-1" /><i className="ola-ahora ola-ahora-2" />
      <span className="ola-dato ola-dato-1"><i />Producción <b /></span>
      <span className="ola-dato ola-dato-2"><i />Despacho <b /></span>
    </div>
  );
}

// Cada dato va junto a su punto: el de arriba, sobre la ola; el de abajo, bajo ella. Si ahí lo taparía la tarjeta del acceso, se baja
// hasta justo debajo de la tarjeta; y si chocan entre sí, se separan.
function colocarDatos(escena, olas, datos, fracciones) {
  const caja = olas.getBoundingClientRect();
  const tarjeta = escena.querySelector('.login-tarjeta')?.getBoundingClientRect();
  const puestos = [];
  [S1, S2].forEach((serie, i) => {
    const dato = datos[i];
    const ancho = dato.offsetWidth;
    const alto = dato.offsetHeight;
    const x = Math.min(Math.max(fracciones[i] * caja.width, ancho / 2 + 8), Math.max(caja.width - ancho / 2 - 8, ancho / 2 + 8));
    const y = (1 - valorEn(serie, fracciones[i])) * caja.height;
    let arriba = i === 0 ? y - alto - 14 : y + 14;
    const tapado = tarjeta && x + ancho / 2 > tarjeta.left - caja.left && x - ancho / 2 < tarjeta.right - caja.left
      && arriba + alto > tarjeta.top - caja.top && arriba < tarjeta.bottom - caja.top;
    if (tapado) arriba = tarjeta.bottom - caja.top + 10;
    for (const o of puestos) if (Math.abs(o.x - x) < (o.ancho + ancho) / 2 + 6 && Math.abs(o.arriba - arriba) < alto + 4) arriba = o.arriba + alto + 6;
    puestos.push({ x, ancho, arriba });
    dato.style.left = `${x}px`;
    dato.style.top = `${arriba}px`;
    dato.style.visibility = caja.top + arriba + alto > window.innerHeight - 6 ? 'hidden' : 'visible'; // sin sitio (pantallas muy bajas): se omite
  });
}

const Escena = memo(function Escena({ escenaRef, olasRef, reloj }) {
  // El cielo y los indicadores de las olas siguen la hora de este equipo: se actualizan solos cada segundo, sin volver a dibujar la página.
  useLayoutEffect(() => {
    // En esta fase el div de la escena (el padre) aún no tiene su referencia: se llega a él desde las olas.
    const olas = olasRef.current;
    const escena = escenaRef.current || olas?.closest('.escena');
    if (!escena || !olas) return undefined;
    const recortes = [olas.querySelector('#c-o1 rect'), olas.querySelector('#c-o2 rect')];
    const datos = [olas.querySelector('.ola-dato-1'), olas.querySelector('.ola-dato-2')];
    const cifras = datos.map((d) => d.querySelector('b'));
    const puestas = {};
    const actualizar = () => {
      const ahora = reloj();
      const horas = ahora.getHours();
      const minutos = ahora.getMinutes();
      const segundos = ahora.getSeconds();
      for (const [nombre, valor] of Object.entries(cieloDe(horas + minutos / 60 + segundos / 3600))) {
        if (puestas[nombre] !== valor) { puestas[nombre] = valor; escena.style.setProperty(nombre, valor); }
      }
      const fracciones = [(horas + minutos / 60 + segundos / 3600) / 24, (minutos + segundos / 60) / 60];
      [S1, S2].forEach((serie, i) => {
        const f = fracciones[i];
        recortes[i].setAttribute('width', (f * 1000).toFixed(1));
        olas.style.setProperty(`--ax${i + 1}`, f.toFixed(4));
        olas.style.setProperty(`--ay${i + 1}`, ((1 - valorEn(serie, f)) * 100).toFixed(2));
        const texto = cifra(serie, f);
        if (cifras[i].textContent !== texto) cifras[i].textContent = texto;
      });
      colocarDatos(escena, olas, datos, fracciones);
    };
    actualizar();
    const id = setInterval(actualizar, 1000);
    window.addEventListener('resize', actualizar);
    return () => { clearInterval(id); window.removeEventListener('resize', actualizar); };
  }, [escenaRef, olasRef, reloj]);

  // La guía de las olas sigue al ratón y se apaga sola cuando lo dejas quieto.
  useEffect(() => {
    const olas = olasRef.current;
    if (!olas) return undefined;
    const e1 = olas.querySelector('[data-v="1"]');
    const e2 = olas.querySelector('[data-v="2"]');
    const situar = (f) => {
      const y1 = (1 - valorEn(S1, f)) * 100;
      const y2 = (1 - valorEn(S2, f)) * 100;
      olas.style.setProperty('--fx', f.toFixed(4));
      olas.style.setProperty('--y1', y1.toFixed(2));
      olas.style.setProperty('--y2', y2.toFixed(2));
      olas.style.setProperty('--yt', Math.min(y1, y2).toFixed(2));
      e1.textContent = cifra(S1, f);
      e2.textContent = cifra(S2, f);
    };
    situar(0.5);
    if (sinMovimiento()) return undefined;
    let reposo;
    const alMover = (ev) => {
      situar(Math.min(Math.max(ev.clientX / window.innerWidth, 0), 1));
      olas.classList.add('activa');
      clearTimeout(reposo);
      reposo = setTimeout(() => olas.classList.remove('activa'), 2600);
    };
    window.addEventListener('mousemove', alMover);
    return () => { window.removeEventListener('mousemove', alMover); clearTimeout(reposo); };
  }, [olasRef]);

  return (
    <>
      <Olas referencia={olasRef} />
      <Tarjetas />
    </>
  );
});

export default function Login() {
  const version = useVersion();
  const { usuario, cargando, entrar } = useAuth();
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const guardado = localStorage.getItem(USUARIO_GUARDADO) || '';
  const [nombre, setNombre] = useState(guardado);
  const [clave, setClave] = useState('');
  const [ver, setVer] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);
  const [recordar, setRecordar] = useState(false);
  const [ayuda, setAyuda] = useState(false);
  const [seguridad, setSeguridad] = useState(false);
  const [error, setError] = useState('');
  const [sacudir, setSacudir] = useState(0); // cambia en cada error para repetir la animación
  const [enviando, setEnviando] = useState(false);
  const [bienvenida, setBienvenida] = useState(null); // nombre, mientras se muestra la animación de entrada
  const [hayPantallas, setHayPantallas] = useState(false);
  const campoClave = useRef(null);
  const campoUsuario = useRef(null);
  const escenaRef = useRef(null);
  const olasRef = useRef(null);
  const reloj = useMemo(() => relojDeEntrada(ubicacion.search), [ubicacion.search]); // la hora de esta pantalla (con ?hora=22:30 se ve a otra hora)

  // El cursor empieza donde falta algo: la contraseña si el usuario ya está recordado. Tras un error vuelve a la contraseña.
  useEffect(() => { (guardado ? campoClave : campoUsuario).current?.focus(); }, [guardado]);
  useEffect(() => { if (sacudir) campoClave.current?.focus(); }, [sacudir]);
  // El botón de pantallas públicas solo aparece si hay alguna publicada.
  useEffect(() => { get('/publico').then((r) => setHayPantallas(r.presentaciones.length > 0)).catch(() => {}); }, []);

  const destino = ubicacion.state?.desde || '/';
  if (!cargando && usuario && !enviando && !bienvenida) return <Navigate to={destino} replace />;

  async function enviar(e) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await entrar(nombre.trim(), clave, recordar);
      if (recordar) localStorage.setItem(USUARIO_GUARDADO, nombre.trim()); else localStorage.removeItem(USUARIO_GUARDADO);
      setBienvenida(nombre.trim());
      setTimeout(() => navegar(destino, { replace: true }), sinMovimiento() ? 0 : 1200);
    } catch (err) {
      setError(err.message);
      setSacudir((n) => n + 1);
      setClave('');
      setEnviando(false);
    }
  }

  // Detecta Bloq Mayús al escribir la contraseña.
  const alTeclear = (e) => setMayusculas(!!e.getModifierState?.('CapsLock'));

  return (
    <div ref={escenaRef} className={`escena tema-oscuro${bienvenida ? ' escena-saliendo' : ''}${error ? ' escena-alerta' : ''}`}>
      <Escena escenaRef={escenaRef} olasRef={olasRef} reloj={reloj} />
      <Constelacion />

      <main className="escena-centro escena-dividida">
        <Presentacion />
        <div className="login-envoltorio">

          {bienvenida ? (
            <div className="login login-tarjeta bienvenida" role="status">
              <svg width="72" height="72" viewBox="0 0 52 52" aria-hidden="true"><circle className="bv-circulo" cx="26" cy="26" r="24" fill="none" strokeWidth="3" /><path className="bv-visto" fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" d="M14 27l8 8 16-17" /></svg>
              <h1>¡{saludo(reloj())}, {bienvenida}!</h1>
              <p className="ayuda">Preparando tus paneles…</p>
            </div>
          ) : (
            <form key={sacudir} className={`login login-tarjeta${sacudir ? ' login-error' : ''}`} onSubmit={enviar}>
              <div className="login-cabecera">
                <span className="login-avatar"><IUsuario /></span>
                <small className="login-saludo">{saludo(reloj())}</small>
                <h1>{guardado ? `Hola, ${guardado}` : 'Iniciar sesión'}</h1>
                <p className="ayuda">Ingresa con tu usuario y contraseña</p>
              </div>
              {ubicacion.state?.vencida && <div className="aviso">La sesión terminó. Vuelve a entrar.</div>}
              {error && <div className="error" role="alert">{error}</div>}

              <div className={`flotante con-icono${nombre ? ' lleno' : ''}`}>
                <span className="campo-icono"><IUsuario /></span>
                <input ref={campoUsuario} id="lg-usuario" placeholder=" " value={nombre} onChange={(e) => setNombre(e.target.value)}
                  autoComplete="username" autoCapitalize="none" spellCheck={false} required />
                <label htmlFor="lg-usuario">Usuario</label>
              </div>
              <div className={`flotante con-icono${clave ? ' lleno' : ''}`}>
                <span className="campo-icono"><ICandado /></span>
                <input ref={campoClave} id="lg-clave" placeholder=" " type={ver ? 'text' : 'password'} value={clave} onChange={(e) => setClave(e.target.value)}
                  onKeyDown={alTeclear} onKeyUp={alTeclear} onBlur={() => setMayusculas(false)} autoComplete="current-password" required />
                <label htmlFor="lg-clave">Contraseña</label>
                <button type="button" className="ojo" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={ver}>
                  <IOjo tachado={ver} />
                </button>
              </div>
              {mayusculas && <div className="ayuda mayusculas" role="status">⇪ Bloq Mayús está activado</div>}

              <div className="login-opciones">
                <label className="interruptor" title="Mantiene tu sesión abierta 30 días y recuerda tu usuario en este equipo">
                  <input type="checkbox" role="switch" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} />
                  <span className="interruptor-pista" aria-hidden="true" />
                  <span className="interruptor-texto"><ICalendario /> Recordarme 30 días en este equipo</span>
                </label>
              </div>

              <button className="btn btn-primario btn-entrar" disabled={enviando || !nombre || !clave}>
                {enviando ? <><span className="rueda" aria-hidden="true" /> Entrando…</> : <>Ingresar <span className="flecha-boton"><IFlecha /></span></>}
              </button>

              {hayPantallas && (
                <>
                  <div className="login-divisor"><span>o</span></div>
                  <Link to="/p" className="btn btn-secundario btn-publico"><IPantalla tam={18} /> Ver pantallas públicas</Link>
                </>
              )}

              <button type="button" className="enlace-ayuda" onClick={() => setAyuda(!ayuda)} aria-expanded={ayuda}>¿No puedes ingresar?</button>
              {ayuda && (
                <div className="ayuda-caja">
                  Pide a un administrador que restablezca tu contraseña en <strong>Usuarios → Contraseña</strong>. Te dará una provisional y la aplicación te pedirá elegir una propia al entrar.
                </div>
              )}
            </form>
          )}
        </div>
      </main>
      {version?.version && <p className="login-version">{version.nombre} <b>v{version.version}</b></p>}

      <div className="flotante-seguridad">
        {seguridad && (
          <div className="seguridad-caja" role="dialog" aria-label="Cómo se protege tu acceso">
            <strong>Tu acceso está protegido</strong>
            <ul>
              <li>La contraseña se guarda con cifrado de un solo sentido (scrypt).</li>
              <li>Tras 10 intentos fallidos se bloquea el acceso por 15 minutos.</li>
              <li>La sesión va en una cookie que el navegador no deja leer a las páginas.</li>
            </ul>
          </div>
        )}
        <button type="button" className="icono-redondo" onClick={() => setSeguridad(!seguridad)} aria-expanded={seguridad} title="Seguridad del acceso" aria-label="Seguridad del acceso"><IEscudo /></button>
      </div>
    </div>
  );
}
