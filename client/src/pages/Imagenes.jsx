import { useEffect, useMemo, useState } from 'react';
import { del, patch } from '../lib/api.js';
import { ETIQUETA_TIPO, formatoBytes, urlImagen } from '../lib/imagenes.js';
import { fechaLocal } from '../lib/permisos.js';
import { ZonaSubida, VistaImagen, useBiblioteca } from '../components/BibliotecaImagenes.jsx';
import Selector from '../components/Selector.jsx';
import { avisar, confirmar, pedirTexto } from '../components/Dialogos.jsx';

const ORDENES = {
  reciente: { etiqueta: 'Más recientes', comparar: (a, b) => b.id - a.id },
  nombre: { etiqueta: 'Nombre', comparar: (a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) },
  peso: { etiqueta: 'Más pesadas', comparar: (a, b) => b.tamano - a.tamano },
  usos: { etiqueta: 'Más usadas', comparar: (a, b) => b.n_usos - a.n_usos || b.id - a.id },
};

// Dónde se usa una imagen, dicho con palabras: «1 tablero: «Ventas»», «3 tableros: «A», «B» y 1 que no puedes ver».
function dondeSeUsa(i) {
  if (!i.n_usos) return '';
  const nombres = (i.usada_en || []).map((p) => `«${p.nombre}»`);
  const ocultos = i.n_usos - nombres.length;
  const lista = nombres.length ? `: ${nombres.join(', ')}${ocultos > 0 ? ` y ${ocultos} que no puedes ver` : ''}` : '';
  return `${i.n_usos === 1 ? '1 tablero' : `${i.n_usos} tableros`}${lista}`;
}

// Una imagen a tamaño grande, con sus datos.
function ImagenGrande({ imagen, onCerrar }) {
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [onCerrar]);
  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal img-grande" role="dialog" aria-modal="true" aria-label={imagen.nombre}>
        <div className="ampliado-cabecera">
          <h2 title={imagen.nombre}>{imagen.nombre}</h2>
          <button type="button" className="btn btn-secundario btn-chico" onClick={onCerrar} autoFocus>Cerrar (Esc)</button>
        </div>
        <div className="img-grande-vista"><img src={urlImagen(imagen.ref)} alt={imagen.nombre} /></div>
        <p className="ayuda img-grande-datos">
          {imagen.ancho}×{imagen.alto} px · {ETIQUETA_TIPO[imagen.tipo]} · {formatoBytes(imagen.tamano)} · subida por {imagen.autor || '—'} el {fechaLocal(imagen.creado)}
        </p>
      </div>
    </div>
  );
}

