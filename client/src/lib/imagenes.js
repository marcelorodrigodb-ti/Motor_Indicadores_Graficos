// Imágenes de la biblioteca: de dónde se piden, qué tipos se aceptan y cómo se muestran los tamaños.
import { createContext, useContext } from 'react';

export const TIPOS_IMAGEN = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const ACEPTAR_IMAGEN = TIPOS_IMAGEN.join(',');
export const ETIQUETA_TIPO = { 'image/png': 'PNG', 'image/jpeg': 'JPG', 'image/webp': 'WebP', 'image/gif': 'GIF' };

// La dirección de una imagen se arma con su nombre secreto (ref). Es la normal dentro del sistema…
export const urlImagen = (ref) => `/api/imagenes/${encodeURIComponent(ref)}`;
// …y dentro de una presentación pública es otra: cuelga del enlace de la presentación (y respeta su contraseña).
export const urlImagenPublica = (token) => (ref) => `/api/publico/${encodeURIComponent(token)}/imagenes/${encodeURIComponent(ref)}`;

export const ContextoImagenes = createContext(urlImagen);
export const useUrlImagen = () => useContext(ContextoImagenes);

export function formatoBytes(n) {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toLocaleString('es-CL', { maximumFractionDigits: n < 10240 ? 1 : 0 })} KB`;
  return `${(n / 1024 / 1024).toLocaleString('es-CL', { maximumFractionDigits: 1 })} MB`;
}

// El nombre que se propone para un archivo: sin la extensión.
export const nombreSinExtension = (archivo) => String(archivo?.name || 'Imagen').replace(/\.[A-Za-z0-9]{1,5}$/, '').trim() || 'Imagen';
