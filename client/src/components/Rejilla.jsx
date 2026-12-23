import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { acomodar, medidas, mover, redimensionar } from '../lib/rejilla.js';

const esMovil = () => window.matchMedia('(max-width: 900px)').matches;

// Rejilla de 12 columnas. En modo edición, las tarjetas se arrastran por su título y se cambian de tamaño
// desde la esquina; las demás se acomodan solas. Sin edición, solo coloca cada tarjeta en su lugar.
//   widgets:  [{ id, pos: {x,y,w,h}, ... }]    onCambio(posiciones): { id: {x,y,w,h} } al soltar
//   dibujar(widget): contenido de la tarjeta
export default function Rejilla({ widgets, editando, onCambio, dibujar }) {
  const caja = useRef(null);
  const [vista, setVista] = useState(null); // posiciones provisionales mientras se arrastra
  const [activo, setActivo] = useState(null); // { id, modo, ox, oy } para que la tarjeta siga al puntero
  const interaccion = useRef(null);

  const items = useMemo(() => widgets.map((w) => ({ id: w.id, ...w.pos })), [widgets]);
  const posiciones = useMemo(() => vista || Object.fromEntries(items.map((i) => [i.id, i])), [vista, items]);

  // Orden de lectura (también el de la vista en pantallas angostas).
  const ordenados = useMemo(
    () => [...widgets].sort((a, b) => posiciones[a.id].y - posiciones[b.id].y || posiciones[a.id].x - posiciones[b.id].x),
    [widgets, posiciones],
  );
  const fondo = Math.max(0, ...Object.values(posiciones).map((p) => p.y + p.h));

  const terminar = useCallback((confirmar) => {
    const i = interaccion.current;
    if (!i) return;
    window.removeEventListener('pointermove', i.alMover);
    window.removeEventListener('pointerup', i.alSoltar);
    window.removeEventListener('pointercancel', i.alCancelar);
    document.body.classList.remove('arrastrando');
    interaccion.current = null;
    if (confirmar && i.resultado) {
      const cambio = Object.fromEntries(i.resultado.map(({ id, x, y, w, h }) => [id, { x, y, w, h }]));
      const hayCambio = items.some((it) => { const n = cambio[it.id]; return n && (n.x !== it.x || n.y !== it.y || n.w !== it.w || n.h !== it.h); });
      if (hayCambio) onCambio(cambio);
    }
    setVista(null);
    setActivo(null);
  }, [items, onCambio]);

  // Si el componente desaparece a mitad de un arrastre, se sueltan los escuchas.
  const terminarRef = useRef(terminar);
  terminarRef.current = terminar;
  useEffect(() => () => terminarRef.current(false), []);

  function empezar(e, id, modo) {
    if (!editando || e.button > 0 || esMovil() || interaccion.current) return;
    e.preventDefault();
    const base = items.find((i) => i.id === id);
    const pasos = medidas(caja.current.getBoundingClientRect().width);
    const x0 = e.clientX;
    const y0 = e.clientY;
    const estado = { resultado: null };

    estado.alMover = (ev) => {
      const dx = ev.clientX - x0;
      const dy = ev.clientY - y0;
      let nuevo;
      let ox = 0;
      let oy = 0;
      if (modo === 'mover') {
        const p = mover(base, dx, dy, pasos);
        nuevo = { ...base, ...p };
        ox = dx - (p.x - base.x) * pasos.pasoX; // la tarjeta sigue al puntero, aunque la celda sea más gruesa
        oy = dy - (p.y - base.y) * pasos.pasoY;
      } else {
        nuevo = { ...base, ...redimensionar(base, dx, dy, pasos) };
      }
      const resultado = acomodar(items.map((i) => (i.id === id ? nuevo : i)), id);
      estado.resultado = resultado;
      setVista(Object.fromEntries(resultado.map((i) => [i.id, i])));
      setActivo({ id, modo, ox, oy });
    };
    estado.alSoltar = () => terminar(true);
    estado.alCancelar = () => terminar(false);
    interaccion.current = estado;
    window.addEventListener('pointermove', estado.alMover);
    window.addEventListener('pointerup', estado.alSoltar);
    window.addEventListener('pointercancel', estado.alCancelar);
    document.body.classList.add('arrastrando');
    setActivo({ id, modo, ox: 0, oy: 0 });
  }

  const alPresionar = (e, w) => {
    // Solo el título arrastra; los botones y los campos conservan su función.
    if (e.target.closest('button, a, input, select, textarea')) return;
    if (e.target.closest('.tarjeta-cabecera')) empezar(e, w.id, 'mover');
  };

  return (
    <div className="rejilla-caja">
    <div ref={caja} className={`rejilla${editando ? ' rejilla-edicion' : ''}`}>
      {ordenados.map((w) => {
        const p = posiciones[w.id];
        const propio = activo?.id === w.id;
        return (
          <div key={w.id} className={`celda${propio ? ` celda-${activo.modo}` : ''}`}
            style={{
              '--cx': p.x + 1, '--cy': p.y + 1, '--w': p.w, '--h': p.h, '--m': p.w >= 28 ? 2 : 1,
              ...(propio && activo.modo === 'mover' ? { transform: `translate(${activo.ox}px, ${activo.oy}px)` } : {}),
            }}
            onPointerDown={editando ? (e) => alPresionar(e, w) : undefined}>
            {dibujar(w)}
            {editando && <span className="asa" onPointerDown={(e) => empezar(e, w.id, 'redimensionar')} title="Arrastra para cambiar el tamaño" />}
          </div>
        );
      })}
      {editando && <div className="celda-libre" style={{ gridRow: `${fondo + 1} / span 3`, gridColumn: '1 / -1' }} aria-hidden="true" />}
    </div>
    </div>
  );
}
