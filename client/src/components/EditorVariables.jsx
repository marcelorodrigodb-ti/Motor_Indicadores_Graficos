import { useEffect, useState } from 'react';
import { RANGOS } from '../lib/filtros.js';
import { get } from '../lib/api.js';
import { admiteConstructor, sqlOpciones, nombreVariable } from '../lib/constructor.js';
import Selector from './Selector.jsx';

const NOMBRE = /^[a-z_][a-z0-9_]{0,30}$/;
const MAX = 8;

// Atajo: elegir tabla y campo de un origen SQL y armar solo la consulta de las opciones (valores distintos del campo).
function ElegirCampo({ origen, onElegir }) {
  const [tablas, setTablas] = useState(null);
  const [tabla, setTabla] = useState('');
  useEffect(() => {
    setTablas(null); setTabla('');
    if (origen && admiteConstructor(origen.tipo)) get(`/origenes/${origen.id}/tablas`).then((r) => setTablas(r.tablas || [])).catch(() => setTablas([]));
  }, [origen?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!origen || !admiteConstructor(origen.tipo)) return null;
  const t = tablas?.find((x) => x.nombre === tabla);
  return (
    <div className="fila">
      <label>Tabla del filtro
        <Selector value={tabla} onChange={(e) => setTabla(e.target.value)} disabled={!tablas}>
          <option value="">{tablas ? 'Elegir tabla…' : 'Cargando tablas…'}</option>
          {(tablas || []).map((x) => <option key={x.nombre} value={x.nombre}>{x.nombre}</option>)}
        </Selector>
      </label>
      {t && (
        <label>Campo (sus valores serán las opciones)
          <Selector value="" onChange={(e) => { if (e.target.value) { onElegir(sqlOpciones(origen.tipo, t.referencia, e.target.value), e.target.value); setTabla(''); } }}>
            <option value="">Elegir campo…</option>
            {t.columnas.map((c) => <option key={c.nombre} value={c.nombre}>{c.nombre}</option>)}
          </Selector>
        </label>
      )}
    </div>
  );
}

// Editor de los filtros del tablero: rango de tiempo por defecto y variables.
export default function EditorVariables({ ajustes, origenes, onAplicar, onCancelar }) {
  const [rango, setRango] = useState(ajustes.rango);
  const [vars, setVars] = useState(() => ajustes.variables.map((v) => ({
    ...v, opcionesTexto: (v.opciones || []).join('\n'), defectoTexto: Array.isArray(v.defecto) ? v.defecto.join(', ') : '',
  })));
  const [error, setError] = useState('');

  const cambiar = (i, parte) => setVars((l) => l.map((v, k) => (k === i ? { ...v, ...parte } : v)));
  const agregar = () => setVars((l) => [...l, {
    nombre: '', etiqueta: '', tipo: 'consulta', origen_id: origenes[0]?.id ?? null, consulta: '', opciones: [], multiple: false, defecto: 'todos', opcionesTexto: '', defectoTexto: '',
  }]);

  function aplicar(e) {
    e.preventDefault();
    const vistos = new Set();
    for (const v of vars) {
      if (!NOMBRE.test(v.nombre) || v.nombre.startsWith('__')) { setError(`«${v.nombre || '(sin nombre)'}»: usa solo minúsculas, números y «_», sin empezar con número.`); return; }
      if (vistos.has(v.nombre)) { setError(`La variable «${v.nombre}» está repetida.`); return; }
      vistos.add(v.nombre);
      if (v.tipo === 'consulta' && (!v.origen_id || !v.consulta.trim())) { setError(`«${v.nombre}»: elige un origen y escribe la consulta de sus opciones.`); return; }
      if (v.tipo === 'lista' && !v.opcionesTexto.trim()) { setError(`«${v.nombre}»: escribe al menos una opción.`); return; }
    }
    onAplicar({
      rango,
      variables: vars.map((v) => {
        const defecto = v.defectoTexto.split(',').map((x) => x.trim()).filter(Boolean);
        return {
          nombre: v.nombre, etiqueta: v.etiqueta.trim() || v.nombre, tipo: v.tipo,
          origen_id: v.tipo === 'consulta' ? Number(v.origen_id) : null, consulta: v.tipo === 'consulta' ? v.consulta.trim() : '',
          opciones: v.tipo === 'lista' ? v.opcionesTexto.split('\n').map((x) => x.trim()).filter(Boolean) : [],
          multiple: !!v.multiple, defecto: defecto.length ? defecto : 'todos',
        };
      }),
    });
  }

  return (
    <div className="modal-fondo">
      <form className="modal modal-ancho" onSubmit={aplicar}>
        <h2>Filtros del tablero <small>(campos dinámicos)</small></h2>
        <p className="ayuda">
          Cada variable es un campo dinámico: un selector arriba del tablero con los valores de un campo de tabla. Quien mira el tablero elige el rango de tiempo y los valores de cada variable; se aplican a los widgets cuya consulta los menciona.
          En la consulta escribe <code>$__desde</code> y <code>$__hasta</code> para el rango, y <code>{'${nombre}'}</code> para una variable
          (por ejemplo <code>WHERE servicio IN ({'${servicio}'})</code>).
        </p>
        {error && <div className="error" role="alert">{error}</div>}
        <label>Rango de tiempo por defecto
          <Selector value={rango} onChange={(e) => setRango(e.target.value)}>
            {RANGOS.map((r) => <option key={r.clave} value={r.clave}>{r.etiqueta}</option>)}
          </Selector>
        </label>

        <h3 className="subtitulo">Variables</h3>
        {vars.length === 0 && <p className="ayuda">Todavía no hay variables.</p>}
        {vars.map((v, i) => (
          <fieldset key={i} className="variable-ficha">
            <div className="fila">
              <label>Nombre en la consulta
                <input value={v.nombre} maxLength={31} placeholder="servicio" onChange={(e) => cambiar(i, { nombre: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} required />
              </label>
              <label>Título que se ve
                <input value={v.etiqueta} maxLength={40} placeholder="Servicio" onChange={(e) => cambiar(i, { etiqueta: e.target.value })} />
              </label>
              <label>Opciones desde
                <Selector value={v.tipo} onChange={(e) => cambiar(i, { tipo: e.target.value })}>
                  <option value="consulta">Una consulta</option>
                  <option value="lista">Una lista escrita</option>
                </Selector>
              </label>
            </div>
            {v.tipo === 'consulta' ? (
              <>
                <label>Origen
                  <Selector value={v.origen_id ?? ''} onChange={(e) => cambiar(i, { origen_id: Number(e.target.value) || null })}>
                    {origenes.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
                  </Selector>
                </label>
                <ElegirCampo origen={origenes.find((o) => o.id === Number(v.origen_id))}
                  onElegir={(consulta, campo) => setVars((l) => l.map((x, k) => (k === i ? {
                    ...x, consulta, nombre: x.nombre || nombreVariable(campo, l.map((y) => y.nombre)), etiqueta: x.etiqueta || campo, multiple: x.multiple,
                  } : x)))} />
                <label>Consulta (la primera columna son las opciones)
                  <textarea className="sql" rows={3} spellCheck={false} value={v.consulta} placeholder="SELECT DISTINCT servicio FROM recepciones ORDER BY 1" onChange={(e) => cambiar(i, { consulta: e.target.value })} />
                </label>
              </>
            ) : (
              <label>Opciones (una por línea)
                <textarea rows={4} value={v.opcionesTexto} placeholder={'T1\nT2'} onChange={(e) => cambiar(i, { opcionesTexto: e.target.value })} />
              </label>
            )}
            <div className="fila">
              <label>Valores por defecto (separados por coma; vacío = todos)
                <input value={v.defectoTexto} onChange={(e) => cambiar(i, { defectoTexto: e.target.value })} placeholder="T2" />
              </label>
              <label className="casilla"><input type="checkbox" checked={v.multiple} onChange={(e) => cambiar(i, { multiple: e.target.checked })} /> Permitir elegir varios</label>
              <button type="button" className="btn btn-peligro btn-chico" onClick={() => setVars((l) => l.filter((_, k) => k !== i))}>Quitar variable</button>
            </div>
          </fieldset>
        ))}
        <button type="button" className="btn btn-secundario" onClick={agregar} disabled={vars.length >= MAX}>+ Variable</button>

        <div className="modal-pie">
          <button type="button" className="btn btn-secundario" onClick={onCancelar}>Cancelar</button>
          <button type="submit" className="btn btn-primario">Aplicar</button>
        </div>
      </form>
    </div>
  );
}
