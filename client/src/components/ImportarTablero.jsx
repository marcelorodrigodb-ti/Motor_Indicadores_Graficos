import { useState } from 'react';
import { post } from '../lib/api.js';
import Selector from './Selector.jsx';

const FORMATO = 'motor-grafico/tablero';
const MAX_BYTES = 1024 * 1024;

// Importar un tablero desde un archivo .json exportado. Cada origen del archivo se conecta con un origen propio del mismo tipo.
export default function ImportarTablero({ origenes, tipos, onListo, onCancelar }) {
  const [archivo, setArchivo] = useState(null); // { nombre, datos }
  const [mapa, setMapa] = useState({});
  const [error, setError] = useState('');
  const [nombreArchivo, setNombreArchivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const etiquetaTipo = (t) => tipos.find((x) => x.tipo === t)?.etiqueta || t || 'desconocido';

  async function leer(e) {
    const f = e.target.files?.[0];
    setError(''); setArchivo(null);
    if (!f) return;
    if (f.size > MAX_BYTES) { setError('El archivo pesa más de 1 MB: no parece un tablero.'); return; }
    try {
      const datos = JSON.parse(await f.text());
      if (datos?.formato !== FORMATO || !Array.isArray(datos.widgets) || !Array.isArray(datos.origenes)) throw new Error();
      setArchivo({ nombre: f.name, datos });
      // Se propone el origen de igual nombre y tipo; el resto queda sin conectar a propósito.
      setMapa(Object.fromEntries(datos.origenes.map((o) => [o.ref, origenes.find((x) => x.tipo === o.tipo && x.nombre === o.nombre)?.id ?? ''])));
    } catch {
      setError('Ese archivo no es un tablero exportado por Motor Gráfico.');
    }
  }

  async function importar() {
    setOcupado(true); setError('');
    try {
      const r = await post('/paneles/importar', { datos: archivo.datos, mapa: Object.fromEntries(Object.entries(mapa).map(([k, v]) => [k, v === '' ? null : Number(v)])) });
      onListo(r);
    } catch (err) { setError(err.message); } finally { setOcupado(false); }
  }

  const d = archivo?.datos;
  return (
    <div className="modal-fondo">
      <div className="modal" role="dialog" aria-label="Importar tablero">
        <h2>Importar tablero</h2>
        <p className="ayuda">Elige un archivo <code>.json</code> exportado desde la galería de este u otro Motor Gráfico. No trae claves ni direcciones de servidores.</p>
        <label className="zona-archivo" onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) { setNombreArchivo(f.name); leer({ target: { files: [f], value: '' } }); } }}>
          <input type="file" className="archivo-oculto" accept=".json,application/json" aria-label="Archivo del tablero" onChange={(e) => { setNombreArchivo(e.target.files?.[0]?.name || ''); leer(e); }} />
          <span className="btn btn-secundario">Elegir archivo…</span>
          <span className="ayuda">{nombreArchivo || 'o suéltalo aquí'}</span>
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        {d && (
          <>
            <p><strong>{String(d.nombre).slice(0, 80)}</strong><br />
              <span className="ayuda">{d.widgets.length} {d.widgets.length === 1 ? 'widget' : 'widgets'} · {Array.isArray(d.pestanas) ? d.pestanas.length : 1} {d.pestanas?.length === 1 ? 'pestaña' : 'pestañas'}{d.exportado ? ` · exportado el ${new Date(d.exportado).toLocaleDateString('es-CL')}` : ''}</span></p>
            {d.origenes.length > 0 && <h3 className="subtitulo">¿De dónde salen sus datos?</h3>}
            {d.origenes.map((o) => {
              const posibles = origenes.filter((x) => x.tipo === o.tipo);
              return (
                <label key={o.ref}>«{String(o.nombre).slice(0, 60)}» <small>({etiquetaTipo(o.tipo)})</small>
                  <Selector value={mapa[o.ref] ?? ''} onChange={(e) => setMapa({ ...mapa, [o.ref]: e.target.value })}>
                    <option value="">Sin conectar (lo elijo después)</option>
                    {posibles.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                  </Selector>
                  {!posibles.length && <span className="ayuda">No tienes ningún origen de este tipo; créalo en «Orígenes» y vuelve a importar.</span>}
                </label>
              );
            })}
            <div className="aviso">Las consultas del archivo se ejecutarán (solo lectura) contra los orígenes que elijas. Revísalas antes de conectar un archivo que no sea tuyo.</div>
          </>
        )}
        <div className="modal-pie">
          <button type="button" className="btn btn-secundario" onClick={onCancelar}>Cancelar</button>
          <button type="button" className="btn btn-primario" disabled={!d || ocupado} onClick={importar}>{ocupado ? 'Importando…' : 'Importar'}</button>
        </div>
      </div>
    </div>
  );
}
