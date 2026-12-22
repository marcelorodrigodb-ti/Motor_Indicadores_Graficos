import { useCallback, useEffect, useState } from 'react';
import { get, post, put, del } from '../lib/api.js';
import ResultadoTabla from '../components/ResultadoTabla.jsx';
import Selector from '../components/Selector.jsx';
import { Link, useNavigate } from 'react-router-dom';
import { confirmar } from '../components/Dialogos.jsx';

const hora = (ms) => new Date(ms).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

// ---------- Ejecutar una consulta de prueba (siempre a la base, 100 filas) ----------
function useEjecutar() {
  const [resultado, setResultado] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const ejecutar = useCallback(async (origenId, consulta, limite = 100) => {
    setOcupado(true);
    try { setResultado(await post('/consultas/ejecutar', { origen_id: origenId, consulta, limite })); } catch (err) { setResultado({ ok: false, error: err.message }); } finally { setOcupado(false); }
  }, []);
  return { resultado, ocupado, ejecutar, limpiar: () => setResultado(null) };
}


// ---------- Fuentes de datos: lista a la izquierda, vista de los datos a la derecha ----------
const ICONOS = {
  numero: { marca: 'Σ', nombre: 'Número' },
  tiempo: { marca: '▦', nombre: 'Fecha y hora' },
  texto: { marca: 'Abc', nombre: 'Texto' },
};
const formato = (v) => {
  if (v === null || v === undefined) return <span className="celda-vacia">(vacío)</span>;
  if (typeof v === 'number') return v.toLocaleString('es-CL', { maximumFractionDigits: 4 });
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

function GrupoOrigen({ o, tipoOrigen, estado, revisando, abierto, alternar, filtro, consultas, seleccion, onTabla, onConsulta, onEditar, onEliminar }) {
  const [tablas, setTablas] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!abierto || tablas) return undefined;
    let vivo = true;
    get(`/origenes/${o.id}/tablas`).then((r) => vivo && setTablas(r.tablas || [])).catch((e) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [abierto, o.id, tablas]);

  const f = filtro.trim().toLowerCase();
  const tablasVis = (tablas || []).filter((t) => !f || t.nombre.toLowerCase().includes(f));
  const consultasVis = consultas.filter((c) => !f || c.nombre.toLowerCase().includes(f));
  const palabra = tipoOrigen?.lenguaje === 'mongo' ? 'colección' : 'tabla';
  const conectado = estado?.ok;
  const detalle = [tipoOrigen?.etiqueta || o.tipo, estado?.base, tablas ? `${tablas.length} ${palabra}${tablas.length === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ');
  return (
    <section className={`fuente-grupo ${abierto ? 'abierto' : ''}`}>
      <button type="button" className="fuente-cab" onClick={alternar} aria-expanded={abierto}>
        <span className="fuente-flecha" aria-hidden="true">{abierto ? '▾' : '▸'}</span>
        <strong>{o.nombre}</strong>
        <span className="fuente-cuenta">{tablas ? tablas.length : consultas.length}</span>
      </button>
      <div className="fuente-estado">
        {revisando || !estado ? <span className="estado estado-espera"><i /> Revisando…</span>
          : conectado ? <span className="estado estado-ok"><i /> Conectado</span>
            : <span className="estado estado-mal" title={estado.error}><i /> Sin conexión</span>}
        <small>{detalle}</small>
      </div>
      {estado?.ok === false && !revisando && <div className="aviso">{estado.error}</div>}
      {abierto && (
        <div className="fuente-items">
          {consultasVis.map((c) => (
            <div key={`c${c.id}`} className={`fuente-item ${seleccion?.tipo === 'consulta' && seleccion.id === c.id ? 'activo' : ''}`}>
              <button type="button" className="fuente-item-boton" onClick={() => onConsulta(c)}>
                <span className="fuente-icono" aria-hidden="true">⛛</span>
                <span><b>{c.nombre}</b><small>Consulta guardada{c.autor ? ` · ${c.autor}` : ''}</small></span>
              </button>
              <span className="fuente-acciones">
                <button type="button" className="btn-icono" title="Editar consulta" aria-label={`Editar ${c.nombre}`} onClick={() => onEditar(c)}>✎</button>
                <button type="button" className="btn-icono" title="Eliminar consulta" aria-label={`Eliminar ${c.nombre}`} onClick={() => onEliminar(c)}>✕</button>
              </span>
            </div>
          ))}
          {error && <div className="error">{error}</div>}
          {!tablas && !error && <p className="ayuda">Leyendo el catálogo…</p>}
          {tablas && tablasVis.map((t) => (
            <div key={t.nombre} className={`fuente-item ${seleccion?.tipo === 'tabla' && seleccion.origen === o.id && seleccion.nombre === t.nombre ? 'activo' : ''}`}>
              <button type="button" className="fuente-item-boton" onClick={() => onTabla(o, t)}>
                <span className="fuente-icono" aria-hidden="true">▤</span>
                <span><b>{t.nombre}</b><small>{palabra === 'tabla' ? 'Tabla' : 'Colección'} · {t.columnas.length} campos</small></span>
              </button>
            </div>
          ))}
          {tablas && !tablasVis.length && !consultasVis.length && <p className="ayuda">{f ? 'Sin coincidencias.' : tipoOrigen?.lenguaje === 'http' ? 'Una API no tiene catálogo: la ruta se escribe en cada consulta.' : 'No hay tablas visibles para este usuario.'}</p>}
        </div>
      )}
    </section>
  );
}

function VistaDatos({ seleccion, ej, limite, masFilas, onSql, onTablero, creando }) {
  if (!seleccion) {
    return (
      <div className="vacio vista-vacia">
        <h3>Elige una tabla o una consulta</h3>
        <p className="ayuda">A la izquierda están tus orígenes. Al elegir una tabla o una consulta guardada verás aquí sus datos, sus campos y podrás crear un tablero con ellos.</p>
      </div>
    );
  }
  const r = ej.resultado;
  const columnas = r?.ok === false ? [] : (r?.columnas || []);
  const filas = r?.ok === false ? [] : (r?.filas || []);
  const verCampos = columnas.slice(0, 10);
  const verColumnas = columnas.slice(0, 12);
  return (
    <section className="vista-datos">
      <header className="vista-cab">
        <div>
          <h2>{seleccion.titulo}</h2>
          <small>{seleccion.origenNombre}</small>
        </div>
        <div className="vista-botones">
          <button type="button" className="btn btn-secundario" onClick={onSql}>⛛ Consultar con SQL</button>
          <button type="button" className="btn btn-primario" onClick={onTablero} disabled={creando || !r?.ok}>{creando ? 'Creando…' : 'Crear tablero'}</button>
        </div>
      </header>
      {r?.ok === false && <div className="error" role="alert">{r.error}</div>}
      {columnas.length > 0 && (
        <div className="chips-campos" aria-label="Campos">
          {verCampos.map((c) => <span key={c.nombre} className="chip-campo" title={ICONOS[c.tipo]?.nombre || c.tipo}><b>{ICONOS[c.tipo]?.marca || 'Abc'}</b> {c.nombre}</span>)}
          {columnas.length > verCampos.length && <span className="chip-campo chip-mas">+ {columnas.length - verCampos.length} más</span>}
        </div>
      )}
      <div className="vista-tabla tabla-caja">
        {ej.ocupado && !r ? <p className="ayuda" style={{ padding: 16 }}>Consultando…</p> : (
          <table className="tabla">
            <thead><tr>{verColumnas.map((c) => <th key={c.nombre} className={c.tipo === 'numero' ? 'num' : ''} title={c.tipo}>{c.nombre.replace(/_/g, ' ')}</th>)}</tr></thead>
            <tbody>
              {filas.map((f, i) => <tr key={i}>{verColumnas.map((c) => <td key={c.nombre} className={c.tipo === 'numero' ? 'num' : ''}>{formato(f[c.nombre])}</td>)}</tr>)}
              {r?.ok && filas.length === 0 && <tr><td colSpan={verColumnas.length || 1} className="vacio-celda">No devolvió filas.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
      {r?.ok && (
        <footer className="vista-pie">
          <small>Mostrando {filas.length} {filas.length === 1 ? 'fila' : 'filas'} y {verColumnas.length} de {columnas.length} {columnas.length === 1 ? 'campo' : 'campos'}</small>
          {r.truncado && limite < 1000 && <button type="button" className="btn btn-secundario btn-chico" onClick={masFilas} disabled={ej.ocupado}>{ej.ocupado ? 'Cargando…' : 'Ver 100 filas más'}</button>}
        </footer>
      )}
    </section>
  );
}

// ---------- Consultas guardadas ----------
function FormConsulta({ inicial, origenes, tipos, onGuardado, onCancelar }) {
  const [nombre, setNombre] = useState(inicial.nombre || '');
  const [descripcion, setDescripcion] = useState(inicial.descripcion || '');
  const [origenId, setOrigenId] = useState(inicial.origen_id ?? origenes[0]?.id ?? null);
  const [consulta, setConsulta] = useState(inicial.consulta || '');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const ej = useEjecutar();
  const tipoOrigen = tipos.find((t) => t.tipo === origenes.find((o) => o.id === origenId)?.tipo);

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true); setError('');
    const datos = { nombre, descripcion, origen_id: origenId, consulta };
    try {
      if (inicial.id) await put(`/catalogo/consultas/${inicial.id}`, datos); else await post('/catalogo/consultas', datos);
      onGuardado();
    } catch (err) { setError(err.message); } finally { setGuardando(false); }
  }

  return (
    <div className="modal-fondo">
      <form className="modal modal-ancho" onSubmit={guardar}>
        <h2>{inicial.id ? 'Editar consulta guardada' : 'Nueva consulta guardada'}</h2>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="fila">
          <label>Nombre<input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} required autoFocus /></label>
          <label>Origen
            <Selector value={origenId ?? ''} onChange={(e) => setOrigenId(Number(e.target.value))} required>
              {origenes.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
            </Selector>
          </label>
        </div>
        <label>Descripción (opcional)<input value={descripcion} maxLength={300} onChange={(e) => setDescripcion(e.target.value)} placeholder="Qué devuelve y para qué sirve" /></label>
        <label>{tipoOrigen?.lenguaje === 'mongo' ? 'Consulta (JSON)' : tipoOrigen?.lenguaje === 'http' ? 'Petición HTTP' : 'Consulta SQL'}
          <span className="ayuda">{tipoOrigen?.ayudaConsulta}</span>
          <textarea className="sql" rows={8} spellCheck={false} value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder={tipoOrigen?.ejemploConsulta} required />
        </label>
        <p className="ayuda">Puede usar <code>$__desde</code>, <code>$__hasta</code> y <code>{'${variable}'}</code>; se resuelven al usarla dentro de un tablero.</p>
        <div className="fila-acciones fila">
          <button type="button" className="btn btn-secundario" disabled={!origenId || !consulta.trim() || ej.ocupado} onClick={() => ej.ejecutar(origenId, consulta)}>{ej.ocupado ? 'Probando…' : '▶ Probar consulta'}</button>
        </div>
        <ResultadoTabla resultado={ej.resultado} maximo={20} />
        <div className="modal-pie">
          <button type="button" className="btn btn-secundario" onClick={onCancelar}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </div>
  );
}


export default function Datos() {
  const [origenes, setOrigenes] = useState(null);
  const [tipos, setTipos] = useState([]);
  const [estados, setEstados] = useState(null);
  const [revisando, setRevisando] = useState(false);
  const [consultas, setConsultas] = useState([]);
  const [error, setError] = useState('');
  const [abiertos, setAbiertos] = useState({});
  const [filtro, setFiltro] = useState('');
  const [formulario, setFormulario] = useState(null);
  const [seleccion, setSeleccion] = useState(null);
  const [limite, setLimite] = useState(100);
  const [creando, setCreando] = useState(false);
  const ej = useEjecutar();
  const navegar = useNavigate();

  const revisar = useCallback(async () => {
    setRevisando(true);
    try {
      const r = await get('/catalogo/estado');
      setEstados(Object.fromEntries(r.estados.map((e) => [e.id, e])));
    } catch (err) { setError(err.message); } finally { setRevisando(false); }
  }, []);
  const cargarConsultas = useCallback(() => { get('/catalogo/consultas').then((r) => setConsultas(r.consultas)).catch((e) => setError(e.message)); }, []);

  useEffect(() => {
    get('/origenes').then((r) => { setOrigenes(r.origenes); if (r.origenes[0]) setAbiertos({ [r.origenes[0].id]: true }); }).catch((e) => setError(e.message));
    get('/tipos-origen').then((r) => setTipos(r.tipos)).catch(() => {});
    revisar();
    cargarConsultas();
  }, [revisar, cargarConsultas]);

  const tipoDe = (o) => tipos.find((t) => t.tipo === o.tipo);
  const origenDe = (id) => origenes?.find((o) => o.id === id);

  function elegirTabla(o, t) {
    setLimite(100);
    setSeleccion({ tipo: 'tabla', origen: o.id, nombre: t.nombre, titulo: t.nombre, origenNombre: o.nombre, origen_id: o.id, consulta: t.ejemplo });
    ej.ejecutar(o.id, t.ejemplo, 100);
  }
  function elegirConsulta(c) {
    setLimite(100);
    setSeleccion({ tipo: 'consulta', id: c.id, titulo: c.nombre, origenNombre: c.origen_nombre, origen_id: c.origen_id, consulta: c.consulta });
    ej.ejecutar(c.origen_id, c.consulta, 100);
  }
  function masFilas() {
    const nuevo = Math.min(limite + 100, 1000);
    setLimite(nuevo);
    ej.ejecutar(seleccion.origen_id, seleccion.consulta, nuevo);
  }
  async function eliminarConsulta(c) {
    if (!(await confirmar({ titulo: 'Eliminar consulta', mensaje: `¿Eliminar la consulta «${c.nombre}»? Los widgets que ya la usaron no cambian.`, peligro: true }))) return;
    try { await del(`/catalogo/consultas/${c.id}`); if (seleccion?.id === c.id) { setSeleccion(null); ej.limpiar(); } cargarConsultas(); } catch (err) { setError(err.message); }
  }
  // Con lo que se está viendo se arma un tablero nuevo con una tabla y se abre para seguir editándolo.
  async function crearTablero() {
    if (!seleccion || creando) return;
    setCreando(true); setError('');
    try {
      const nombre = seleccion.titulo.slice(0, 80);
      const { id } = await post('/paneles', { nombre });
      const panel = await get(`/paneles/${id}`);
      await put(`/paneles/${id}`, {
        nombre, descripcion: panel.panel?.descripcion || panel.descripcion || '', version: (panel.panel || panel).version,
        widgets: [{ id: 'w1', titulo: nombre, tipo: 'tabla', origen_id: seleccion.origen_id, consulta: seleccion.consulta, config: {}, pos: { w: 12, h: 8 } }],
      });
      navegar(`/paneles/${id}`, { state: { editar: true } });
    } catch (err) { setError(err.message); setCreando(false); }
  }

  if (!origenes) return <div className="centrado">{error || 'Cargando…'}</div>;
  return (
    <div className="fuentes">
      <div className="encabezado fuentes-titulo">
        <div>
          <h1>Fuentes de datos</h1>
          <p className="ayuda">Tus orígenes, sus tablas y las consultas guardadas. Elige una para ver sus datos y crear un tablero.</p>
        </div>
      </div>
      {error && <div className="error fuentes-error" role="alert">{error}</div>}
      <aside className="fuentes-lista">
        <div className="fuentes-botones">
          <Link className="btn btn-primario" to="/origenes">+ Agregar origen</Link>
          <button type="button" className="btn btn-secundario" disabled={!origenes.length} onClick={() => setFormulario({ origen_id: seleccion?.origen_id })}>⛛ Nueva consulta SQL</button>
          <button type="button" className="btn btn-secundario btn-chico" onClick={revisar} disabled={revisando}>{revisando ? 'Revisando…' : '↻ Revisar conexiones'}</button>
        </div>
        <input className="opciones-buscar" placeholder="Buscar tablas…" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Buscar tablas y consultas" />
        {origenes.map((o) => (
          <GrupoOrigen key={o.id} o={o} tipoOrigen={tipoDe(o)} estado={estados?.[o.id]} revisando={revisando}
            abierto={!!abiertos[o.id] || !!filtro.trim()} alternar={() => setAbiertos((a) => ({ ...a, [o.id]: !a[o.id] }))}
            filtro={filtro} consultas={consultas.filter((c) => c.origen_id === o.id)} seleccion={seleccion}
            onTabla={elegirTabla} onConsulta={elegirConsulta} onEditar={setFormulario} onEliminar={eliminarConsulta} />
        ))}
        {origenes.length === 0 && <div className="vacio">Todavía no hay orígenes. Agrégalos con «Agregar origen».</div>}
      </aside>
      <VistaDatos seleccion={seleccion} ej={ej} limite={limite} masFilas={masFilas} creando={creando}
        onTablero={crearTablero}
        onSql={() => setFormulario({ nombre: seleccion.tipo === 'consulta' ? seleccion.titulo : '', origen_id: seleccion.origen_id, consulta: seleccion.consulta, ...(seleccion.tipo === 'consulta' ? { id: seleccion.id } : {}) })} />
      {formulario && (
        <FormConsulta inicial={formulario} origenes={origenes} tipos={tipos} onCancelar={() => setFormulario(null)}
          onGuardado={() => { setFormulario(null); cargarConsultas(); }} />
      )}
    </div>
  );
}
