import { useEffect, useMemo, useState } from 'react';
import { etiqueta, formatear, colorUmbral } from '../lib/graficos.js';

// Tabla con orden por columna, paginación y fila de totales opcional.
export default function TablaWidget({ widget, datos }) {
  const cfg = widget.config || {};
  const porPagina = cfg.por_pagina || 10;
  const [pagina, setPagina] = useState(0);
  const [orden, setOrden] = useState(null); // { col, asc }

  const columnas = useMemo(() => {
    const elegidas = (cfg.columnas || []).map((n) => datos.columnas.find((c) => c.nombre === n)).filter(Boolean);
    return elegidas.length ? elegidas : datos.columnas;
  }, [cfg.columnas, datos.columnas]);

  const filas = useMemo(() => {
    if (!orden) return datos.filas;
    const { col, asc } = orden;
    const numerica = columnas.find((c) => c.nombre === col)?.tipo === 'numero';
    return [...datos.filas].sort((a, b) => {
      const x = a[col];
      const y = b[col];
      if (x === y) return 0;
      if (x === null || x === undefined) return 1; // vacíos siempre al final
      if (y === null || y === undefined) return -1;
      const r = numerica ? Number(x) - Number(y) : String(x).localeCompare(String(y), 'es', { numeric: true });
      return asc ? r : -r;
    });
  }, [datos.filas, orden, columnas]);

  const paginas = Math.max(1, Math.ceil(filas.length / porPagina));
  const actual = Math.min(pagina, paginas - 1);
  // Si cambian los datos o el tamaño de página, se vuelve a una página válida.
  useEffect(() => { if (pagina > paginas - 1) setPagina(Math.max(paginas - 1, 0)); }, [pagina, paginas]);

  const totales = useMemo(() => (cfg.totales
    ? Object.fromEntries(columnas.filter((c) => c.tipo === 'numero').map((c) => [c.nombre, datos.filas.reduce((a, f) => a + (Number(f[c.nombre]) || 0), 0)]))
    : null), [cfg.totales, columnas, datos.filas]);

  const celda = (f, c) => (c.tipo === 'numero' ? formatear(f[c.nombre], cfg) : etiqueta(f[c.nombre], c));
  const colorCelda = (f, c) => (cfg.color_celdas && c.tipo === 'numero' ? colorUmbral(Number(f[c.nombre]), cfg) : null);
  const ordenar = (col) => setOrden((o) => (o?.col === col ? (o.asc ? { col, asc: false } : null) : { col, asc: true }));

  return (
    <div className="tabla-widget">
      <div className="tabla-widget-cuerpo">
        <table className="tabla">
          <thead>
            <tr>
              {columnas.map((c) => (
                <th key={c.nombre} className={c.tipo === 'numero' ? 'num' : ''} aria-sort={orden?.col === c.nombre ? (orden.asc ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => ordenar(c.nombre)}>
                    {c.nombre}<span className="flecha">{orden?.col === c.nombre ? (orden.asc ? ' ▲' : ' ▼') : ''}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.slice(actual * porPagina, (actual + 1) * porPagina).map((f, i) => (
              <tr key={i}>{columnas.map((c) => <td key={c.nombre} className={c.tipo === 'numero' ? 'num' : ''} style={colorCelda(f, c) ? { color: colorCelda(f, c), fontWeight: 600, background: `${colorCelda(f, c)}1f` } : undefined}>{celda(f, c)}</td>)}</tr>
            ))}
          </tbody>
          {totales && (
            <tfoot>
              <tr>
                {columnas.map((c, i) => (
                  <td key={c.nombre} className={c.tipo === 'numero' ? 'num' : ''}>{c.nombre in totales ? formatear(totales[c.nombre], cfg) : i === 0 ? 'Total' : ''}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {paginas > 1 && (
        <div className="tabla-widget-pie">
          <button type="button" className="btn btn-secundario btn-chico" disabled={actual === 0} onClick={() => setPagina(actual - 1)}>‹ Anterior</button>
          <span>Página {actual + 1} de {paginas} · {filas.length.toLocaleString('es-CL')} filas</span>
          <button type="button" className="btn btn-secundario btn-chico" disabled={actual >= paginas - 1} onClick={() => setPagina(actual + 1)}>Siguiente ›</button>
        </div>
      )}
    </div>
  );
}
