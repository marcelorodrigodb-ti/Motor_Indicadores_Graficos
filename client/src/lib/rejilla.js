// Geometría de la rejilla de 12 columnas. Cada elemento es { id, x, y, w, h } en celdas.
export const COLUMNAS = 12;
export const FILA = 56; // alto de una celda, en píxeles
export const HUECO = 14; // separación entre celdas, en píxeles
export const MIN_W = 2;
export const MIN_H = 2;

export const choca = (a, b) => a.id !== b.id && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const entre = (v, min, max) => Math.min(Math.max(v, min), max);

// Deja la rejilla sin solapes: el elemento «fijoId» (el que se está moviendo) conserva su lugar, los demás se
// empujan hacia abajo si chocan y luego suben todo lo posible. Devuelve una lista nueva con el mismo orden.
export function acomodar(items, fijoId) {
  const lista = items.map((i) => ({ ...i, x: entre(i.x, 0, COLUMNAS - i.w) }));
  const fijo = lista.find((i) => i.id === fijoId);
  const resto = lista.filter((i) => i.id !== fijoId).sort((a, b) => a.y - b.y || a.x - b.x);
  const puestos = fijo ? [fijo] : [];
  for (const it of resto) {
    let choque;
    while ((choque = puestos.find((o) => choca(it, o)))) it.y = choque.y + choque.h;
    while (it.y > 0 && !puestos.some((o) => choca({ ...it, y: it.y - 1 }, o))) it.y -= 1;
    puestos.push(it);
  }
  return lista;
}

// Primer lugar libre para un widget nuevo de w × h: al final de lo que ya hay.
export function lugarLibre(items, w, h) {
  const fondo = items.reduce((m, i) => Math.max(m, i.y + i.h), 0);
  for (let y = 0; y <= fondo; y++) {
    for (let x = 0; x + w <= COLUMNAS; x++) {
      if (!items.some((o) => choca({ id: '', x, y, w, h }, o))) return { x, y };
    }
  }
  return { x: 0, y: fondo };
}

// Cálculo de movimiento y cambio de tamaño a partir del desplazamiento del puntero en píxeles.
export function medidas(anchoCaja) {
  const columna = (anchoCaja - HUECO * (COLUMNAS - 1)) / COLUMNAS;
  return { pasoX: columna + HUECO, pasoY: FILA + HUECO };
}

export function mover(base, dx, dy, { pasoX, pasoY }) {
  return {
    x: entre(Math.round((base.x * pasoX + dx) / pasoX), 0, COLUMNAS - base.w),
    y: Math.max(0, Math.round((base.y * pasoY + dy) / pasoY)),
  };
}

export function redimensionar(base, dx, dy, { pasoX, pasoY }) {
  return {
    w: entre(base.w + Math.round(dx / pasoX), MIN_W, COLUMNAS - base.x),
    h: Math.max(MIN_H, base.h + Math.round(dy / pasoY)),
  };
}
