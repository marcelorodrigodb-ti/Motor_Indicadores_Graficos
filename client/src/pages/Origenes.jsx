import { useCallback, useEffect, useState } from 'react';
import { get, post, patch, del } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import Selector from '../components/Selector.jsx';
import { confirmar } from '../components/Dialogos.jsx';

// Valores iniciales de los campos de un tipo de origen.
const configInicial = (tipo) => Object.fromEntries((tipo?.campos || []).map((c) => [c.nombre, c.tipo === 'booleano' ? !!c.defecto : (c.defecto ?? '')]));

const destinoDe = (o) => o.config.url || `${o.config.host}${o.config.puerto ? `:${o.config.puerto}` : ''}`;

export default function Origenes() {
  const { puedeEditar } = useAuth();
  const [origenes, setOrigenes] = useState(null);
  const [tipos, setTipos] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // null | origen nuevo o existente

  const cargar = useCallback(() => {
    get('/origenes').then((r) => setOrigenes(r.origenes)).catch((err) => setError(err.message));
  }, []);
  useEffect(() => {
    cargar();
    get('/tipos-origen').then((r) => setTipos(r.tipos)).catch(() => {});
  }, [cargar]);

  async function eliminar(o) {
    if (!(await confirmar({ titulo: 'Eliminar origen', mensaje: `¿Eliminar el origen «${o.nombre}»? Los widgets que lo usan dejarán de mostrar datos.`, peligro: true }))) return;
    try { await del(`/origenes/${o.id}`); cargar(); } catch (err) { setError(err.message); }
  }

  const etiquetaTipo = (t) => tipos.find((x) => x.tipo === t)?.etiqueta || t;
  const nuevo = () => setForm({ nombre: '', tipo: tipos[0].tipo, config: configInicial(tipos[0]), tiene_clave: false });

  return (
    <div>
      <div className="encabezado">
        <div><h1>Orígenes de datos</h1><p className="ayuda">Bases de datos y APIs que alimentan los widgets. Usa siempre un usuario de solo lectura.</p></div>
        {puedeEditar && <button className="btn btn-primario" disabled={!tipos.length} onClick={nuevo}>+ Nuevo origen</button>}
      </div>
      {error && <div className="error">{error}</div>}
      <div className="tabla-caja">
        <table className="tabla">
          <thead><tr><th>Nombre</th><th>Tipo</th><th>Destino</th><th>Base de datos</th><th>Usuario</th><th></th></tr></thead>
          <tbody>
            {origenes?.map((o) => (
              <tr key={o.id}>
                <td><strong>{o.nombre}</strong></td>
                <td>{etiquetaTipo(o.tipo)}</td>
                <td>{destinoDe(o)}</td>
                <td>{o.config.base_datos || '—'}{o.config.esquema && o.config.esquema !== o.config.base_datos ? <small> ({o.config.esquema})</small> : null}</td>
                <td>{o.config.usuario || o.config.auth_nombre || '—'}</td>
                <td className="acciones-fila">
                  {puedeEditar && <button className="btn btn-secundario btn-chico" onClick={() => setForm(o)}>Editar</button>}
                  {puedeEditar && <button className="btn btn-peligro btn-chico" onClick={() => eliminar(o)}>Eliminar</button>}
                </td>
              </tr>
            ))}
            {origenes?.length === 0 && <tr><td colSpan={6} className="vacio-celda">Todavía no hay orígenes de datos.</td></tr>}
          </tbody>
        </table>
      </div>
      {form && <OrigenForm inicial={form} tipos={tipos} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); cargar(); }} />}
    </div>
  );
}

