import { useEffect, useState } from 'react';

const IconoReloj = () => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;

// Fecha y hora en vivo (barra superior y pantalla pública).
export default function Reloj({ className = '' }) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 1000); return () => clearInterval(t); }, []);
  const fecha = ahora.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
  return (
    <div className={`reloj ${className}`} title={ahora.toLocaleString('es-CL', { dateStyle: 'full', timeStyle: 'medium' })}>
      <IconoReloj />
      <span className="reloj-fecha">{fecha}</span>
      <time className="reloj-hora" dateTime={ahora.toISOString()}>{ahora.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
    </div>
  );
}
