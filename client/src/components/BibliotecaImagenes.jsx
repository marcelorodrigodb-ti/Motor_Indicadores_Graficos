import { useCallback, useEffect, useRef, useState } from 'react';
import { get, subir } from '../lib/api.js';
import { ACEPTAR_IMAGEN, TIPOS_IMAGEN, formatoBytes, nombreSinExtension, urlImagen } from '../lib/imagenes.js';

// Lo que usan la página «Imágenes» y el selector del editor: la lista de la biblioteca y la zona para subir archivos.

export function useBiblioteca() {
  const [datos, setDatos] = useState(null); // { imagenes, total_bytes, max_bytes, max_total_bytes, tipos }
  const [error, setError] = useState('');
  const cargar = useCallback(() => get('/imagenes').then((r) => { setDatos(r); setError(''); return r; }).catch((e) => { setError(e.message); }), []);
  useEffect(() => { cargar(); }, [cargar]);
  return { datos, error, cargar };
}

// Algunos sistemas no informan el tipo de un archivo: se deduce de su extensión.
const POR_EXTENSION = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
function conTipo(archivo) {
  if (archivo.type) return archivo;
  const tipo = POR_EXTENSION[String(archivo.name).split('.').pop().toLowerCase()];
  return tipo ? new File([archivo], archivo.name, { type: tipo }) : archivo;
}

export const IconoSubir = ({ tam = 22 }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 16V5M7.5 9.5L12 5l4.5 4.5" /><path d="M4 15v2.5A2.5 2.5 0 006.5 20h11a2.5 2.5 0 002.5-2.5V15" />
  </svg>
);

// Dibujo de una imagen de la biblioteca sobre un fondo de cuadros (para que se note la transparencia).
export function VistaImagen({ imagen, className = '' }) {
  const [fallo, setFallo] = useState(false);
  return (
    <div className={`img-vista ${className}`}>
      {fallo ? <span className="ayuda">Sin vista previa</span>
        : <img src={urlImagen(imagen.ref)} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFallo(true)} />}
    </div>
  );
}

// Zona para soltar archivos o elegirlos. Sube de a uno y avisa de cada resultado.
export function ZonaSubida({ datos, onSubida, onTerminado, compacta = false }) {
  const [arrastrando, setArrastrando] = useState(false);
  const [subiendo, setSubiendo] = useState(null); // { actual, total, nombre }
  const entrada = useRef(null);
  const nivel = useRef(0); // dragenter y dragleave se disparan también al pasar por los elementos de adentro

  async function subirArchivos(lista) {
    const archivos = [...lista].map(conTipo);
    if (!archivos.length || subiendo) return;
    const max = datos?.max_bytes ?? 5 * 1024 * 1024;
    const errores = []; const subidas = [];
    for (let i = 0; i < archivos.length; i++) {
      const a = archivos[i];
      if (!TIPOS_IMAGEN.includes(a.type)) { errores.push(`«${a.name}» no es una imagen PNG, JPG, WebP ni GIF.`); continue; }
      if (a.size > max) { errores.push(`«${a.name}» pesa ${formatoBytes(a.size)} y el máximo es ${formatoBytes(max)}.`); continue; }
      setSubiendo({ actual: i + 1, total: archivos.length, nombre: a.name });
      try {
        const r = await subir(`/imagenes?nombre=${encodeURIComponent(nombreSinExtension(a))}`, a);
        subidas.push(r.imagen);
        onSubida?.(r.imagen);
      } catch (err) {
        errores.push(`«${a.name}»: ${err.message}`);
        if (err.status === 429 || err.status === 403 || err.status === 401) break; // seguir no serviría de nada
      }
    }
    setSubiendo(null);
    onTerminado?.({ subidas, errores });
  }

  const alSoltar = (e) => {
    e.preventDefault(); nivel.current = 0; setArrastrando(false);
    if (e.dataTransfer?.files?.length) subirArchivos(e.dataTransfer.files);
  };
  const hayArchivos = (e) => [...(e.dataTransfer?.types || [])].includes('Files');

  return (
    <div className={`zona-subida${compacta ? ' compacta' : ''}${arrastrando ? ' arrastrando' : ''}${subiendo ? ' ocupada' : ''}`}
      onDragEnter={(e) => { if (!hayArchivos(e)) return; e.preventDefault(); nivel.current += 1; setArrastrando(true); }}
      onDragOver={(e) => { if (hayArchivos(e)) e.preventDefault(); }}
      onDragLeave={() => { nivel.current = Math.max(0, nivel.current - 1); if (!nivel.current) setArrastrando(false); }}
      onDrop={alSoltar}>
      <span className="zona-icono"><IconoSubir tam={compacta ? 20 : 28} /></span>
      <div className="zona-texto">
        {subiendo
          ? <strong role="status">Subiendo {subiendo.total > 1 ? `${subiendo.actual} de ${subiendo.total}: ` : ''}{subiendo.nombre}…</strong>
          : <strong>{arrastrando ? 'Suelta las imágenes aquí' : 'Arrastra imágenes hasta aquí'}</strong>}
        <span className="ayuda">PNG, JPG, WebP o GIF · hasta {formatoBytes(datos?.max_bytes ?? 5 * 1024 * 1024)} cada una</span>
      </div>
      <button type="button" className="btn btn-secundario" disabled={!!subiendo} onClick={() => entrada.current?.click()}>Elegir archivos…</button>
      <input ref={entrada} type="file" accept={ACEPTAR_IMAGEN} multiple hidden onChange={(e) => { const l = [...e.target.files]; e.target.value = ''; subirArchivos(l); }} />
    </div>
  );
}
