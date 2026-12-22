import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Selector de color propio (en lugar del del navegador): colores de muestra y código #rrggbb.
const MUESTRAS = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#10b981', '#14b8a6',
  '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
  '#f87171', '#fb923c', '#fbbf24', '#facc15', '#a3e635', '#4ade80', '#34d399', '#2dd4bf',
  '#22d3ee', '#38bdf8', '#60a5fa', '#818cf8', '#a78bfa', '#c084fc', '#e879f9', '#f472b6',
  '#ffffff', '#e2e8f0', '#94a3b8', '#64748b', '#475569', '#334155', '#1e293b', '#000000',
];
const HEX = /^#[0-9a-f]{6}$/i;

export default function SelectorColor({ value, onChange, className = '', disabled, ...resto }) {
  const color = HEX.test(value || '') ? value.toLowerCase() : '#5b95ff';
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState(color);
  const [pos, setPos] = useState(null);
  const boton = useRef(null);
  const panel = useRef(null);

  useEffect(() => { setTexto(color); }, [color]);

  function colocar() {
    const r = boton.current?.getBoundingClientRect();
    if (!r) return;
    const abajo = window.innerHeight - r.bottom - 10;
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 268)), ...(abajo >= 250 ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }) });
  }
  const cambiar = (v) => onChange?.({ target: { value: v }, currentTarget: { value: v } });

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!panel.current?.contains(e.target) && !boton.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setAbierto(false); boton.current?.focus(); } };
    const mover = (e) => { if (!panel.current?.contains(e.target)) colocar(); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla, true);
    window.addEventListener('resize', colocar);
    window.addEventListener('scroll', mover, true);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla, true); window.removeEventListener('resize', colocar); window.removeEventListener('scroll', mover, true); };
  }, [abierto]);

  return (
    <>
      <button ref={boton} type="button" className={`color-boton ${className}`} disabled={disabled} aria-haspopup="dialog" aria-expanded={abierto}
        onClick={() => { colocar(); setAbierto(!abierto); }} {...resto}>
        <span className="color-muestra" style={{ background: color }} />
      </button>
      {abierto && pos && createPortal(
        <div ref={panel} className="color-panel" role="dialog" aria-label="Elegir color" style={pos}>
          <div className="color-rejilla">
            {MUESTRAS.map((m) => (
              <button key={m} type="button" className={`color-op${m === color ? ' elegida' : ''}`} style={{ background: m }} aria-label={m} title={m} onClick={() => { cambiar(m); }} />
            ))}
          </div>
          <label className="color-hex">
            <span className="color-muestra grande" style={{ background: HEX.test(texto) ? texto : color }} />
            <input value={texto} maxLength={7} spellCheck={false} aria-label="Código del color"
              onChange={(e) => { let v = e.target.value.trim(); if (v && v[0] !== '#') v = `#${v}`; setTexto(v); if (HEX.test(v)) cambiar(v.toLowerCase()); }} />
          </label>
        </div>,
        document.body,
      )}
    </>
  );
}
