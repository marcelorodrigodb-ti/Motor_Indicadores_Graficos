import { useEffect } from 'react';
import { CuerpoWidget } from './WidgetCard.jsx';

// Un widget a pantalla casi completa. Esc o clic fuera lo cierran.
export default function Ampliado({ widget, datos, onCerrar }) {
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal ampliado" role="dialog" aria-modal="true" aria-label={widget.titulo}>
        <div className="ampliado-cabecera">
          <h2>{widget.titulo}</h2>
          <button type="button" className="btn btn-secundario btn-chico" onClick={onCerrar} autoFocus>Cerrar (Esc)</button>
        </div>
        <div className="ampliado-cuerpo"><CuerpoWidget widget={widget} datos={datos} /></div>
      </div>
    </div>
  );
}
