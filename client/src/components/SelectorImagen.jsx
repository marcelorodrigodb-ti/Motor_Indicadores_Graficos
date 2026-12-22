import { useEffect, useMemo, useRef, useState } from 'react';
import { ZonaSubida, VistaImagen, useBiblioteca } from './BibliotecaImagenes.jsx';
import { ETIQUETA_TIPO, formatoBytes } from '../lib/imagenes.js';

// Ventana para elegir la imagen de un widget: la biblioteca del sistema, con la posibilidad de subir una nueva ahí mismo.
export default function SelectorImagen({ valor, onElegir, onCerrar }) {
  const { datos, error: errorCarga, cargar } = useBiblioteca();
  const [elegida, setElegida] = useState(valor || '');
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const caja = useRef(null);

  useEffect(() => { caja.current?.focus(); }, []);

  const q = buscar.trim().toLowerCase();
  const lista = useMemo(() => (datos?.imagenes || []).filter((i) => !q || i.nombre.toLowerCase().includes(q)), [datos, q]);

  function terminado({ subidas, errores }) {
    setError(errores.join(' '));
    if (subidas.length) {
      setElegida(subidas[0].ref); // la primera que se subió queda elegida
      setAviso(subidas.length === 1 ? `Se subió «${subidas[0].nombre}».` : `Se subieron ${subidas.length} imágenes.`);
      cargar();
    } else setAviso('');
  }

  const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onCerrar(); } };

  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal modal-config modal-selector-imagen" role="dialog" aria-modal="true" aria-label="Elegir una imagen" ref={caja} tabIndex={-1} onKeyDown={tecla}>
        <div className="cfg-cabecera">
          <div><h2>Elegir una imagen</h2><p className="ayuda cfg-nombre">Biblioteca del sistema · {datos ? `${datos.imagenes.length} ${datos.imagenes.length === 1 ? 'imagen' : 'imágenes'}` : 'cargando…'}</p></div>
        </div>
        <div className="cfg-cuerpo">
          <ZonaSubida compacta datos={datos} onTerminado={terminado} />
          {(error || errorCarga) && <div className="error" role="alert">{error || errorCarga}</div>}
          {aviso && !error && <div className="ok-caja" role="status">✓ {aviso}</div>}
          {datos?.imagenes.length > 0 && (
            <input className="opciones-buscar img-buscar" type="search" placeholder="Buscar por nombre…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar imagen" />
          )}
          {datos && datos.imagenes.length === 0 && <div className="vacio">Todavía no hay imágenes. Sube la primera arrastrándola arriba.</div>}
          {datos && datos.imagenes.length > 0 && lista.length === 0 && <div className="vacio">Ninguna imagen se llama «{buscar}».</div>}
          <div className="img-selector-grilla" role="listbox" aria-label="Imágenes">
            {lista.map((i) => (
              <button key={i.ref} type="button" role="option" aria-selected={i.ref === elegida} className={`img-opcion${i.ref === elegida ? ' elegida' : ''}`}
                onClick={() => setElegida(i.ref)} onDoubleClick={() => onElegir(i.ref)} title={`${i.nombre} · ${i.ancho}×${i.alto} · ${ETIQUETA_TIPO[i.tipo] || ''} · ${formatoBytes(i.tamano)}`}>
                <VistaImagen imagen={i} />
                <span className="img-opcion-nombre">{i.nombre}</span>
                <small>{i.ancho}×{i.alto}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="cfg-pie">
          <span className="ayuda">{elegida && datos?.imagenes.find((i) => i.ref === elegida) ? `Elegida: ${datos.imagenes.find((i) => i.ref === elegida).nombre}` : 'Haz clic en una imagen para elegirla. Doble clic la usa de inmediato.'}</span>
          <div className="cfg-acciones">
            <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="btn btn-primario" disabled={!elegida || !datos?.imagenes.some((i) => i.ref === elegida)} onClick={() => onElegir(elegida)}>Usar esta imagen</button>
          </div>
        </div>
      </div>
    </div>
  );
}