export default function Imagenes() {
  const { datos, error: errorCarga, cargar } = useBiblioteca();
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [buscar, setBuscar] = useState('');
  const [orden, setOrden] = useState('reciente');
  const [grande, setGrande] = useState(null); // imagen abierta a tamaño grande

  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return (datos?.imagenes || []).filter((i) => !q || i.nombre.toLowerCase().includes(q)).sort(ORDENES[orden].comparar);
  }, [datos, buscar, orden]);

  function terminado({ subidas, errores }) {
    setError(errores.join(' '));
    setAviso(subidas.length ? (subidas.length === 1 ? `Se subió «${subidas[0].nombre}».` : `Se subieron ${subidas.length} imágenes.`) : '');
    cargar();
  }

  async function renombrar(i) {
    const nombre = await pedirTexto({ titulo: 'Cambiar el nombre', etiqueta: 'Nombre de la imagen', valor: i.nombre, textoOk: 'Guardar', max: 80 });
    if (!nombre?.trim() || nombre.trim() === i.nombre) return;
    setError(''); setAviso('');
    try { await patch(`/imagenes/${encodeURIComponent(i.ref)}`, { nombre: nombre.trim() }); setAviso('Nombre cambiado.'); cargar(); } catch (err) { setError(err.message); }
  }

  async function eliminar(i) {
    if (i.n_usos > 0) { // en uso: no se ofrece borrar, se explica dónde está
      await avisar({ titulo: 'La imagen está en uso', mensaje: `No se puede eliminar «${i.nombre}» porque ${i.n_usos === 1 ? 'la usa' : 'la usan'} ${dondeSeUsa(i)}. Quítala de ${i.n_usos === 1 ? 'ese tablero' : 'esos tableros'} y vuelve a intentarlo.` });
      return;
    }
    if (!(await confirmar({ titulo: 'Eliminar imagen', mensaje: `¿Eliminar «${i.nombre}»? No se puede deshacer.`, peligro: true }))) return;
    setError(''); setAviso('');
    try { await del(`/imagenes/${encodeURIComponent(i.ref)}`); setAviso(`Se eliminó «${i.nombre}».`); cargar(); } catch (err) { setError(err.message); }
  }

  const usado = datos ? Math.min(100, (datos.total_bytes / datos.max_total_bytes) * 100) : 0;

  return (
    <div>
      <div className="encabezado">
        <div>
          <h1>Imágenes</h1>
          <p className="ayuda">Logos, planos y fotos para usar en tus paneles con el widget «Imagen». Se guardan en la base de datos del sistema.</p>
        </div>
      </div>
      {(error || errorCarga) && <div className="error" role="alert">{error || errorCarga}</div>}
      {aviso && !error && <div className="aviso" role="status">{aviso}</div>}
      <ZonaSubida datos={datos} onTerminado={terminado} />

      {datos && datos.imagenes.length === 0 && <div className="vacio">Todavía no hay imágenes. Sube la primera con la zona de arriba.</div>}
      {datos && datos.imagenes.length > 0 && (
        <>
          <div className="barra-galeria">
            <input className="opciones-buscar buscador" type="search" placeholder="Buscar imagen…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar imagen" />
            <label className="orden">Ordenar por
              <Selector value={orden} onChange={(e) => setOrden(e.target.value)} sinBuscar>
                {Object.entries(ORDENES).map(([k, o]) => <option key={k} value={k}>{o.etiqueta}</option>)}
              </Selector>
            </label>
            <span className="ayuda">{visibles.length} de {datos.imagenes.length}</span>
            <div className="img-cuota" title={`${formatoBytes(datos.total_bytes)} de ${formatoBytes(datos.max_total_bytes)} en total`}>
              <span className="ayuda">{formatoBytes(datos.total_bytes)} de {formatoBytes(datos.max_total_bytes)}</span>
              <div className="img-cuota-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(usado)} aria-label="Espacio usado"><i style={{ width: `${Math.max(usado, 1.5)}%` }} /></div>
            </div>
          </div>
          {visibles.length === 0 && <div className="vacio">Ninguna imagen se llama «{buscar}».</div>}
          <div className="img-grilla">
            {visibles.map((i) => (
              <article key={i.ref} className="img-tarjeta">
                <button type="button" className="img-tarjeta-vista" onClick={() => setGrande(i)} aria-label={`Ver ${i.nombre} en grande`} title="Ver en grande">
                  <VistaImagen imagen={i} />
                </button>
                <div className="img-tarjeta-texto">
                  <strong title={i.nombre}>{i.nombre}</strong>
                  <small>{i.ancho}×{i.alto} · {ETIQUETA_TIPO[i.tipo]} · {formatoBytes(i.tamano)}</small>
                  <div className="etiquetas">
                    <span className={`etiqueta ${i.n_usos ? 'etiqueta-compartido' : ''}`} title={i.n_usos ? `Se usa en ${dondeSeUsa(i)}` : 'Ningún tablero la usa'}>{i.n_usos ? `En ${i.n_usos} ${i.n_usos === 1 ? 'tablero' : 'tableros'}` : 'Sin usar'}</span>
                    {!i.propia && i.autor && <span className="etiqueta">de {i.autor}</span>}
                  </div>
                </div>
                {i.puede_borrar && (
                  <div className="panel-acciones">
                    <button type="button" className="btn btn-secundario btn-chico" onClick={() => renombrar(i)}>Renombrar</button>
                    <button type="button" className="btn btn-peligro btn-chico" onClick={() => eliminar(i)} aria-label={`Eliminar ${i.nombre}`}>Eliminar</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
      {grande && <ImagenGrande imagen={grande} onCerrar={() => setGrande(null)} />}
    </div>
  );
}
