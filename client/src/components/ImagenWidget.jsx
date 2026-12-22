import { useEffect, useState } from 'react';
import { useUrlImagen } from '../lib/imagenes.js';

const AJUSTES = { contener: 'contener', cubrir: 'cubrir', estirar: 'estirar' };

// El contenido de un widget de tipo «Imagen»: la imagen elegida de la biblioteca, acomodada según el ajuste.
export default function ImagenWidget({ config }) {
  const url = useUrlImagen();
  const ref = config?.imagen || '';
  const [fallo, setFallo] = useState(false);
  useEffect(() => { setFallo(false); }, [ref]);

  if (!ref) return <div className="widget-estado">Elige una imagen en el editor.</div>;
  if (fallo) return <div className="widget-estado">No se pudo mostrar la imagen. Puede que ya no exista.</div>;
  return (
    <div className="imagen-widget">
      <img src={url(ref)} alt={config.alt || ''} className={`ajuste-${AJUSTES[config.ajuste_imagen] || 'contener'}`} draggable={false} onError={() => setFallo(true)} />
    </div>
  );
}
