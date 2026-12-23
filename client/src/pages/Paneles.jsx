import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { get, post, del, patch } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import Miniatura from '../components/Miniatura.jsx';
import ImportarTablero from '../components/ImportarTablero.jsx';
import ConfiguracionPanel, { IconoConfig } from '../components/ConfiguracionPanel.jsx';
import Selector from '../components/Selector.jsx';
import { confirmar } from '../components/Dialogos.jsx';

const ORDENES = {
  nombre: { etiqueta: 'Nombre', comparar: (a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) },
  reciente: { etiqueta: 'Modificados recién', comparar: (a, b) => b.modificado.localeCompare(a.modificado) },
  widgets: { etiqueta: 'Más widgets', comparar: (a, b) => b.n_widgets - a.n_widgets },
};

// El navegador guarda el archivo: se arma desde el JSON que entrega el servidor.
function descargar(tablero) {
  const nombre = tablero.nombre.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'tablero';
  const url = URL.createObjectURL(new Blob([JSON.stringify(tablero, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = `${nombre}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Paneles() {
  const { puedeEditar, usuario } = useAuth();
  const navegar = useNavigate();
  const [paneles, setPaneles] = useState(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [nombre, setNombre] = useState('');
  const [creando, setCreando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [configurando, setConfigurando] = useState(null); // tablero
  const [filtroDueno, setFiltroDueno] = useState('todos'); // todos | mios | conmigo
  const [origenes, setOrigenes] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [buscar, setBuscar] = useState('');
  const [orden, setOrden] = useState('nombre');

  const cargar = useCallback(() => {
    get('/paneles').then((r) => setPaneles(r.paneles)).catch((err) => setError(err.message));
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    if (!puedeEditar) return;
    get('/origenes').then((r) => setOrigenes(r.origenes)).catch(() => {});
    get('/tipos-origen').then((r) => setTipos(r.tipos)).catch(() => {});
  }, [puedeEditar]);

  async function crear(e) {
    e.preventDefault();
    setError('');
    try {
      const r = await post('/paneles', { nombre });
      navegar(`/paneles/${r.id}`, { state: { editar: true } });
    } catch (err) {
      setError(err.message);
    }
  }

  async function eliminar(p) {
    if (!(await confirmar({ titulo: 'Eliminar panel', mensaje: `¿Eliminar el panel «${p.nombre}»? No se puede deshacer.`, peligro: true }))) return;
    try { await del(`/paneles/${p.id}`); setAviso(''); cargar(); } catch (err) { setError(err.message); }
  }

  async function duplicar(p) {
    setError(''); setAviso('');
    try { await post(`/paneles/${p.id}/duplicar`); setAviso(`Se creó «${p.nombre} (copia)».`); cargar(); } catch (err) { setError(err.message); }
  }

  async function exportar(p) {
    setError(''); setAviso('');
    try { descargar((await get(`/paneles/${p.id}/exportar`)).tablero); setAviso(`«${p.nombre}» se guardó como archivo. No incluye claves ni direcciones de servidores.`); } catch (err) { setError(err.message); }
  }

  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return (paneles || [])
      .filter((p) => (filtroDueno === 'mios' ? p.mi_nivel === 'propietario' && p.propietario === usuario.usuario : filtroDueno === 'conmigo' ? p.propietario !== usuario.usuario : true))
      .filter((p) => !q || `${p.nombre} ${p.descripcion}`.toLowerCase().includes(q)).sort(ORDENES[orden].comparar);
  }, [paneles, buscar, orden, filtroDueno, usuario]);

  // Etiqueta de quién lo ve, para reconocer de un vistazo qué está compartido.
  const alcance = (p) => (p.visibilidad === 'lectura' ? 'Todos lo ven' : p.visibilidad === 'edicion' ? 'Todos lo ven · editores editan' : p.n_compartidos > 0 ? `Compartido con ${p.n_compartidos}` : 'Privado');

  // Sectores por grupo (se define en Configuración > General). Sin ningún grupo, la lista se ve plana como siempre.
  const nombresGrupos = useMemo(() => [...new Set((paneles || []).map((p) => p.grupo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })), [paneles]);
  const haySinGrupo = (paneles || []).some((p) => !p.grupo);
  const [grupoVista, setGrupoVista] = useState('__todos'); // '__todos' | '__sin' | nombre del grupo
  const [moviendo, setMoviendo] = useState(null); // panel al que se le está eligiendo grupo
  const [nuevoGrupo, setNuevoGrupo] = useState('');
  async function moverA(p, g) {
    setError(''); setAviso('');
    try { await patch(`/paneles/${p.id}`, { grupo: g.trim() }); setMoviendo(null); setAviso(g.trim() ? `«${p.nombre}» está ahora en el grupo «${g.trim()}».` : `«${p.nombre}» salió de su grupo.`); cargar(); } catch (err) { setError(err.message); }
  }
  const visiblesGrupo = visibles.filter((x) => grupoVista === '__todos' || (grupoVista === '__sin' ? !x.grupo : x.grupo === grupoVista));
  // Grupos que se ofrecen siempre, además de los que ya existen.
  const sugeridos = [...new Set([...nombresGrupos, 'Producción', 'Stock', 'Calidad', 'Personal', 'Otros'])];

  const tarjeta = (p) => (
          <article key={p.id} className={`panel-resumen ${p.visibilidad === 'privado' && p.n_compartidos === 0 ? 'es-privado' : 'es-compartido'}`}>
            <Link to={`/paneles/${p.id}`} className="panel-resumen-enlace">
              <Miniatura bloques={p.miniatura} titulo={p.nombre} />
              <div className="panel-resumen-texto">
                <h3>{p.nombre}</h3>
                <div className="etiquetas">
                  <span className={`etiqueta ${p.visibilidad === 'privado' && p.n_compartidos === 0 ? 'etiqueta-privado' : 'etiqueta-compartido'}`}>{alcance(p)}</span>
                  {p.propietario && p.propietario !== usuario.usuario && <span className="etiqueta">de {p.propietario}</span>}
                  {p.mi_nivel === 'ver' && <span className="etiqueta">Solo lectura</span>}
                </div>
                <p>{p.descripcion || 'Sin descripción'}</p>
                <div className="panel-datos">
                  <span className="panel-dato d-widgets"><i />{p.n_widgets} {p.n_widgets === 1 ? 'widget' : 'widgets'}</span>
                  {p.n_pestanas > 1 && <span className="panel-dato d-pestanas"><i />{p.n_pestanas} pestañas</span>}
                  {p.n_variables > 0 && <span className="panel-dato d-filtros"><i />{p.n_variables} {p.n_variables === 1 ? 'filtro' : 'filtros'}</span>}
                  <span className="panel-dato d-fecha">modificado {p.modificado}</span>
                </div>
              </div>
            </Link>
            {puedeEditar && p.mi_nivel !== 'ver' && (
              <div className="panel-acciones">
                {p.mi_nivel === 'propietario' && <button className="btn btn-secundario btn-chico btn-icono a-config" onClick={() => setConfigurando(p)}><IconoConfig tam={13} /> Configuración</button>}
                {p.mi_nivel === 'propietario' && <button className="btn btn-secundario btn-chico" onClick={() => { setMoviendo(moviendo?.id === p.id ? null : p); setNuevoGrupo(p.grupo || ''); }} aria-expanded={moviendo?.id === p.id}>Grupo</button>}
                <button className="btn btn-secundario btn-chico a-dup" onClick={() => duplicar(p)}>Duplicar</button>
                <button className="btn btn-secundario btn-chico a-exp" onClick={() => exportar(p)}>Exportar</button>
                {p.mi_nivel === 'propietario' && <button className="btn btn-peligro btn-chico" onClick={() => eliminar(p)} aria-label={`Eliminar ${p.nombre}`}>Eliminar</button>}
              </div>
            )}
            {moviendo?.id === p.id && (
              <form className="mover-grupo" onSubmit={(e) => { e.preventDefault(); moverA(p, nuevoGrupo); }}>
                <input list="grupos-lista" value={nuevoGrupo} maxLength={40} autoFocus placeholder="Elige o escribe un grupo" onChange={(e) => setNuevoGrupo(e.target.value)} aria-label="Grupo del panel" />
                <datalist id="grupos-lista">{sugeridos.map((g) => <option key={g} value={g} />)}</datalist>
                <button className="btn btn-primario btn-chico">Mover</button>
                {p.grupo && <button type="button" className="btn btn-secundario btn-chico" onClick={() => moverA(p, '')}>Quitar del grupo</button>}
              </form>
            )}
          </article>
  );

  return (
    <div>
      <div className="encabezado">
        <div className="titulo-con-icono">
          <span className="titulo-icono" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="3" width="7.5" height="5" rx="2" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="11" width="7.5" height="10" rx="2" /></svg></span>
          <div><h1>Paneles</h1><p className="ayuda">Tableros con gráficos alimentados por tus orígenes de datos</p></div>
        </div>
        {puedeEditar && !creando && (
          <div className="acciones-encabezado">
            <button className="btn btn-secundario" onClick={() => setImportando(true)}>Importar</button>
            <button className="btn btn-primario" onClick={() => setCreando(true)}>+ Nuevo panel</button>
          </div>
        )}
      </div>
      {error && <div className="error">{error}</div>}
      {aviso && <div className="aviso" role="status">{aviso}</div>}
      {creando && (
        <form className="formulario-linea" onSubmit={crear}>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre del panel" maxLength={80} autoFocus required />
          <button className="btn btn-primario">Crear</button>
          <button type="button" className="btn btn-secundario" onClick={() => { setCreando(false); setNombre(''); }}>Cancelar</button>
        </form>
      )}
      {paneles?.length > 0 && (
        <div className="barra-galeria">
          <input className="opciones-buscar buscador" placeholder="Buscar tablero…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar tablero" />
          <label className="orden">Ordenar por
            <Selector value={orden} onChange={(e) => setOrden(e.target.value)}>
              {Object.entries(ORDENES).map(([k, o]) => <option key={k} value={k}>{o.etiqueta}</option>)}
            </Selector>
          </label>
          <label className="orden">Mostrar
            <Selector value={filtroDueno} onChange={(e) => setFiltroDueno(e.target.value)}>
              <option value="todos">Todos</option>
              <option value="mios">Los míos</option>
              <option value="conmigo">Compartidos conmigo</option>
            </Selector>
          </label>
          <span className="ayuda">{visibles.length} de {paneles.length}</span>
        </div>
      )}
      {paneles?.length === 0 && <div className="vacio">Todavía no hay paneles.{puedeEditar && ' Crea el primero con «Nuevo panel» o importa uno desde un archivo.'}</div>}
      {paneles?.length > 0 && visibles.length === 0 && <div className="vacio">Ningún tablero coincide con «{buscar}».</div>}
      {nombresGrupos.length > 0 && paneles?.length > 0 && (
        <div className="grupo-pestanas-lista" role="tablist" aria-label="Grupos de paneles">
          <button type="button" role="tab" aria-selected={grupoVista === '__todos'} className={`grupo-tab${grupoVista === '__todos' ? ' activa' : ''}`} onClick={() => setGrupoVista('__todos')}>Todos <span>{paneles.length}</span></button>
          {nombresGrupos.map((g) => (
            <button key={g} type="button" role="tab" aria-selected={grupoVista === g} className={`grupo-tab${grupoVista === g ? ' activa' : ''}`} onClick={() => setGrupoVista(g)}>{g} <span>{paneles.filter((x) => x.grupo === g).length}</span></button>
          ))}
          {haySinGrupo && <button type="button" role="tab" aria-selected={grupoVista === '__sin'} className={`grupo-tab${grupoVista === '__sin' ? ' activa' : ''}`} onClick={() => setGrupoVista('__sin')}>Sin grupo <span>{paneles.filter((x) => !x.grupo).length}</span></button>}
        </div>
      )}
      <div className="lista-paneles galeria">
        {visiblesGrupo.map(tarjeta)}
      </div>
      {configurando && <ConfiguracionPanel panelId={configurando.id} nombre={configurando.nombre} onCerrar={() => { setConfigurando(null); cargar(); }} />}
      {importando && (
        <ImportarTablero origenes={origenes} tipos={tipos} onCancelar={() => setImportando(false)}
          onListo={(r) => { setImportando(false); navegar(`/paneles/${r.id}`, { state: { importado: r.sin_origen } }); }} />
      )}
    </div>
  );
}
