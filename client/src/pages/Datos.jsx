import { useCallback, useEffect, useState } from 'react';
import { get, post, put, del } from '../lib/api.js';
import ResultadoTabla from '../components/ResultadoTabla.jsx';
import Selector from '../components/Selector.jsx';
import { confirmar } from '../components/Dialogos.jsx';

const hora = (ms) => new Date(ms).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

// ---------- Ejecutar una consulta de prueba (siempre a la base, 100 filas) ----------
function useEjecutar() {
  const [resultado, setResultado] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const ejecutar = useCallback(async (origenId, consulta) => {
    setOcupado(true);
    try { setResultado(await post('/consultas/ejecutar', { origen_id: origenId, consulta })); } catch (err) { setResultado({ ok: false, error: err.message }); } finally { setOcupado(false); }
  }, []);
  return { resultado, ocupado, ejecutar, limpiar: () => setResultado(null) };
}

// ---------- Orígenes: estado y tablas ----------
function Estado({ estado }) {
  if (!estado) return <span className="estado estado-espera"><i /> Revisando…</span>;
  if (estado.ok) return <span className="estado estado-ok" title={estado.detalle || undefined}><i /> En línea · {estado.ms} ms</span>;
  return <span className="estado estado-mal" title={estado.error}><i /> Sin conexión</span>;
}

