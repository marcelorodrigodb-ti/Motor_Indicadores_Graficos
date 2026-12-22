// El cielo de la pantalla de entrada: más claro de día y más oscuro de noche, según la hora de este equipo.
// Todo se calcula aquí y se entrega como variables CSS (--luz, --cielo-a, …): los estilos solo las usan.

const acotar = (x) => Math.min(1, Math.max(0, x));
const suavizar = (a, b, x) => { const t = acotar((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mezclar = (noche, dia, t) => noche.map((v, i) => v + (dia[i] - v) * t);
const color = (c) => `rgb(${c.slice(0, 3).map(Math.round).join(' ')}${c.length === 4 ? ` / ${c[3].toFixed(3)}` : ''})`;

// Cuánta luz hay: 0 de noche cerrada y 1 en pleno día. Amanece entre las 5:30 y las 8:30 y anochece entre las 18:00 y las 21:00.
export const luzDelDia = (h) => suavizar(5.5, 8.5, h) * (1 - suavizar(18, 21, h));

// Colores de noche y de día; a cada hora se mezclan según la luz. Con cuatro números, el último es la transparencia.
const NOCHE = {
  cieloA: [11, 18, 36], cieloB: [27, 41, 72],
  vidrio: [34, 49, 82, 0.72], vidrioMini: [255, 255, 255, 0.05], vidrioBorde: [160, 185, 235, 0.18],
  campo: [22, 33, 58], borde: [140, 165, 215, 0.28], bordeHover: [160, 185, 235, 0.5],
  superficie2: [255, 255, 255, 0.07], hover: [255, 255, 255, 0.11],
  texto: [238, 243, 252], suave: [170, 186, 216],
  ola1: [124, 160, 226], ola2: [222, 178, 128], tinta: [150, 170, 208],
  mini1: [124, 160, 226], mini2: [222, 178, 128], mini3: [108, 192, 172], miniPista: [255, 255, 255, 0.1],
  rejilla: [255, 255, 255, 0.03],
};
const DIA = {
  cieloA: [112, 148, 196], cieloB: [205, 221, 240],
  vidrio: [44, 70, 116, 0.74], vidrioMini: [34, 58, 104, 0.42], vidrioBorde: [255, 255, 255, 0.38],
  campo: [52, 82, 134], borde: [255, 255, 255, 0.36], bordeHover: [255, 255, 255, 0.62],
  superficie2: [255, 255, 255, 0.16], hover: [255, 255, 255, 0.24],
  texto: [255, 255, 255], suave: [222, 232, 247],
  ola1: [38, 78, 152], ola2: [168, 96, 42], tinta: [36, 62, 108],
  mini1: [206, 222, 248], mini2: [250, 216, 170], mini3: [176, 232, 214], miniPista: [255, 255, 255, 0.22],
  rejilla: [255, 255, 255, 0.26],
};
const VARIABLE = {
  cieloA: '--cielo-a', cieloB: '--cielo-b', vidrio: '--vidrio', vidrioMini: '--vidrio-mini', vidrioBorde: '--vidrio-borde',
  campo: '--campo', borde: '--borde', bordeHover: '--borde-hover', superficie2: '--superficie-2', hover: '--hover',
  texto: '--texto', suave: '--suave', ola1: '--ola1', ola2: '--ola2', tinta: '--tinta',
  mini1: '--mini-1', mini2: '--mini-2', mini3: '--mini-3', miniPista: '--mini-pista', rejilla: '--rejilla',
};

const SOL_ALTO = [255, 248, 220];
const SOL_BAJO = [255, 170, 96];
const posicion = (t) => [`${((0.1 + 0.8 * t) * 100).toFixed(1)}%`, `${((0.94 - 0.82 * Math.sin(Math.PI * t)) * 100).toFixed(1)}%`];

// Variables CSS del cielo a la hora h (de 0 a 24, con decimales: 14,5 son las 14:30).
export function cieloDe(h) {
  const luz = luzDelDia(h);
  const v = { '--luz': luz.toFixed(3) };
  for (const [clave, nombre] of Object.entries(VARIABLE)) v[nombre] = color(mezclar(NOCHE[clave], DIA[clave], luz));
  // El sol sale a las 6 y se pone a las 20; la luna, a las 19 y a las 7. Brillan según la luz que hay.
  const sol = acotar((h - 6) / 14);
  const luna = acotar(((h - 19 + 24) % 24) / 12);
  [v['--sol-x'], v['--sol-y']] = posicion(sol);
  [v['--luna-x'], v['--luna-y']] = posicion(luna);
  v['--sol'] = color([...mezclar(SOL_BAJO, SOL_ALTO, Math.sin(Math.PI * sol)), 0.5 * luz]);
  v['--luna'] = color([190, 208, 255, 0.2 * (1 - luz)]);
  v['--horizonte'] = color([255, 160, 110, 0.3 * 4 * luz * (1 - luz)]); // el resplandor del amanecer y del atardecer
  return v;
}

// Hora que usa la pantalla de entrada. Con «?hora=22:30» en la dirección se ve cómo luce a esa hora (y sigue avanzando desde ahí).
export function relojDeEntrada(busqueda = '') {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(new URLSearchParams(busqueda).get('hora') || '');
  let desfase = 0;
  if (m && +m[1] < 24 && +m[2] < 60 && +(m[3] || 0) < 60) {
    const ahora = new Date();
    const pedida = new Date(ahora);
    pedida.setHours(+m[1], +m[2], +(m[3] || 0), 0);
    desfase = pedida - ahora;
  }
  return () => new Date(Date.now() + desfase);
}
