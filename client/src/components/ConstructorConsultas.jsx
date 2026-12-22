import { useMemo } from 'react';
import { AGREGADOS, OPERADORES } from '../lib/constructor.js';
import Selector from './Selector.jsx';

const TIPO_ICONO = { numero: '123', tiempo: '🕒', texto: 'abc' };

// Constructor de consultas al estilo Grafana: tabla → campos (con cálculo) → filtros → agrupar → ordenar.
// Solo edita el modelo; el SQL lo genera quien lo usa (lib/constructor.js).
export default function ConstructorConsultas({ modelo, onCambio, tablas, variables = [] }) {
  const tabla = tablas.find((t) => t.nombre === modelo.tabla);
  const campos = tabla?.columnas || [];
  const tiempos = campos.filter((c) => c.tipo === 'tiempo');
  const cambiar = (parte) => onCambio({ ...modelo, ...parte });
  const lista = (clave, i, parte) => cambiar({ [clave]: modelo[clave].map((x, k) => (k === i ? { ...x, ...parte } : x)) });
  const quitar = (clave, i) => cambiar({ [clave]: modelo[clave].filter((_, k) => k !== i) });
  const primero = campos[0]?.nombre || '';
  const numerico = (c) => campos.find((x) => x.nombre === c)?.tipo === 'numero';

  const opcionesCampo = useMemo(() => campos.map((c) => <option key={c.nombre} value={c.nombre}>{TIPO_ICONO[c.tipo]} {c.nombre}</option>), [campos]);

  function elegirTabla(nombre) {
    onCambio({ ...modelo, tabla: nombre, columnas: [], filtros: [], agrupar: [], orden: [], tiempo: '' });
  }

  return (
    <div className="constructor">
      <div className="constructor-fila">
        <span className="constructor-etiqueta">Desde</span>
        <div className="constructor-contenido">
          <Selector value={modelo.tabla} onChange={(e) => elegirTabla(e.target.value)} aria-label="Tabla">
            <option value="">Elegir tabla…</option>
            {tablas.map((t) => <option key={t.nombre} value={t.nombre}>{t.nombre}</option>)}
          </Selector>
          {tabla && <span className="ayuda">{campos.length} campos</span>}
        </div>
      </div>

      {tabla && (
        <>
          <div className="constructor-fila">
            <span className="constructor-etiqueta">Campos</span>
            <div className="constructor-items">
              {modelo.columnas.length === 0 && <span className="ayuda">Sin campos elegidos: se traen todos (*).</span>}
              {modelo.columnas.map((c, i) => (
                <div className="constructor-item" key={i}>
                  <Selector value={c.agg} onChange={(e) => lista('columnas', i, { agg: e.target.value, ...(e.target.value !== 'count' && c.col === '*' ? { col: primero } : {}) })} aria-label="Cálculo">
                    {AGREGADOS.map(([v, t]) => <option key={v} value={v} disabled={(v === 'sum' || v === 'avg') && !numerico(c.col)}>{t}</option>)}
                  </Selector>
                  <Selector value={c.col} onChange={(e) => lista('columnas', i, { col: e.target.value })} aria-label="Campo">
                    {c.agg === 'count' && <option value="*">(todas las filas)</option>}
                    {opcionesCampo}
                  </Selector>
                  <input value={c.alias} maxLength={40} placeholder="nombre en el resultado" onChange={(e) => lista('columnas', i, { alias: e.target.value })} aria-label="Nombre en el resultado" />
                  <button type="button" className="constructor-quitar" onClick={() => quitar('columnas', i)} aria-label="Quitar campo">✕</button>
                </div>
              ))}
              <button type="button" className="btn btn-secundario btn-chico constructor-agregar" onClick={() => cambiar({ columnas: [...modelo.columnas, { col: primero, agg: '', alias: '' }] })}>+ Campo</button>
            </div>
          </div>

          <div className="constructor-fila">
            <span className="constructor-etiqueta">Filtrar</span>
            <div className="constructor-items">
              {modelo.filtros.map((f, i) => {
                const sinValor = f.op === 'es nulo' || f.op === 'no es nulo';
                return (
                  <div className="constructor-item" key={i}>
                    <Selector value={f.col} onChange={(e) => lista('filtros', i, { col: e.target.value })} aria-label="Campo del filtro">{opcionesCampo}</Selector>
                    <Selector value={f.op} onChange={(e) => lista('filtros', i, { op: e.target.value })} aria-label="Condición">
                      {OPERADORES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </Selector>
                    {!sinValor && (
                      <Selector value={f.variable || ''} onChange={(e) => lista('filtros', i, { variable: e.target.value })} aria-label="Origen del valor">
                        <option value="">Valor fijo</option>
                        {variables.map((v) => <option key={v.nombre} value={v.nombre}>Filtro: {v.etiqueta || v.nombre}</option>)}
                      </Selector>
                    )}
                    {!sinValor && !f.variable && (
                      <input value={f.valor} maxLength={200} placeholder={f.op === 'in' || f.op === 'not in' ? 'a, b, c' : f.op === 'like' ? '%texto%' : 'valor'} onChange={(e) => lista('filtros', i, { valor: e.target.value })} aria-label="Valor" />
                    )}
                    <button type="button" className="constructor-quitar" onClick={() => quitar('filtros', i)} aria-label="Quitar filtro">✕</button>
                  </div>
                );
              })}
              <button type="button" className="btn btn-secundario btn-chico constructor-agregar" onClick={() => cambiar({ filtros: [...modelo.filtros, { col: primero, op: '=', valor: '', variable: '' }] })}>+ Filtro</button>
            </div>
          </div>

          <div className="constructor-fila">
            <span className="constructor-etiqueta">Agrupar por</span>
            <div className="constructor-items">
              {modelo.agrupar.map((g, i) => (
                <div className="constructor-item" key={i}>
                  <Selector value={g} onChange={(e) => cambiar({ agrupar: modelo.agrupar.map((x, k) => (k === i ? e.target.value : x)) })} aria-label="Campo para agrupar">{opcionesCampo}</Selector>
                  <button type="button" className="constructor-quitar" onClick={() => quitar('agrupar', i)} aria-label="Quitar agrupación">✕</button>
                </div>
              ))}
              <button type="button" className="btn btn-secundario btn-chico constructor-agregar" onClick={() => cambiar({ agrupar: [...modelo.agrupar, primero] })}>+ Agrupar</button>
              <span className="ayuda">Con un cálculo (suma, promedio…) los campos sin cálculo se agrupan solos.</span>
            </div>
          </div>

          <div className="constructor-fila">
            <span className="constructor-etiqueta">Ordenar</span>
            <div className="constructor-items">
              {modelo.orden.map((o, i) => (
                <div className="constructor-item" key={i}>
                  <Selector value={o.col} onChange={(e) => lista('orden', i, { col: e.target.value })} aria-label="Campo para ordenar">
                    {modelo.columnas.filter((c) => c.agg && (c.alias || c.col)).map((c) => { const a = c.alias?.trim() || `${c.agg.replace(' ', '_')}_${c.col === '*' ? 'total' : c.col}`; return <option key={`a-${a}`} value={a}>{a}</option>; })}
                    {opcionesCampo}
                  </Selector>
                  <Selector value={o.dir} onChange={(e) => lista('orden', i, { dir: e.target.value })} aria-label="Sentido">
                    <option value="asc">Ascendente</option><option value="desc">Descendente</option>
                  </Selector>
                  <button type="button" className="constructor-quitar" onClick={() => quitar('orden', i)} aria-label="Quitar orden">✕</button>
                </div>
              ))}
              <button type="button" className="btn btn-secundario btn-chico constructor-agregar" onClick={() => cambiar({ orden: [...modelo.orden, { col: modelo.columnas[0]?.col === '*' ? primero : (modelo.columnas[0]?.alias?.trim() || modelo.columnas[0]?.col || primero), dir: 'asc' }] })}>+ Orden</button>
            </div>
          </div>

          <div className="constructor-fila">
            <span className="constructor-etiqueta">Opciones</span>
            <div className="constructor-contenido">
            <label className="constructor-mini">Límite de filas
              <input type="number" min={1} max={10000} value={modelo.limite} onChange={(e) => cambiar({ limite: Math.min(10000, Math.max(1, Number(e.target.value) || 1000)) })} />
            </label>
            {tiempos.length > 0 && (
              <label className="constructor-mini">Filtrar por el rango de tiempo del tablero
                <Selector value={modelo.tiempo} onChange={(e) => cambiar({ tiempo: e.target.value })}>
                  <option value="">No usar</option>
                  {tiempos.map((c) => <option key={c.nombre} value={c.nombre}>{c.nombre}</option>)}
                </Selector>
              </label>
            )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