function Campo({ campo, valor, onCambio }) {
  const { nombre, etiqueta, tipo, opciones, ayuda, ejemplo, obligatorio } = campo;
  if (tipo === 'booleano') {
    return (
      <label className="casilla ancho-completo">
        <input type="checkbox" checked={!!valor} onChange={(e) => onCambio(nombre, e.target.checked)} />
        <span>{etiqueta}{ayuda && <span className="ayuda"> — {ayuda}</span>}</span>
      </label>
    );
  }
  return (
    <label className={tipo === 'area' ? 'ancho-completo' : undefined}>
      {etiqueta}
      {tipo === 'select' ? (
        <Selector value={valor} onChange={(e) => onCambio(nombre, e.target.value)}>
          {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </Selector>
      ) : tipo === 'area' ? (
        <textarea className="sql" rows={3} spellCheck={false} value={valor} placeholder={ejemplo} onChange={(e) => onCambio(nombre, e.target.value)} />
      ) : (
        <input type={tipo === 'numero' ? 'number' : 'text'} value={valor} placeholder={ejemplo} required={obligatorio}
          autoComplete="off" onChange={(e) => onCambio(nombre, e.target.value)} />
      )}
      {ayuda && tipo !== 'booleano' && <span className="ayuda">{ayuda}</span>}
    </label>
  );
}

function OrigenForm({ inicial, tipos, onCerrar, onGuardado }) {
  const editando = !!inicial.id;
  const [d, setD] = useState({ ...inicial, clave: '' });
  const [error, setError] = useState('');
  const [prueba, setPrueba] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const tipo = tipos.find((t) => t.tipo === d.tipo);

  const cambiarConfig = (campo, valor) => { setD((x) => ({ ...x, config: { ...x.config, [campo]: valor } })); setPrueba(null); };
  const cambiarTipo = (t) => { setD((x) => ({ ...x, tipo: t, config: configInicial(tipos.find((y) => y.tipo === t)), clave: '' })); setPrueba(null); };
  const datos = () => ({ id: inicial.id, nombre: d.nombre, tipo: d.tipo, clave: d.clave, config: d.config });

  async function probar() {
    setError('');
    setOcupado(true);
    try { setPrueba(await post('/origenes/probar', datos())); } catch (err) { setError(err.message); setPrueba(null); } finally { setOcupado(false); }
  }

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setOcupado(true);
    try {
      if (editando) await patch(`/origenes/${inicial.id}`, datos()); else await post('/origenes', datos());
      onGuardado();
    } catch (err) {
      setError(err.message);
      setOcupado(false);
    }
  }

  return (
    <div className="modal-fondo">
      <form className="modal" onSubmit={guardar}>
        <h2>{editando ? 'Editar origen' : 'Nuevo origen de datos'}</h2>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="cuadricula-form">
          <label>Nombre
            <input value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} maxLength={60} placeholder="Ventas (producción)" required autoFocus />
          </label>
          <label>Tipo
            <Selector value={d.tipo} disabled={editando} onChange={(e) => cambiarTipo(e.target.value)}>
              {tipos.map((t) => <option key={t.tipo} value={t.tipo}>{t.etiqueta}</option>)}
            </Selector>
          </label>
          {tipo?.campos.map((c) => <Campo key={`${d.tipo}-${c.nombre}`} campo={c} valor={d.config[c.nombre] ?? ''} onCambio={cambiarConfig} />)}
          <label className="ancho-completo">{tipo?.secreto}
            <input type="password" value={d.clave} onChange={(e) => { setD({ ...d, clave: e.target.value }); setPrueba(null); }} autoComplete="new-password"
              placeholder={editando && inicial.tiene_clave ? 'Sin cambios' : ''} />
          </label>
        </div>
        {prueba && (
          <div className="ok-caja">
            ✓ Conectado a <strong>{prueba.base}</strong> · {prueba.version}
            {prueba.detalle && <div>{prueba.detalle}</div>}
            {prueba.esquemas?.length > 0 && (
              <ul>{prueba.esquemas.map((s) => <li key={s.nombre}>{s.nombre}: {s.tablas} {s.tablas === 1 ? 'tabla' : 'tablas'}</li>)}</ul>
            )}
          </div>
        )}
        <div className="modal-pie">
          <button type="button" className="btn btn-secundario" onClick={probar} disabled={ocupado}>Probar conexión</button>
          <span className="espacio" />
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" disabled={ocupado}>Guardar</button>
        </div>
      </form>
    </div>
  );
}
