import { useEffect, useMemo, useRef, useState } from 'react';
import { get, patch, put } from '../lib/api.js';
import { ROLES, VISIBILIDADES, fechaLocal, filaDe, permisoTrasEditar, permisoTrasVer, restringida, resumenDe } from '../lib/permisos.js';
import { confirmar } from './Dialogos.jsx';
import Selector from './Selector.jsx';
import { COLORES_PANEL, ICONOS_PANEL, IconoPanel } from '../lib/aspectoPanel.jsx';

export const ACTUALIZACIONES = [[1, 'Cada minuto'], [2, 'Cada 2 minutos'], [5, 'Cada 5 minutos'], [10, 'Cada 10 minutos'], [15, 'Cada 15 minutos'], [30, 'Cada 30 minutos'], [60, 'Cada hora']];

export const IconoConfig = ({ tam = 15 }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

// Lo que está guardado de los permisos, en un texto para saber si algo cambió.
const firma = (visibilidad, elegidos) => JSON.stringify([visibilidad, Object.entries(elegidos).map(([id, n]) => [Number(id), n]).sort((a, b) => a[0] - b[0])]);

// Cuánto puede hacer una persona, dicho con palabras (debajo de su nombre).
function estadoDe(f) {
  if (f.fijo) return f.propio ? 'Quien creó el panel' : 'Tiene acceso total';
  if (f.efectivo === 'editar') return f.explicito === 'editar' ? 'Puede editar' : 'Edita por el acceso general';
  if (f.efectivo === 'ver') return restringida(f) ? 'Solo puede ver: se le quitó editar' : f.explicito ? 'Puede ver' : 'Lo ve por el acceso general';
  return 'Sin acceso';
}

const sugerenciaVer = (f) => (f.fijo ? 'Tiene acceso total: siempre lo ve.' : f.general ? 'Lo ve por el acceso general del panel.' : undefined);
const sugerenciaEditar = (f) => (f.fijo ? 'Tiene acceso total: siempre puede editarlo.'
  : f.rol === 'lector' ? 'Su usuario es de solo lectura: no puede editar tableros.'
    : f.general === 'editar' ? (f.edita ? 'Edita por el acceso general. Si lo apagas, solo podrá ver este panel.' : 'Solo puede ver. Enciéndelo para que vuelva a editar.') : undefined);

// Configuración de un panel: quién puede verlo o editarlo (por persona) y sus datos generales. La usan quien lo creó y los administradores.
export default function ConfiguracionPanel({ panelId, nombre: nombreInicial, inicial = 'permisos', onCerrar, onCambio }) {
  const [pestana, setPestana] = useState(inicial);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [info, setInfo] = useState(null); // propietario, fechas y contenido del panel
  const [personas, setPersonas] = useState([]);
  // Permisos
  const [visibilidad, setVisibilidad] = useState('privado');
  const [elegidos, setElegidos] = useState({}); // usuario_id -> 'ver' | 'editar' (permiso propio en este panel)
  const [guardados, setGuardados] = useState(''); // lo último guardado (firma)
  const [buscar, setBuscar] = useState('');
  // General
  const [nombre, setNombre] = useState(nombreInicial || '');
  const [descripcion, setDescripcion] = useState('');
  const [actualizar, setActualizar] = useState(1);
  const [grupo, setGrupo] = useState('');
  const [color, setColor] = useState('');
  const [icono, setIcono] = useState('');
  const [etiquetas, setEtiquetas] = useState([]);
  const [filtrosCompleto, setFiltrosCompleto] = useState(false);
  const [etiquetaNueva, setEtiquetaNueva] = useState('');
  const [grupos, setGrupos] = useState([]); // grupos que ya existen, para sugerirlos
  const [general, setGeneral] = useState({ nombre: nombreInicial || '', descripcion: '', actualizar: 1, grupo: '', aspecto: '' });
  const caja = useRef(null);

  useEffect(() => {
    let vivo = true;
    Promise.all([get(`/paneles/${panelId}/acceso`), get('/usuarios-lista')]).then(([a, u]) => {
      if (!vivo) return;
      const e = Object.fromEntries(a.usuarios.map((x) => [x.usuario_id, x.nivel]));
      setInfo(a);
      setPersonas(u.usuarios);
      setVisibilidad(a.visibilidad);
      setElegidos(e);
      setGuardados(firma(a.visibilidad, e));
      setNombre(a.nombre);
      setDescripcion(a.descripcion);
      setActualizar(a.actualizar_min ?? 1);
      setGrupo(a.grupo || ''); setColor(a.color || ''); setIcono(a.icono || ''); setEtiquetas(a.etiquetas || []); setFiltrosCompleto(a.filtros_completo === true);
      setGeneral({ nombre: a.nombre, descripcion: a.descripcion, actualizar: a.actualizar_min ?? 1, grupo: a.grupo || '', aspecto: JSON.stringify([a.color || '', a.icono || '', a.etiquetas || [], a.filtros_completo === true]) });
      get('/paneles').then((r) => setGrupos([...new Set(r.paneles.map((p) => p.grupo).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'es')))).catch(() => {});
      setCargando(false);
    }).catch((err) => { if (vivo) { setError(err.message); setCargando(false); } });
    return () => { vivo = false; };
  }, [panelId]);
  useEffect(() => { caja.current?.focus(); }, []);

  const filas = useMemo(() => {
    const peso = (f) => (f.propio ? 0 : f.rol === 'admin' ? 1 : 2); // primero quien lo creó, luego los administradores y el resto por nombre
    return personas.map((p) => filaDe(p, { visibilidad, propietarioId: info?.propietario_id ?? null, elegidos }))
      .sort((a, b) => peso(a) - peso(b) || a.usuario.localeCompare(b.usuario, 'es', { sensitivity: 'base' }));
  }, [personas, visibilidad, elegidos, info]);
  const q = buscar.trim().toLowerCase();
  const visibles = q ? filas.filter((f) => f.usuario.toLowerCase().includes(q)) : filas;
  const resumen = resumenDe(filas);

  const sucioPermisos = !cargando && !!info && firma(visibilidad, elegidos) !== guardados;
  const sucioGeneral = !cargando && !!info && (nombre !== general.nombre || descripcion !== general.descripcion || actualizar !== general.actualizar || grupo.trim() !== general.grupo || JSON.stringify([color, icono, etiquetas, filtrosCompleto]) !== general.aspecto);

  const poner = (id, nivel) => { setAviso(''); setElegidos((e) => { const n = { ...e }; if (nivel) n[id] = nivel; else delete n[id]; return n; }); };
  const cambiarVisibilidad = (v) => { setAviso(''); setVisibilidad(v); };

  async function guardarPermisos() {
    setGuardando(true); setError(''); setAviso('');
    try {
      await put(`/paneles/${panelId}/acceso`, { visibilidad, usuarios: Object.entries(elegidos).map(([id, nivel]) => ({ usuario_id: Number(id), nivel })) });
      setGuardados(firma(visibilidad, elegidos));
      setAviso('Permisos guardados.');
    } catch (e) { setError(e.message); } finally { setGuardando(false); }
  }

  async function guardarGeneral(ev) {
    ev.preventDefault();
    const n = nombre.trim();
    const d = descripcion.trim();
    setGuardando(true); setError(''); setAviso('');
    try {
      await patch(`/paneles/${panelId}`, { nombre: n, descripcion: d, actualizar_min: actualizar, grupo: grupo.trim(), color, icono, etiquetas, filtros_completo: filtrosCompleto });
      setNombre(n); setDescripcion(d); setGrupo(grupo.trim());
      setGeneral({ nombre: n, descripcion: d, actualizar, grupo: grupo.trim(), aspecto: JSON.stringify([color, icono, etiquetas]) });
      setInfo((i) => ({ ...i, modificado: new Date().toISOString().slice(0, 19).replace('T', ' ') })); // misma hora (UTC) que guarda el servidor
      onCambio?.({ nombre: n, descripcion: d, actualizar_min: actualizar, grupo: grupo.trim(), color, icono, etiquetas, filtros_completo: filtrosCompleto });
      setAviso('Datos guardados.');
    } catch (e) { setError(e.message); } finally { setGuardando(false); }
  }

  async function cerrar() {
    if ((sucioPermisos || sucioGeneral) && !(await confirmar({ titulo: 'Cambios sin guardar', mensaje: 'Si cierras ahora, se pierden los cambios que no guardaste.', textoOk: 'Cerrar sin guardar', peligro: true }))) return;
    onCerrar();
  }

  const elegirPestana = (p) => { setPestana(p); setAviso(''); setError(''); };
  const estado = (sucio) => (sucio ? <span className="ayuda" role="status">Hay cambios sin guardar.</span> : <span className="cfg-ok" role="status">{aviso && `✓ ${aviso}`}</span>);

  const permisos = (
    <section className="cfg-seccion" role="tabpanel" aria-label="Permisos">
      <div className="cfg-cuerpo">
        <div className="cfg-bloque">
          <h3>Acceso general</h3>
          <p className="ayuda">Lo que puede hacer con este panel cualquier usuario que no tenga un permiso propio.</p>
          <div className="cfg-general" role="radiogroup" aria-label="Acceso general">
            {VISIBILIDADES.map(([v, titulo, ayuda]) => (
              <label key={v} className={`opcion-radio${visibilidad === v ? ' marcada' : ''}`}>
                <input type="radio" name="visibilidad" value={v} checked={visibilidad === v} onChange={() => cambiarVisibilidad(v)} />
                <span><strong>{titulo}</strong><small>{ayuda}</small></span>
              </label>
            ))}
          </div>
        </div>

        <div className="cfg-bloque">
          <div className="cfg-titulo-fila">
            <h3>Permisos por persona</h3>
            {filas.length > 8 && <input className="opciones-buscar" placeholder="Buscar persona…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar persona" />}
          </div>
          <p className="ayuda">
            {visibilidad === 'privado' && 'Activa «Ver» para quien debe verlo y «Editar» para quien además puede modificarlo. Editar incluye ver.'}
            {visibilidad === 'lectura' && 'Con este acceso general todos ya lo ven: aquí solo elige a quién dejar editarlo.'}
            {visibilidad === 'edicion' && 'Con este acceso general todos lo ven y los editores lo editan: aquí solo apaga «Editar» a quien deba quedar en solo lectura.'}
          </p>
          <div className="cfg-tabla" role="table" aria-label="Permisos por persona">
            <div className="cfg-fila cfg-fila-cab" role="row">
              <span role="columnheader">Persona</span><span role="columnheader">Ver</span><span role="columnheader">Editar</span>
            </div>
            {visibles.map((f) => (
              <div key={f.id} className="cfg-fila" role="row">
                <span className="cfg-persona" role="cell">
                  <span className="avatar chico" aria-hidden="true">{f.usuario.slice(0, 1).toUpperCase()}</span>
                  <span className="cfg-persona-texto">
                    <strong>{f.usuario}</strong>
                    <small>{ROLES[f.rol]} · {estadoDe(f)}</small>
                  </span>
                  {f.propio && <span className="etiqueta etiqueta-compartido">Propietario</span>}
                </span>
                <label className="cfg-celda" role="cell" title={sugerenciaVer(f)}>
                  <input type="checkbox" className="interruptor" checked={f.ve} disabled={f.verBloqueado} aria-label={`${f.usuario}: puede ver`}
                    onChange={() => poner(f.id, permisoTrasVer(f))} />
                </label>
                <label className="cfg-celda" role="cell" title={sugerenciaEditar(f)}>
                  <input type="checkbox" className="interruptor" checked={f.edita} disabled={f.editarBloqueado} aria-label={`${f.usuario}: puede editar`}
                    onChange={() => poner(f.id, permisoTrasEditar(f))} />
                </label>
              </div>
            ))}
            {visibles.length === 0 && <p className="ayuda cfg-vacio">{filas.length === 0 ? 'Todavía no hay usuarios.' : 'Nadie coincide con la búsqueda.'}</p>}
          </div>
          {filas.length <= 1 && <p className="ayuda">No hay otros usuarios todavía. Un administrador puede crearlos en «Usuarios».</p>}
          <div className="cfg-resumen" aria-live="polite">
            <span className="cfg-chip cfg-chip-editan">{resumen.editan} {resumen.editan === 1 ? 'puede editar' : 'pueden editar'}</span>
            <span className="cfg-chip cfg-chip-ven">{resumen.ven} {resumen.ven === 1 ? 'solo puede ver' : 'solo pueden ver'}</span>
            <span className="cfg-chip cfg-chip-sin">{resumen.sin} sin acceso</span>
          </div>
          <p className="ayuda cfg-nota">Eliminar el panel o cambiar estos permisos solo pueden hacerlo quien lo creó y los administradores.</p>
        </div>
      </div>
      {error && <div className="error cfg-error" role="alert">{error}</div>}
      <div className="cfg-pie">
        {estado(sucioPermisos)}
        <div className="cfg-acciones">
          <button className="btn btn-secundario" onClick={cerrar}>Cerrar</button>
          <button className="btn btn-primario" disabled={!sucioPermisos || guardando} onClick={guardarPermisos}>{guardando ? 'Guardando…' : 'Guardar permisos'}</button>
        </div>
      </div>
    </section>
  );

  const datos = (
    <form className="cfg-seccion" role="tabpanel" aria-label="General" onSubmit={guardarGeneral}>
      <div className="cfg-cuerpo">
        <label>Nombre del panel
          <input value={nombre} maxLength={80} required onChange={(e) => { setAviso(''); setNombre(e.target.value); }} />
        </label>
        <label>Descripción
          <textarea rows={3} maxLength={300} value={descripcion} placeholder="Para qué sirve este panel (opcional)" onChange={(e) => { setAviso(''); setDescripcion(e.target.value); }} />
          <small className="ayuda cfg-contador">{descripcion.length} / 300</small>
        </label>
        <label>Grupo
          <input list="grupos-paneles" value={grupo} maxLength={40} placeholder="Ej.: Producción, Calidad, TI (vacío = sin grupo)" onChange={(e) => { setAviso(''); setGrupo(e.target.value); }} />
          <datalist id="grupos-paneles">{[...new Set([...grupos, "Producción", "Stock", "Calidad", "Personal", "Otros"])].map((g) => <option key={g} value={g} />)}</datalist>
          <small className="ayuda">En la lista de Paneles, los tableros se ordenan por sectores según su grupo.</small>
        </label>
        <label className="cfg-fila">
          <input type="checkbox" checked={filtrosCompleto} onChange={(e) => { setAviso(''); setFiltrosCompleto(e.target.checked); }} /> Filtros e historial en tamaño completo
          <small className="ayuda">La barra del historial y de los filtros ocupa todo el ancho, con controles más grandes.</small>
        </label>
        <div className="cfg-bloque cfg-aspecto">
          <span className="cfg-etiqueta">Color</span>
          <div className="cfg-colores" role="radiogroup" aria-label="Color del panel">
            <button type="button" role="radio" aria-checked={!color} className={`cfg-color cfg-color-auto${!color ? ' activo' : ''}`} onClick={() => { setAviso(''); setColor(''); }} title="Automático">A</button>
            {COLORES_PANEL.map((x) => <button key={x.valor} type="button" role="radio" aria-checked={color === x.valor} title={x.etiqueta} aria-label={x.etiqueta} className={`cfg-color${color === x.valor ? ' activo' : ''}`} style={{ background: x.hex }} onClick={() => { setAviso(''); setColor(x.valor); }} />)}
          </div>
          <span className="cfg-etiqueta">Icono</span>
          <div className="cfg-iconos" role="radiogroup" aria-label="Icono del panel">
            {ICONOS_PANEL.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={(icono || 'tablero') === k} title={t} aria-label={t} className={`cfg-icono${(icono || 'tablero') === k ? ' activo' : ''}`} onClick={() => { setAviso(''); setIcono(k === 'tablero' ? '' : k); }}><IconoPanel nombre={k} tam={18} /></button>)}
          </div>
          <span className="cfg-etiqueta">Etiquetas <small className="ayuda">(hasta 5)</small></span>
          <div className="cfg-chips">
            {etiquetas.map((t) => <span key={t} className="pn-chip pn-chip-edit">{t}<button type="button" aria-label={`Quitar etiqueta ${t}`} onClick={() => { setAviso(''); setEtiquetas(etiquetas.filter((x) => x !== t)); }}>×</button></span>)}
            {etiquetas.length < 5 && (
              <input value={etiquetaNueva} maxLength={20} placeholder="Escribe y pulsa Enter" aria-label="Nueva etiqueta"
                onChange={(e) => setEtiquetaNueva(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); const t = etiquetaNueva.trim(); if (t && !etiquetas.includes(t)) { setAviso(''); setEtiquetas([...etiquetas, t]); } setEtiquetaNueva(''); } }} />
            )}
          </div>
        </div>
        <div className="cfg-bloque">
          <label>Actualización de los datos
            <Selector value={actualizar} onChange={(e) => { setAviso(''); setActualizar(Number(e.target.value)); }} sinBuscar>
              {ACTUALIZACIONES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </Selector>
          </label>
          <small className="ayuda">Cada cuánto el servidor vuelve a leer los datos de este panel. Es una sola lectura para todas las personas (y las presentaciones públicas): nadie puede forzar otra, y cada panel muestra la hora de su próxima actualización.</small>
        </div>
        <dl className="cfg-info">
          <div><dt>Propietario</dt><dd>{info?.propietario || 'Sin propietario'}</dd></div>
          <div><dt>Contenido</dt><dd>{info?.n_widgets} {info?.n_widgets === 1 ? 'widget' : 'widgets'} · {info?.n_pestanas} {info?.n_pestanas === 1 ? 'pestaña' : 'pestañas'} · {info?.n_variables} {info?.n_variables === 1 ? 'filtro' : 'filtros'}</dd></div>
          <div><dt>Creado</dt><dd>{fechaLocal(info?.creado)}</dd></div>
          <div><dt>Última modificación</dt><dd>{fechaLocal(info?.modificado)}</dd></div>
        </dl>
      </div>
      {error && <div className="error cfg-error" role="alert">{error}</div>}
      <div className="cfg-pie">
        {estado(sucioGeneral)}
        <div className="cfg-acciones">
          <button type="button" className="btn btn-secundario" onClick={cerrar}>Cerrar</button>
          <button className="btn btn-primario" disabled={!sucioGeneral || guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
      </div>
    </form>
  );

  // Si no se pudo leer el panel (por ejemplo, ya no existe o no es de esta persona) solo se muestra el motivo.
  const sinDatos = (
    <div className="cfg-seccion">
      <div className="cfg-cuerpo"><div className="error" role="alert">{error || 'No se pudo leer la configuración del panel.'}</div></div>
      <div className="cfg-pie"><span /><div className="cfg-acciones"><button className="btn btn-secundario" onClick={cerrar}>Cerrar</button></div></div>
    </div>
  );

  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <div className="modal modal-config" role="dialog" aria-modal="true" aria-label={`Configuración de ${general.nombre}`} ref={caja} tabIndex={-1}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } }}>
        <div className="cfg-cabecera">
          <span className="cfg-icono"><IconoConfig tam={20} /></span>
          <div>
            <h2>Configuración</h2>
            <p className="ayuda cfg-nombre">{general.nombre}</p>
          </div>
          <button className="icono" onClick={cerrar} aria-label="Cerrar">✕</button>
        </div>
        <div className="cfg-tabs" role="tablist">
          <button role="tab" aria-selected={pestana === 'permisos'} onClick={() => elegirPestana('permisos')}>Permisos{sucioPermisos && <i className="cfg-punto" title="Hay cambios sin guardar" />}</button>
          <button role="tab" aria-selected={pestana === 'general'} onClick={() => elegirPestana('general')}>General{sucioGeneral && <i className="cfg-punto" title="Hay cambios sin guardar" />}</button>
        </div>
        {cargando ? <div className="cfg-cuerpo"><p className="ayuda">Cargando…</p></div> : !info ? sinDatos : pestana === 'permisos' ? permisos : datos}
      </div>
    </div>
  );
}
