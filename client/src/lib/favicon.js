// Icono de la pestaña: las mismas barras del logo, ondulando. Se dibuja en un canvas y se cambia el icono ~8 veces por segundo.
const ALTOS = [0.38, 0.62, 1, 0.76, 0.46];

function dibujar(ctx, t) {
  const N = 64;
  ctx.clearRect(0, 0, N, N);
  const ancho = 9.6, hueco = 3.2, total = ALTOS.length * ancho + (ALTOS.length - 1) * hueco, x0 = (N - total) / 2, base = N - 6, alto = N - 12;
  const g = ctx.createLinearGradient(0, 6, 0, base);
  g.addColorStop(0, '#ffb25e'); g.addColorStop(1, '#ff5d73');
  ctx.fillStyle = g;
  ALTOS.forEach((h, i) => {
    const escala = t === null ? 1 : 0.8 + 0.2 * Math.cos(t / 1100 * 2 * Math.PI - i * 0.9); // misma ondulación del logo
    const alto_i = Math.max(ancho, alto * h * escala);
    ctx.beginPath();
    ctx.roundRect(x0 + i * (ancho + hueco), base - alto_i, ancho, alto_i, ancho / 2);
    ctx.fill();
  });
}

export function iniciarFavicon() {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 64;
  const ctx = lienzo.getContext('2d');
  if (!ctx || !ctx.roundRect) return;
  let enlace = document.querySelector('link[rel~="icon"]');
  if (!enlace) { enlace = document.createElement('link'); enlace.rel = 'icon'; document.head.appendChild(enlace); }
  enlace.type = 'image/png';
  const poner = (t) => { dibujar(ctx, t); enlace.href = lienzo.toDataURL('image/png'); };
  poner(null);
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  setInterval(() => poner(performance.now()), 125);
}