function Explorador({ origen, onMuestra, onGuardar, tipoOrigen }) {
  const [tablas, setTablas] = useState(null);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('');
  const [abierta, setAbierta] = useState(null);
  useEffect(() => {
    let vivo = true;
    get(`/origenes/${origen.id}/tablas`).then((r) => vivo && setTablas(r.tablas || [])).catch((e) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [origen.id]);

  if (error) return <div className="error">{error}</div>;
  if (!tablas) return <p className="ayuda">Leyendo el catálogo…</p>;
  if (!tablas.length) return <p className="ayuda">{tipoOrigen?.lenguaje === 'http' ? 'Una API no tiene catálogo: la ruta se escribe en cada consulta.' : 'No hay tablas visibles para este usuario.'}</p>;
  const mostradas = tablas.filter((t) => t.nombre.toLowerCase().includes(filtro.toLowerCase()));
  const palabra = tipoOrigen?.lenguaje === 'mongo' ? 'colecciones' : 'tablas';
  return (
    <div className="explorador">
      <input className="opciones-buscar" placeholder={`Buscar entre ${tablas.length} ${palabra}…`} value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Buscar tabla" />
      <ul className="lista-tablas">
        {mostradas.map((t) => (
          <li key={t.nombre}>
            <div className="tabla-fila">
              <button type="button" className="tabla-nombre" aria-expanded={abierta === t.nombre} onClick={() => setAbierta(abierta === t.nombre ? null : t.nombre)}>
                <span aria-hidden="true">{abierta === t.nombre ? '▾' : '▸'}</span> {t.nombre} <small>{t.columnas.length} col.</small>
              </button>
              <span className="acciones-fila">
                <button type="button" className="btn btn-secundario btn-chico" onClick={() => onMuestra(t)}>Ver muestra</button>
                <button type="button" className="btn btn-secundario btn-chico" onClick={() => onGuardar(t)}>Guardar consulta</button>
              </span>
            </div>
            {abierta === t.nombre && (
              <ul className="lista-columnas">
                {t.columnas.map((c) => <li key={c.nombre}><code>{c.nombre}</code> <small>{c.tipoDb || c.tipo}</small></li>)}
              </ul>
            )}
          </li>
        ))}
        {!mostradas.length && <li className="ayuda">Sin coincidencias.</li>}
      </ul>
    </div>
  );
}

function PestanaOrigenes({ origenes, tipos, estados, revisar, revisando, puedeEditar, onGuardar }) {
  const [abierto, setAbierto] = useState(null);
  const [muestra, setMuestra] = useState(null); // { titulo }
  const ej = useEjecutar();
  const tipoDe = (o) => tipos.find((t) => t.tipo === o.tipo);

  function verMuestra(o, t) {
    setMuestra({ titulo: `${o.nombre} · ${t.nombre}`, consulta: t.ejemplo });
    ej.ejecutar(o.id, t.ejemplo);
  }

  return (
    <>
      <div className="fila-acciones-pagina">
        <p className="ayuda">Estado de cada origen y sus tablas. «Ver muestra» trae hasta 100 filas.</p>
        <button className="btn btn-secundario" onClick={revisar} disabled={revisando}>{revisando ? 'Revisando…' : '↻ Revisar conexiones'}</button>
      </div>
      <div className="lista-origenes">
        {origenes.map((o) => (
          <section key={o.id} className={`tarjeta-origen ${estados?.[o.id]?.ok === false ? 'con-error' : ''}`}>
            <div className="origen-cabecera">
              <div>
                <h3>{o.nombre}</h3>
                <small>{tipoDe(o)?.etiqueta || o.tipo} · {o.config.url || `${o.config.host}${o.config.puerto ? `:${o.config.puerto}` : ''}`}</small>
              </div>
              <Estado estado={revisando ? null : estados?.[o.id]} />
            </div>
            {estados?.[o.id]?.ok === false && !revisando && <div className="aviso">{estados[o.id].error}</div>}
            {estados?.[o.id]?.ok && estados[o.id].version && estados[o.id].version !== 'HTTP' && <p className="ayuda">{[estados[o.id].version, estados[o.id].base].filter(Boolean).join(' · ')}</p>}
            <button className="btn btn-secundario btn-chico" onClick={() => setAbierto(abierto === o.id ? null : o.id)} aria-expanded={abierto === o.id}>
              {abierto === o.id ? 'Ocultar tablas' : 'Explorar tablas'}
            </button>
            {abierto === o.id && (
              <Explorador origen={o} tipoOrigen={tipoDe(o)} onMuestra={(t) => verMuestra(o, t)}
                onGuardar={(t) => puedeEditar && onGuardar({ nombre: t.nombre, descripcion: '', origen_id: o.id, consulta: t.ejemplo })} />
            )}
          </section>
        ))}
        {origenes.length === 0 && <div className="vacio">Todavía no hay orígenes. Créalos en «Orígenes».</div>}
      </div>
      {muestra && (
        <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) setMuestra(null); }}>
          <div className="modal modal-ancho" role="dialog" aria-label="Muestra de datos">
            <h2>{muestra.titulo}</h2>
            <pre className="consulta-vista">{muestra.consulta}</pre>
            {ej.ocupado ? <p className="ayuda">Consultando…</p> : <ResultadoTabla resultado={ej.resultado} />}
            <div className="modal-pie"><button className="btn btn-secundario" onClick={() => setMuestra(null)}>Cerrar</button></div>
          </div>
        </div>
      )}
    </>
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

function PestanaConsultas({ origenes, tipos, formulario, setFormulario }) {
  const [consultas, setConsultas] = useState(null);
  const [error, setError] = useState('');
  const [vista, setVista] = useState(null);
  const [buscar, setBuscar] = useState('');
  const ej = useEjecutar();

  const cargar = useCallback(() => { get('/catalogo/consultas').then((r) => setConsultas(r.consultas)).catch((e) => setError(e.message)); }, []);
  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(c) {
    if (!(await confirmar({ titulo: 'Eliminar consulta', mensaje: `¿Eliminar la consulta «${c.nombre}»? Los widgets que ya la usaron no cambian.`, peligro: true }))) return;
    try { await del(`/catalogo/consultas/${c.id}`); cargar(); } catch (err) { setError(err.message); }
  }
  const lista = (consultas || []).filter((c) => `${c.nombre} ${c.descripcion} ${c.origen_nombre}`.toLowerCase().includes(buscar.toLowerCase()));

  return (
    <>
      <div className="fila-acciones-pagina">
        <input className="opciones-buscar buscador" placeholder="Buscar consulta…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar consulta" />
        <button className="btn btn-primario" disabled={!origenes.length} onClick={() => setFormulario({})}>+ Nueva consulta</button>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="tabla-caja">
        <table className="tabla">
          <thead><tr><th>Nombre</th><th>Origen</th><th>Descripción</th><th>Autor</th><th></th></tr></thead>
          <tbody>
            {lista.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.nombre}</strong></td>
                <td>{c.origen_nombre}</td>
                <td className="celda-ancha">{c.descripcion || '—'}</td>
                <td>{c.autor || '—'}</td>
                <td className="acciones-fila">
                  <button className="btn btn-secundario btn-chico" onClick={() => { setVista(c); ej.ejecutar(c.origen_id, c.consulta); }}>Ejecutar</button>
                  <button className="btn btn-secundario btn-chico" onClick={() => setFormulario(c)}>Editar</button>
                  <button className="btn btn-peligro btn-chico" onClick={() => eliminar(c)}>Eliminar</button>
                </td>
              </tr>
            ))}
            {consultas && lista.length === 0 && <tr><td colSpan={5} className="vacio-celda">{consultas.length ? 'Sin coincidencias.' : 'Todavía no hay consultas guardadas. Guarda una desde aquí o desde el editor de un widget.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {vista && (
        <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) setVista(null); }}>
          <div className="modal modal-ancho" role="dialog" aria-label={vista.nombre}>
            <h2>{vista.nombre}</h2>
            <p className="ayuda">{vista.origen_nombre}{vista.descripcion ? ` · ${vista.descripcion}` : ''}</p>
            <pre className="consulta-vista">{vista.consulta}</pre>
            {ej.ocupado ? <p className="ayuda">Consultando…</p> : <ResultadoTabla resultado={ej.resultado} />}
            <div className="modal-pie"><button className="btn btn-secundario" onClick={() => setVista(null)}>Cerrar</button></div>
          </div>
        </div>
      )}
      {formulario && (
        <FormConsulta inicial={formulario} origenes={origenes} tipos={tipos} onCancelar={() => setFormulario(null)}
          onGuardado={() => { setFormulario(null); cargar(); }} />
      )}
    </>
  );
}

