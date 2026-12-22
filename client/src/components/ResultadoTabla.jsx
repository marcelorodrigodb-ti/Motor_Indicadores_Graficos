// Resultado de una consulta: tabla simple con las primeras filas.
const formato = (v) => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return v.toLocaleString('es-CL', { maximumFractionDigits: 4 });
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

export default function ResultadoTabla({ resultado, maximo = 100 }) {
  if (!resultado) return null;
  if (resultado.ok === false) return <div className="error" role="alert">{resultado.error}</div>;
  const filas = resultado.filas.slice(0, maximo);
  return (
    <div>
      <p className="ayuda">{resultado.filas.length}{resultado.truncado ? '+' : ''} {resultado.filas.length === 1 ? 'fila' : 'filas'} · {resultado.columnas.length} columnas{resultado.filas.length > maximo ? ` (se muestran ${maximo})` : ''}</p>
      <div className="tabla-caja resultado-caja">
        <table className="tabla">
          <thead><tr>{resultado.columnas.map((c) => <th key={c.nombre} title={c.tipo}>{c.nombre}</th>)}</tr></thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i}>{resultado.columnas.map((c) => <td key={c.nombre} className={c.tipo === 'numero' ? 'num' : ''}>{formato(f[c.nombre])}</td>)}</tr>
            ))}
            {filas.length === 0 && <tr><td colSpan={resultado.columnas.length || 1} className="vacio-celda">La consulta no devolvió filas.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
