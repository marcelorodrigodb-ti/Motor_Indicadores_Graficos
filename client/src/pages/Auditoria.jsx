import { useCallback, useEffect, useState } from 'react';
import { get } from '../lib/api.js';

const ETIQUETAS = {
  login: ['Ingreso', 'ok'], login_fallido: ['Ingreso fallido', 'peligro'], logout: ['Salida', 'neutro'], clave_cambiada: ['Cambio de clave', 'aviso'],
  usuario_creado: ['Usuario creado', 'aviso'], usuario_modificado: ['Usuario modificado', 'aviso'], usuario_eliminado: ['Usuario eliminado', 'peligro'],
  origen_creado: ['Origen creado', 'aviso'], origen_modificado: ['Origen modificado', 'aviso'], origen_eliminado: ['Origen eliminado', 'peligro'],
  tablero_compartido: ['Tablero compartido', 'aviso'], tablero_configurado: ['Tablero configurado', 'neutro'], tablero_eliminado: ['Tablero eliminado', 'peligro'], tablero_exportado: ['Tablero exportado', 'neutro'], tablero_importado: ['Tablero importado', 'neutro'],
  imagen_subida: ['Imagen subida', 'aviso'], imagen_renombrada: ['Imagen renombrada', 'neutro'], imagen_eliminada: ['Imagen eliminada', 'peligro'],
  presentacion_creada: ['Presentación creada', 'aviso'], presentacion_modificada: ['Presentación modificada', 'aviso'], presentacion_enlace_renovado: ['Enlace renovado', 'aviso'], presentacion_eliminada: ['Presentación eliminada', 'peligro'],
};
const fecha = (ms) => new Date(ms).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

// Quién hizo qué y desde dónde (solo administradores).
export default function Auditoria() {
  const [eventos, setEventos] = useState(null);
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState('');

  const cargar = useCallback((q) => {
    get(`/auditoria?limite=300${q ? `&q=${encodeURIComponent(q)}` : ''}`).then((r) => setEventos(r.eventos)).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    const t = setTimeout(() => cargar(buscar), 250); // espera a que termine de escribir
    return () => clearTimeout(t);
  }, [buscar, cargar]);

  return (
    <div>
      <div className="encabezado">
        <div>
          <h1>Auditoría</h1>
          <p className="ayuda">Registro de lo importante: ingresos (también los fallidos), cambios de usuarios, orígenes y presentaciones, y cuándo se comparte o elimina un tablero. No guarda contraseñas ni consultas.</p>
        </div>
        <button className="btn btn-secundario" onClick={() => cargar(buscar)}>↻ Actualizar</button>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="fila-acciones-pagina">
        <input className="opciones-buscar buscador" placeholder="Buscar por usuario, acción o detalle…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar en la auditoría" />
        {eventos && <span className="ayuda">{eventos.length} {eventos.length === 1 ? 'registro' : 'registros'} (los más recientes primero)</span>}
      </div>
      <div className="tabla-caja">
        <table className="tabla">
          <thead><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Detalle</th><th>Desde</th></tr></thead>
          <tbody>
            {eventos?.map((e) => {
              const [texto, clase] = ETIQUETAS[e.accion] || [e.accion, 'neutro'];
              return (
                <tr key={e.id}>
                  <td>{fecha(e.ts)}</td>
                  <td>{e.usuario || '—'}</td>
                  <td><span className={`pildora pildora-${clase}`}>{texto}</span></td>
                  <td className="celda-ancha">{e.detalle || '—'}</td>
                  <td>{e.ip || '—'}</td>
                </tr>
              );
            })}
            {eventos?.length === 0 && <tr><td colSpan={5} className="vacio-celda">No hay registros{buscar ? ' que coincidan' : ' todavía'}.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
