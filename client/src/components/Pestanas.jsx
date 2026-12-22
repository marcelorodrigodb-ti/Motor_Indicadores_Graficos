import { useEffect, useRef, useState } from 'react';

const nuevoId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export const nuevaPestana = (nombre) => ({ id: nuevoId(), nombre });

// Pestañas de un panel. Al editar: doble clic para renombrar, «+» para agregar y «Quitar pestaña».
export default function Pestanas({ pestanas, activa, onElegir, editando, onCambiar, onQuitar }) {
  const [renombrando, setRenombrando] = useState(null);
  const campo = useRef(null);
  useEffect(() => { if (renombrando) campo.current?.select(); }, [renombrando]);
  useEffect(() => { if (!editando) setRenombrando(null); }, [editando]);

  const renombrar = (id, nombre) => {
    const limpio = nombre.trim().slice(0, 40);
    if (limpio) onCambiar(pestanas.map((p) => (p.id === id ? { ...p, nombre: limpio } : p)));
    setRenombrando(null);
  };

  // Con una sola pestaña y sin edición no hace falta mostrar la barra.
  if (pestanas.length < 2 && !editando) return null;

  return (
    <div className="pestanas" role="tablist" aria-label="Pestañas del panel">
      {pestanas.map((p) => (
        renombrando === p.id ? (
          <div key={p.id} className="pestana-edicion">
            <input ref={campo} className="pestana-nombre" defaultValue={p.nombre} maxLength={40} aria-label="Nombre de la pestaña"
              onBlur={(e) => renombrar(p.id, e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') setRenombrando(null); }} />
          </div>
        ) : (
          <button key={p.id} type="button" role="tab" aria-selected={p.id === activa} className={`pestana${p.id === activa ? ' activa' : ''}`}
            title={editando ? 'Doble clic para renombrar' : undefined}
            onClick={() => onElegir(p.id)} onDoubleClick={() => editando && setRenombrando(p.id)}>
            {p.nombre}
          </button>
        )
      ))}
      {editando && (
        <>
          <button type="button" className="pestana-mas" title="Nueva pestaña" aria-label="Nueva pestaña"
            disabled={pestanas.length >= 12}
            onClick={() => { const n = nuevaPestana(`Pestaña ${pestanas.length + 1}`); onCambiar([...pestanas, n]); onElegir(n.id); setRenombrando(n.id); }}>+ Pestaña</button>
          <div className="pestana-acciones">
            <button type="button" className="btn btn-secundario btn-chico" onClick={() => setRenombrando(activa)}>Renombrar</button>
            {pestanas.length > 1 && <button type="button" className="btn btn-secundario btn-chico" onClick={onQuitar}>Quitar pestaña</button>}
          </div>
        </>
      )}
    </div>
  );
}