export default function Datos() {
  const [pestana, setPestana] = useState('origenes');
  const [origenes, setOrigenes] = useState(null);
  const [tipos, setTipos] = useState([]);
  const [estados, setEstados] = useState(null);
  const [revisando, setRevisando] = useState(false);
  const [error, setError] = useState('');
  const [hora_, setHora] = useState(null);
  const [formulario, setFormulario] = useState(null);

  const revisar = useCallback(async () => {
    setRevisando(true);
    try {
      const r = await get('/catalogo/estado');
      setEstados(Object.fromEntries(r.estados.map((e) => [e.id, e])));
      setHora(Date.now());
    } catch (err) { setError(err.message); } finally { setRevisando(false); }
  }, []);

  useEffect(() => {
    get('/origenes').then((r) => setOrigenes(r.origenes)).catch((e) => setError(e.message));
    get('/tipos-origen').then((r) => setTipos(r.tipos)).catch(() => {});
    revisar();
  }, [revisar]);

  const guardarDesdeTabla = (datos) => { setPestana('consultas'); setFormulario(datos); };

  if (!origenes) return <div className="centrado">{error || 'Cargando…'}</div>;
  return (
    <div>
      <div className="encabezado">
        <div>
          <h1>Catálogo de datos</h1>
          <p className="ayuda">Qué orígenes están disponibles, qué contienen y las consultas guardadas para reutilizar en los tableros.{hora_ ? ` Última revisión a las ${hora(hora_)}.` : ''}</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="subnav" role="tablist">
        <button role="tab" aria-selected={pestana === 'origenes'} className={pestana === 'origenes' ? 'activa' : ''} onClick={() => setPestana('origenes')}>Orígenes y tablas</button>
        <button role="tab" aria-selected={pestana === 'consultas'} className={pestana === 'consultas' ? 'activa' : ''} onClick={() => setPestana('consultas')}>Consultas guardadas</button>
      </div>
      {pestana === 'origenes'
        ? <PestanaOrigenes origenes={origenes} tipos={tipos} estados={estados} revisar={revisar} revisando={revisando} puedeEditar onGuardar={guardarDesdeTabla} />
        : <PestanaConsultas origenes={origenes} tipos={tipos} formulario={formulario} setFormulario={setFormulario} />}
    </div>
  );
}
