import { useState } from 'react';
import Desplegable from './Desplegable.jsx';
import { RANGOS, etiquetaRango, elegidos, sonTodas } from '../lib/filtros.js';
import Selector from './Selector.jsx';
import SelectorFecha from './SelectorFecha.jsx';

const Reloj = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);

// <SelectorFecha> trabaja con «2026-12-22T09:30» en hora local.
const aLocal = (ms) => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
const deLocal = (texto) => new Date(texto).getTime();

function SelectorTiempo({ filtros, porDefecto, onCambiar }) {
  const ahora = Date.now();
  const [desde, setDesde] = useState(filtros.desde !== undefined ? aLocal(filtros.desde) : aLocal(ahora - 24 * 3600000));
  const [hasta, setHasta] = useState(filtros.hasta !== undefined ? aLocal(filtros.hasta) : aLocal(ahora));
  const valido = desde && hasta && deLocal(hasta) > deLocal(desde);
  const actual = filtros.desde === undefined ? (filtros.rango || porDefecto) : null;
  return (
    <Desplegable icono={<Reloj />} etiqueta={etiquetaRango(filtros, porDefecto)} clase="selector-tiempo"
      titulo="Rango de tiempo: lo usan los widgets cuya consulta contiene $__desde y $__hasta">
      {(cerrar) => (
        <>
          <div className="rango-absoluto">
            <strong>Rango absoluto</strong>
            <label>Desde<SelectorFecha value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
            <label>Hasta<SelectorFecha value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
            <button type="button" className="btn btn-primario btn-chico" disabled={!valido} onClick={() => { onCambiar({ desde: deLocal(desde), hasta: deLocal(hasta) }); cerrar(); }}>Aplicar rango</button>
            {!valido && desde && hasta && <span className="ayuda error-texto">«Hasta» debe ser posterior a «Desde».</span>}
          </div>
          <div className="rango-rapido">
            <strong>Rangos rápidos</strong>
            {RANGOS.map((r) => (
              <button key={r.clave} type="button" className={r.clave === actual ? 'activo' : ''} onClick={() => { onCambiar({ rango: r.clave }); cerrar(); }}>{r.etiqueta}</button>
            ))}
          </div>
        </>
      )}
    </Desplegable>
  );
}

function SelectorVariable({ variable, filtros, onCambiar }) {
  const valores = elegidos(variable, filtros);
  const todas = sonTodas(variable, valores);
  const [buscar, setBuscar] = useState('');
  const textoBoton = todas ? 'Todos' : valores.length === 1 ? valores[0] : `${valores.length} seleccionados`;
  const poner = (lista) => onCambiar(variable.nombre, lista);

  if (!variable.multiple) {
    return (
      <label className="variable" title={variable.error || undefined}>
        <span>{variable.etiqueta}</span>
        <Selector value={todas ? '' : valores[0] ?? ''} onChange={(e) => poner(e.target.value === '' ? variable.opciones.map(String) : [e.target.value])} disabled={!variable.opciones.length}>
          <option value="">Todos</option>
          {variable.opciones.map((o) => <option key={String(o)} value={String(o)}>{String(o)}</option>)}
        </Selector>
      </label>
    );
  }
  const visibles = variable.opciones.filter((o) => String(o).toLowerCase().includes(buscar.toLowerCase()));
  return (
    <div className="variable" title={variable.error || undefined}>
      <span>{variable.etiqueta}</span>
      <Desplegable etiqueta={textoBoton} clase="variable-multiple">
        <div className="opciones-acciones">
          <button type="button" onClick={() => poner(variable.opciones.map(String))}>Elegir todos</button>
        </div>
        {variable.opciones.length > 8 && <input className="opciones-buscar" placeholder="Buscar…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />}
        <div className="opciones-lista">
          {visibles.map((o) => {
            const v = String(o);
            const marcado = valores.includes(v);
            return (
              <label key={v} className="casilla">
                <input type="checkbox" checked={marcado} onChange={() => { if (!marcado) poner([...valores, v]); else if (valores.length > 1) poner(valores.filter((x) => x !== v)); }} /> {v}
              </label>
            );
          })}
          {!visibles.length && <span className="ayuda">Sin coincidencias.</span>}
        </div>
      </Desplegable>
    </div>
  );
}

export default function BarraFiltros({ filtros, porDefecto, variables, onRango, onVariable, onLimpiar, hayCambios, completa }) {
  return (
    <div className={`barra-filtros${completa ? ' barra-filtros-completa' : ''}`} role="group" aria-label="Filtros del tablero">
      <SelectorTiempo filtros={filtros} porDefecto={porDefecto} onCambiar={onRango} />
      {variables.map((v) => <SelectorVariable key={v.nombre} variable={v} filtros={filtros} onCambiar={onVariable} />)}
      {hayCambios && <button type="button" className="btn btn-secundario btn-chico" onClick={onLimpiar}>Limpiar filtros</button>}
    </div>
  );
}
