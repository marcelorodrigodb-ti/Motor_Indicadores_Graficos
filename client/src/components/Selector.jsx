import { Children, Fragment, isValidElement, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Desplegable propio: se usa igual que <select> (value, onChange con e.target.value, <option> y <optgroup> como hijos),
// pero la lista que se abre es del sistema y no la del navegador.

const texto = (n) => (n == null || typeof n === 'boolean' ? '' : Array.isArray(n) ? n.map(texto).join('') : isValidElement(n) ? texto(n.props.children) : String(n));

function leer(hijos, salida = []) {
  Children.forEach(hijos, (h) => {
    if (!isValidElement(h)) return;
    if (h.type === Fragment) leer(h.props.children, salida);
    else if (h.type === 'optgroup') { salida.push({ grupo: h.props.label }); leer(h.props.children, salida); }
    else if (h.type === 'option') {
      const etiqueta = texto(h.props.children);
      salida.push({ valor: h.props.value !== undefined ? String(h.props.value) : etiqueta, etiqueta, deshabilitada: !!h.props.disabled });
    }
  });
  return salida;
}

const Flecha = () => (
  <svg className="selector-flecha" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export default function Selector({ value, onChange, children, className = '', disabled, required, name, title, autoFocus, sinBuscar, ...resto }) {
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [buscar, setBuscar] = useState('');
  const [pos, setPos] = useState(null);
  const boton = useRef(null);
  const panel = useRef(null);
  const escrito = useRef({ t: '', cuando: 0 });
  const idLista = useId();
  const valor = value == null ? '' : String(value);

  const opciones = useMemo(() => leer(children), [children]);
  const reales = opciones.filter((o) => !o.grupo);
  const actual = reales.find((o) => o.valor === valor);
  const conBusqueda = !sinBuscar && reales.length > 12;
  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    if (!q) return opciones;
    return opciones.filter((o) => !o.grupo && o.etiqueta.toLowerCase().includes(q));
  }, [opciones, buscar]);
  const indices = visibles.map((o, i) => (o.grupo || o.deshabilitada ? -1 : i)).filter((i) => i >= 0);

  function colocar() {
    const r = boton.current?.getBoundingClientRect();
    if (!r) return;
    const ancho = Math.max(r.width, 190);
    const abajo = window.innerHeight - r.bottom - 10;
    const arriba = r.top - 10;
    const hacia = abajo >= 220 || abajo >= arriba ? 'abajo' : 'arriba';
    const alto = Math.min(340, Math.max(140, hacia === 'abajo' ? abajo : arriba));
    setPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - ancho - 8)), width: ancho, maxHeight: alto,
      ...(hacia === 'abajo' ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }),
    });
  }

  function abrirLista() {
    if (disabled) return;
    colocar();
    setBuscar('');
    setActivo(Math.max(0, opciones.findIndex((o) => !o.grupo && o.valor === valor)));
    setAbierto(true);
  }
  function cerrar(devolverFoco = true) {
    setAbierto(false);
    if (devolverFoco) boton.current?.focus();
  }
  function elegir(o) {
    if (!o || o.grupo || o.deshabilitada) return;
    cerrar();
    if (o.valor !== valor) onChange?.({ target: { value: o.valor, name }, currentTarget: { value: o.valor, name }, preventDefault() {}, stopPropagation() {} });
  }

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!panel.current?.contains(e.target) && !boton.current?.contains(e.target)) setAbierto(false); };
    const mover = (e) => { if (!panel.current?.contains(e.target)) colocar(); };
    document.addEventListener('mousedown', fuera);
    window.addEventListener('resize', colocar);
    window.addEventListener('scroll', mover, true);
    return () => { document.removeEventListener('mousedown', fuera); window.removeEventListener('resize', colocar); window.removeEventListener('scroll', mover, true); };
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!abierto) return;
    (conBusqueda ? panel.current?.querySelector('input') : panel.current)?.focus({ preventScroll: true });
  }, [abierto, conBusqueda]);
  useEffect(() => { if (abierto) panel.current?.querySelector(`[data-i="${activo}"]`)?.scrollIntoView({ block: 'nearest' }); }, [activo, abierto, pos]);
  useEffect(() => { if (autoFocus) boton.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function mover(paso) {
    if (!indices.length) return;
    const pos2 = indices.indexOf(activo);
    setActivo(indices[(pos2 + paso + indices.length) % indices.length] ?? indices[0]);
  }
  function teclaLista(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); mover(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mover(-1); }
    else if (e.key === 'Home') { e.preventDefault(); setActivo(indices[0]); }
    else if (e.key === 'End') { e.preventDefault(); setActivo(indices[indices.length - 1]); }
    else if (e.key === 'Enter') { e.preventDefault(); elegir(visibles[activo]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
    else if (e.key === 'Tab') { setAbierto(false); }
    else if (!conBusqueda && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // Escribir una letra salta a la opción que empieza así (como en un desplegable normal).
      const ahora = Date.now();
      escrito.current = { t: (ahora - escrito.current.cuando < 700 ? escrito.current.t : '') + e.key.toLowerCase(), cuando: ahora };
      const i = visibles.findIndex((o) => !o.grupo && !o.deshabilitada && o.etiqueta.toLowerCase().startsWith(escrito.current.t));
      if (i >= 0) setActivo(i);
    }
  }
  function teclaBoton(e) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); abrirLista(); }
  }

  return (
    <span className="selector-caja">
      <button ref={boton} type="button" className={`selector ${className}`} role="combobox" aria-haspopup="listbox" aria-expanded={abierto} aria-controls={abierto ? idLista : undefined}
        disabled={disabled} title={title} onClick={() => (abierto ? cerrar(false) : abrirLista())} onKeyDown={teclaBoton} {...resto}>
        <span className="selector-texto">{actual ? actual.etiqueta : '\u00a0'}</span>
        <Flecha />
      </button>
      {required && <input className="selector-oculto" tabIndex={-1} required value={valor} onChange={() => {}} aria-hidden="true" />}
      {abierto && pos && createPortal(
        <div ref={panel} id={idLista} className="selector-lista" role="listbox" tabIndex={-1} style={pos} onKeyDown={teclaLista}>
          {conBusqueda && (
            <input className="selector-buscar" placeholder="Buscar…" value={buscar} aria-label="Buscar en la lista"
              onChange={(e) => { setBuscar(e.target.value); setActivo(opciones.findIndex((o) => !o.grupo && !o.deshabilitada && o.etiqueta.toLowerCase().includes(e.target.value.trim().toLowerCase()))); }} />
          )}
          <div className="selector-opciones">
            {visibles.map((o, i) => (o.grupo
              ? <div key={`g${i}`} className="selector-grupo">{o.grupo}</div>
              : (
                <div key={`${o.valor}-${i}`} data-i={i} role="option" aria-selected={o.valor === valor} aria-disabled={o.deshabilitada || undefined}
                  className={`selector-op${i === activo ? ' activa' : ''}${o.valor === valor ? ' elegida' : ''}${o.deshabilitada ? ' apagada' : ''}`}
                  onMouseEnter={() => !o.deshabilitada && setActivo(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(o)}>
                  <span>{o.etiqueta || '\u00a0'}</span>
                  {o.valor === valor && <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                </div>
              )))}
            {!indices.length && <div className="selector-vacio">Sin resultados</div>}
          </div>
        </div>,
        document.body,
      )}
    </span>
  );
}
