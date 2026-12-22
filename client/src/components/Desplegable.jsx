import { useEffect, useRef, useState } from 'react';

// Botón que abre un panel flotante. Se cierra con Esc o al hacer clic fuera.
export default function Desplegable({ etiqueta, titulo, icono, children, clase = '' }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);
  useEffect(() => {
    if (!abierto) return undefined;
    // Las listas y calendarios propios se dibujan fuera de la caja (en el <body>): no cuentan como «clic fuera».
    const fuera = (e) => { if (!caja.current?.contains(e.target) && !e.target.closest?.('.fecha-panel, .selector-lista, .color-panel')) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape' && !document.querySelector('.fecha-panel, .selector-lista, .color-panel')) setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);
  return (
    <div className={`desplegable ${clase}`} ref={caja}>
      <button type="button" className="desplegable-boton" aria-expanded={abierto} aria-haspopup="true" title={titulo} onClick={() => setAbierto(!abierto)}>
        {icono && <span className="desplegable-icono" aria-hidden="true">{icono}</span>}
        <span className="desplegable-texto">{etiqueta}</span>
        <span className="desplegable-flecha" aria-hidden="true">▾</span>
      </button>
      {abierto && <div className="desplegable-panel">{typeof children === 'function' ? children(() => setAbierto(false)) : children}</div>}
    </div>
  );
}
