import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { get } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';

const SEVERIDAD = { critica: 'Crítica', aviso: 'Aviso', info: 'Informativa' };
const hace = (ms) => {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return 'hace un momento';
  if (m < 60) return `hace ${m} min`;
  if (m < 1440) return `hace ${Math.round(m / 60)} h`;
  return `hace ${Math.round(m / 1440)} d`;
};

// Campana de la barra superior: cuántas alertas están disparadas ahora. Se actualiza sola cada minuto.
export default function CampanaAlertas() {
  const { puedeEditar } = useAuth();
  const [resumen, setResumen] = useState(null);
  const [abierta, setAbierta] = useState(false);
  const caja = useRef(null);

  useEffect(() => {
    let vivo = true;
    const leer = () => { if (!document.hidden) get('/alertas/resumen').then((r) => vivo && setResumen(r)).catch(() => {}); };
    leer();
    const t = setInterval(leer, 60000);
    document.addEventListener('visibilitychange', leer);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', leer); };
  }, []);

  useEffect(() => {
    if (!abierta) return undefined;
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierta(false); };
    const tecla = (e) => { if (e.key === 'Escape') setAbierta(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierta]);

  if (!resumen || (!resumen.activas && !puedeEditar)) return null;
  const n = resumen.disparadas.length;
  const critica = resumen.disparadas.some((d) => d.severidad === 'critica');
  return (
    <div className="campana" ref={caja}>
      <button className={`campana-boton ${n ? (critica ? 'con-critica' : 'con-alertas') : ''}`} onClick={() => setAbierta(!abierta)}
        aria-label={n ? `${n} ${n === 1 ? 'alerta disparada' : 'alertas disparadas'}` : 'Alertas: todo normal'} aria-expanded={abierta} aria-haspopup="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {n > 0 && <span className="campana-numero">{n}</span>}
      </button>
      {abierta && (
        <div className="campana-panel" role="dialog" aria-label="Alertas">
          <strong>{n ? `${n} ${n === 1 ? 'alerta disparada' : 'alertas disparadas'}` : 'Todo en orden'}</strong>
          {n === 0 && <p className="ayuda">{resumen.activas} {resumen.activas === 1 ? 'alerta vigilando' : 'alertas vigilando'}{resumen.con_error ? ` · ${resumen.con_error} con error` : ''}.</p>}
          <ul>
            {resumen.disparadas.map((d) => (
              <li key={d.id} className={`sev-${d.severidad}`}>
                <span className="punto-sev" aria-hidden="true" />
                <div><span>{d.nombre}</span><small>{SEVERIDAD[d.severidad]}{d.desde ? ` · ${hace(d.desde)}` : ''}</small></div>
              </li>
            ))}
          </ul>
          {resumen.con_error > 0 && n > 0 && <p className="ayuda">{resumen.con_error} con error al evaluarse.</p>}
          {puedeEditar && <Link to="/alertas" onClick={() => setAbierta(false)}>Ver todas las alertas →</Link>}
        </div>
      )}
    </div>
  );
}
