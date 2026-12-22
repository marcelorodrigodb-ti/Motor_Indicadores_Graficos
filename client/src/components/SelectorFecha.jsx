import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Selector from './Selector.jsx';

// Calendario con hora propio (en lugar de <input type="datetime-local">). Se usa como un campo: onChange recibe e.target.value, que es el texto
// «AAAA-MM-DDTHH:mm» en hora local; vacío si no hay fecha.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];
const dos = (n) => String(n).padStart(2, '0');
const aTexto = (f, h, m) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}T${dos(h)}:${dos(m)}`;
function leer(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || '');
  return m ? { f: new Date(+m[1], +m[2] - 1, +m[3]), h: +m[4], mi: +m[5] } : null;
}
const mismoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const HORAS = Array.from({ length: 24 }, (_, i) => dos(i));
const MINUTOS = Array.from({ length: 60 }, (_, i) => dos(i));

export default function SelectorFecha({ value, onChange, placeholder = 'Elegir fecha y hora', required, disabled, className = '', ...resto }) {
  const dato = leer(value);
  const [abierto, setAbierto] = useState(false);
  const [mes, setMes] = useState(() => new Date((dato?.f || new Date()).getFullYear(), (dato?.f || new Date()).getMonth(), 1));
  const [pos, setPos] = useState(null);
  const boton = useRef(null);
  const panel = useRef(null);

  function colocar() {
    const r = boton.current?.getBoundingClientRect();
    if (!r) return;
    const abajo = window.innerHeight - r.bottom - 10;
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 300)), ...(abajo >= 400 || abajo >= r.top ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }) });
  }
  function abrir() {
    if (disabled) return;
    const base = dato?.f || new Date();
    setMes(new Date(base.getFullYear(), base.getMonth(), 1));
    colocar();
    setAbierto(true);
  }
  // Igual que un campo normal: onChange recibe un evento con e.target.value.
  const emitir = (v) => onChange?.({ target: { value: v }, currentTarget: { value: v } });
  const poner = (f, h, mi) => emitir(aTexto(f, h, mi));

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!panel.current?.contains(e.target) && !boton.current?.contains(e.target) && !e.target.closest?.('.selector-lista')) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape' && !document.querySelector('.selector-lista')) { e.stopPropagation(); setAbierto(false); boton.current?.focus(); } };
    const mover = (e) => { if (!panel.current?.contains(e.target) && !e.target.closest?.('.selector-lista')) colocar(); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla, true);
    window.addEventListener('resize', colocar);
    window.addEventListener('scroll', mover, true);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla, true); window.removeEventListener('resize', colocar); window.removeEventListener('scroll', mover, true); };
  }, [abierto]);

  // Rejilla del mes: empieza en lunes.
  const primero = new Date(mes.getFullYear(), mes.getMonth(), 1);
  const hueco = (primero.getDay() + 6) % 7;
  const total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas = [...Array(hueco).fill(null), ...Array.from({ length: total }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1))];
  const hoy = new Date();
  const horaActual = dato?.h ?? 0;
  const minutoActual = dato?.mi ?? 0;
  const etiqueta = dato ? `${dos(dato.f.getDate())}-${dos(dato.f.getMonth() + 1)}-${dato.f.getFullYear()} ${dos(dato.h)}:${dos(dato.mi)}` : '';
  const anios = Array.from({ length: 31 }, (_, i) => String(hoy.getFullYear() - 20 + i));

  return (
    <span className="fecha-caja">
      <button ref={boton} type="button" className={`selector fecha-boton ${className}`} aria-haspopup="dialog" aria-expanded={abierto} disabled={disabled} onClick={() => (abierto ? setAbierto(false) : abrir())} {...resto}>
        <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" className="fecha-icono"><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <span className={`selector-texto${etiqueta ? '' : ' vacio'}`}>{etiqueta || placeholder}</span>
      </button>
      {required && <input className="selector-oculto" tabIndex={-1} required value={value || ''} onChange={() => {}} aria-hidden="true" />}
      {abierto && pos && createPortal(
        <div ref={panel} className="fecha-panel" role="dialog" aria-label="Elegir fecha y hora" style={pos}>
          <div className="fecha-cab">
            <button type="button" className="fecha-nav" aria-label="Mes anterior" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>‹</button>
            <Selector className="fecha-sel" value={String(mes.getMonth())} sinBuscar aria-label="Mes" onChange={(e) => setMes(new Date(mes.getFullYear(), Number(e.target.value), 1))}>
              {MESES.map((m, i) => <option key={m} value={i}>{m[0].toUpperCase() + m.slice(1)}</option>)}
            </Selector>
            <Selector className="fecha-sel" value={String(mes.getFullYear())} sinBuscar aria-label="Año" onChange={(e) => setMes(new Date(Number(e.target.value), mes.getMonth(), 1))}>
              {anios.map((a) => <option key={a} value={a}>{a}</option>)}
            </Selector>
            <button type="button" className="fecha-nav" aria-label="Mes siguiente" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>›</button>
          </div>
          <div className="fecha-rejilla" role="grid">
            {DIAS.map((d) => <span key={d} className="fecha-dia-nombre">{d}</span>)}
            {celdas.map((f, i) => (f
              ? (
                <button key={i} type="button" className={`fecha-dia${dato && mismoDia(f, dato.f) ? ' elegida' : ''}${mismoDia(f, hoy) ? ' hoy' : ''}`} onClick={() => poner(f, horaActual, minutoActual)}>{f.getDate()}</button>
              ) : <span key={i} />))}
          </div>
          <div className="fecha-hora">
            <span className="fecha-hora-etiqueta">Hora</span>
            <Selector className="fecha-sel" value={dos(horaActual)} sinBuscar aria-label="Hora" onChange={(e) => poner(dato?.f || hoy, Number(e.target.value), minutoActual)}>
              {HORAS.map((h) => <option key={h} value={h}>{h}</option>)}
            </Selector>
            <span aria-hidden="true">:</span>
            <Selector className="fecha-sel" value={dos(minutoActual)} sinBuscar aria-label="Minutos" onChange={(e) => poner(dato?.f || hoy, horaActual, Number(e.target.value))}>
              {MINUTOS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Selector>
          </div>
          <div className="fecha-pie">
            {!required && <button type="button" className="btn btn-secundario btn-chico" onClick={() => { emitir(''); setAbierto(false); }}>Borrar</button>}
            <button type="button" className="btn btn-secundario btn-chico" onClick={() => { const n = new Date(); emitir(aTexto(n, n.getHours(), n.getMinutes())); setMes(new Date(n.getFullYear(), n.getMonth(), 1)); }}>Ahora</button>
            <button type="button" className="btn btn-primario btn-chico" onClick={() => { if (!dato) poner(hoy, hoy.getHours(), hoy.getMinutes()); setAbierto(false); boton.current?.focus(); }}>Listo</button>
          </div>
        </div>,
        document.body,
      )}
    </span>
  );
}
