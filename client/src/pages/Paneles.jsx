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

  // Favoritos: se guardan en este navegador, por persona.
  const claveFav = `mg_fav_paneles_${usuario.usuario}`;
  const [favoritos, setFavoritos] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem(claveFav) || '[]')); } catch { return new Set(); } });
  const alternarFav = (id) => setFavoritos((f) => { const n = new Set(f); if (n.has(id)) n.delete(id); else n.add(id); localStorage.setItem(claveFav, JSON.stringify([...n])); return n; });
  const [filtro, setFiltro] = useState('todos'); // todos | favoritos | publicos | privados | editar
  const [vista, setVista] = useState(() => localStorage.getItem('mg_vista_paneles') || 'tarjetas'); // tarjetas | previa | lista
  const elegirVista = (v) => { setVista(v); localStorage.setItem('mg_vista_paneles', v); };
  const [menuId, setMenuId] = useState(null);
  const [grupoVista, setGrupoVista] = useState('__todos'); // '__todos' | '__sin' | nombre del grupo
  const [moviendo, setMoviendo] = useState(null);
  const [nuevoGrupo, setNuevoGrupo] = useState('');

  const esPublico = (p) => p.visibilidad !== 'privado';
  const FILTROS = [
    ['todos', 'Todos', () => true],
    ['favoritos', 'Favoritos', (p) => favoritos.has(p.id)],
    ['publicos', 'Públicos', esPublico],
    ['privados', 'Privados', (p) => !esPublico(p)],
    ['editar', 'Puedo editar', (p) => p.mi_nivel !== 'ver'],
  ];
  const nombresGrupos = useMemo(() => [...new Set((paneles || []).map((p) => p.grupo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })), [paneles]);
  const haySinGrupo = (paneles || []).some((p) => !p.grupo);
  const sugeridos = [...new Set([...nombresGrupos, 'Producción', 'Stock', 'Calidad', 'Personal', 'Otros'])];

  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const pasa = FILTROS.find((f) => f[0] === filtro)[2];
    return (paneles || [])
      .filter(pasa)
      .filter((p) => grupoVista === '__todos' || (grupoVista === '__sin' ? !p.grupo : p.grupo === grupoVista))
      .filter((p) => !q || `${p.nombre} ${p.descripcion} ${p.grupo || ''}`.toLowerCase().includes(q)).sort(ORDENES[orden].comparar);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paneles, buscar, orden, filtro, grupoVista, favoritos]);

  async function moverA(p, g) {
    setError(''); setAviso('');
    try { await patch(`/paneles/${p.id}`, { grupo: g.trim() }); setMoviendo(null); setAviso(g.trim() ? `«${p.nombre}» está ahora en el grupo «${g.trim()}».` : `«${p.nombre}» salió de su grupo.`); cargar(); } catch (err) { setError(err.message); }
  }

  const alcance = (p) => (p.visibilidad === 'lectura' ? 'Público' : p.visibilidad === 'edicion' ? 'Público' : p.n_compartidos > 0 ? `Compartido (${p.n_compartidos})` : 'Privado');
  const saludo = () => { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches'; };
  const COLORES = ['#7c5cdb', '#3b6fd8', '#2f9e6b', '#e5890a', '#1fa3b8', '#d6455d'];

  const tarjeta = (p) => {
    const color = COLORES[p.id % COLORES.length];
    const gestiona = puedeEditar && p.mi_nivel !== 'ver';
    return (
      <article key={p.id} className={`pn-tarjeta pn-${vista}`} style={{ '--pn': color }}>
        {vista === 'previa' && <Link to={`/paneles/${p.id}`} tabIndex={-1} aria-hidden="true"><Miniatura bloques={p.miniatura} titulo={p.nombre} /></Link>}
        <div className="pn-cabeza">
          <span className="pn-icono" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" /></svg></span>
          <button type="button" className={`pn-fav${favoritos.has(p.id) ? ' activa' : ''}`} onClick={() => alternarFav(p.id)} aria-pressed={favoritos.has(p.id)} aria-label={favoritos.has(p.id) ? `Quitar ${p.nombre} de favoritos` : `Marcar ${p.nombre} como favorito`} title="Favorito">{favoritos.has(p.id) ? '★' : '☆'}</button>
        </div>
        <div className="pn-texto">
          <h3><Link to={`/paneles/${p.id}`}>{p.nombre}</Link></h3>
          <p>{p.descripcion || 'Sin descripción'}</p>
        </div>
        <div className="pn-pie">
          <div className="pn-etiquetas">
            <span className={`pn-chip ${esPublico(p) ? 'pn-publico' : ''}`}>{alcance(p)}</span>
            <span className="pn-chip pn-rol">{p.mi_nivel === 'ver' ? 'Lectura' : 'Editor'}</span>
            {p.grupo && <span className="pn-chip pn-grupo">{p.grupo}</span>}
            {p.propietario && p.propietario !== usuario.usuario && <span className="pn-chip">de {p.propietario}</span>}
          </div>
          <div className="pn-acciones">
            {gestiona && (
              <span className="pn-menu-caja">
                <button type="button" className="pn-mas" aria-haspopup="menu" aria-expanded={menuId === p.id} aria-label={`Más acciones de ${p.nombre}`} onClick={() => setMenuId(menuId === p.id ? null : p.id)}>⋯</button>
                {menuId === p.id && (
                  <div className="pn-menu" role="menu" onMouseLeave={() => setMenuId(null)}>
                    {p.mi_nivel === 'propietario' && <button role="menuitem" onClick={() => { setMenuId(null); setConfigurando(p); }}>Configuración</button>}
                    {p.mi_nivel === 'propietario' && <button role="menuitem" onClick={() => { setMenuId(null); setMoviendo(p); setNuevoGrupo(p.grupo || ''); }}>Mover a un grupo…</button>}
                    <button role="menuitem" onClick={() => { setMenuId(null); duplicar(p); }}>Duplicar</button>
                    <button role="menuitem" onClick={() => { setMenuId(null); exportar(p); }}>Exportar</button>
                    {p.mi_nivel === 'propietario' && <button role="menuitem" className="peligro" onClick={() => { setMenuId(null); eliminar(p); }}>Eliminar</button>}
                  </div>
                )}
              </span>
            )}
            <Link to={`/paneles/${p.id}`} className="pn-abrir">Abrir <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        {moviendo?.id === p.id && (
          <form className="mover-grupo" onSubmit={(e) => { e.preventDefault(); moverA(p, nuevoGrupo); }}>
            <input list="grupos-lista" value={nuevoGrupo} maxLength={40} autoFocus placeholder="Elige o escribe un grupo" onChange={(e) => setNuevoGrupo(e.target.value)} aria-label="Grupo del panel" />
            <datalist id="grupos-lista">{sugeridos.map((g) => <option key={g} value={g} />)}</datalist>
            <button className="btn btn-primario btn-chico">Mover</button>
            {p.grupo && <button type="button" className="btn btn-secundario btn-chico" onClick={() => moverA(p, '')}>Quitar del grupo</button>}
            <button type="button" className="btn btn-secundario btn-chico" onClick={() => setMoviendo(null)}>Cancelar</button>
          </form>
        )}
      </article>
    );
  };

  const IconoVista = ({ v }) => (v === 'tarjetas'
    ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" /></svg>
    : v === 'previa'
      ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="10" rx="2" /><path d="M3 18h18M3 21h10" strokeLinecap="round" /></svg>
      : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" /></svg>);
  const NOMBRES_VISTA = { tarjetas: 'Tarjetas', previa: 'Con vista previa', lista: 'Lista' };

  return (
    <div className="pn-pagina">
      <section className="pn-hero">
        <div>
          <p className="pn-saludo">{saludo()}, {usuario.usuario}</p>
          <h1>Tus paneles de indicadores</h1>
          <p className="pn-sub">{paneles ? `Tienes ${paneles.length} ${paneles.length === 1 ? 'panel disponible' : 'paneles disponibles'}. Elige uno para ver los datos en vivo.` : 'Cargando…'}</p>
        </div>
        {puedeEditar && (
          <div className="pn-hero-acciones">
            <button className="pn-boton-claro pn-boton-sutil" onClick={() => setImportando(true)}>Importar</button>
            <button className="pn-boton-claro" onClick={() => setCreando(true)}>+ Nuevo panel</button>
          </div>
        )}
      </section>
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
        <>
          <div className="pn-barra">
            <input className="pn-buscar" placeholder="Buscar un panel…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar un panel" />
            <label className="orden">Ordenar
              <Selector value={orden} onChange={(e) => setOrden(e.target.value)}>
                {Object.entries(ORDENES).map(([k, o]) => <option key={k} value={k}>{o.etiqueta}</option>)}
              </Selector>
            </label>
            <div className="pn-vistas" role="group" aria-label="Forma de la lista">
              {Object.keys(NOMBRES_VISTA).map((v) => <button key={v} type="button" className={vista === v ? 'activa' : ''} aria-pressed={vista === v} title={NOMBRES_VISTA[v]} aria-label={NOMBRES_VISTA[v]} onClick={() => elegirVista(v)}><IconoVista v={v} /></button>)}
            </div>
          </div>
          <div className="pn-filtros">
            <div className="grupo-pestanas-lista" role="tablist" aria-label="Filtrar paneles">
              {FILTROS.map(([k, t, f]) => (
                <button key={k} type="button" role="tab" aria-selected={filtro === k} className={`grupo-tab${filtro === k ? ' activa' : ''}`} onClick={() => setFiltro(k)}>{t} <span>{(paneles || []).filter(f).length}</span></button>
              ))}
            </div>
            <span className="ayuda">{visibles.length} {visibles.length === 1 ? 'panel' : 'paneles'}</span>
          </div>
          {nombresGrupos.length > 0 && (
            <div className="grupo-pestanas-lista pn-grupos" role="tablist" aria-label="Grupos de paneles">
              <span className="pn-grupos-titulo">Grupos</span>
              <button type="button" role="tab" aria-selected={grupoVista === '__todos'} className={`grupo-tab${grupoVista === '__todos' ? ' activa' : ''}`} onClick={() => setGrupoVista('__todos')}>Todos</button>
              {nombresGrupos.map((g) => (
                <button key={g} type="button" role="tab" aria-selected={grupoVista === g} className={`grupo-tab${grupoVista === g ? ' activa' : ''}`} onClick={() => setGrupoVista(g)}>{g} <span>{paneles.filter((x) => x.grupo === g).length}</span></button>
              ))}
              {haySinGrupo && <button type="button" role="tab" aria-selected={grupoVista === '__sin'} className={`grupo-tab${grupoVista === '__sin' ? ' activa' : ''}`} onClick={() => setGrupoVista('__sin')}>Sin grupo <span>{paneles.filter((x) => !x.grupo).length}</span></button>}
            </div>
          )}
        </>
      )}
      {paneles?.length === 0 && <div className="vacio">Todavía no hay paneles.{puedeEditar && ' Crea el primero con «Nuevo panel» o importa uno desde un archivo.'}</div>}
      {paneles?.length > 0 && visibles.length === 0 && <div className="vacio">Ningún panel coincide con el filtro{buscar ? ` «${buscar}»` : ''}.</div>}
      <div className={`pn-lista pn-lista-${vista}`}>
        {visibles.map(tarjeta)}
      </div>
      {configurando && <ConfiguracionPanel panelId={configurando.id} nombre={configurando.nombre} onCerrar={() => { setConfigurando(null); cargar(); }} />}
      {importando && (
        <ImportarTablero origenes={origenes} tipos={tipos} onCancelar={() => setImportando(false)}
          onListo={(r) => { setImportando(false); navegar(`/paneles/${r.id}`, { state: { importado: r.sin_origen } }); }} />
      )}
    </div>
  );
}
