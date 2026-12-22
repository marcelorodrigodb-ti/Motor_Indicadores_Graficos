import { useCallback, useEffect, useState } from 'react';
import { get, post, put, del } from '../lib/api.js';
import Selector from '../components/Selector.jsx';
import { confirmar } from '../components/Dialogos.jsx';

const ESTADOS = {
  nuevo: ['Sin evaluar', 'neutro'], ok: ['Normal', 'ok'], pendiente: ['Vigilando', 'aviso'], disparada: ['Disparada', 'peligro'],
  error: ['Con error', 'peligro'], sin_datos: ['Sin datos', 'aviso'],
};
const SEVERIDADES = [['info', 'Informativa'], ['aviso', 'Aviso'], ['critica', 'Crítica']];
const AGREGACIONES = [['ultima', 'Último valor'], ['primera', 'Primer valor'], ['suma', 'Suma'], ['promedio', 'Promedio'], ['minimo', 'Mínimo'], ['maximo', 'Máximo'], ['cuenta', 'Cantidad de filas']];
const OPERADORES = [['>', 'mayor que'], ['>=', 'mayor o igual que'], ['<', 'menor que'], ['<=', 'menor o igual que'], ['==', 'igual a'], ['!=', 'distinto de']];
const RANGOS = [['15m', 'Últimos 15 minutos'], ['1h', 'Última hora'], ['6h', 'Últimas 6 horas'], ['24h', 'Últimas 24 horas'], ['3d', 'Últimos 3 días'], ['7d', 'Últimos 7 días'], ['30d', 'Últimos 30 días'], ['90d', 'Últimos 90 días'], ['1a', 'Último año'], ['todo', 'Todo el historial']];
const INTERVALOS = [[1, 'cada minuto'], [5, 'cada 5 minutos'], [15, 'cada 15 minutos'], [30, 'cada 30 minutos'], [60, 'cada hora'], [360, 'cada 6 horas'], [1440, 'una vez al día']];
const TIPO_EVENTO = { disparada: ['Disparada', 'peligro'], resuelta: ['Resuelta', 'ok'], error: ['Error', 'peligro'], sin_datos: ['Sin datos', 'aviso'], normal: ['Recuperada', 'ok'] };

const num = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('es-CL', { maximumFractionDigits: 4 }));
const fecha = (ms) => new Date(ms).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const hace = (ms) => {
  if (!ms) return 'nunca';
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
};
const cadaTexto = (m) => INTERVALOS.find(([v]) => v === m)?.[1] || `cada ${m} min`;
const condicion = (a) => `${AGREGACIONES.find(([v]) => v === a.agregacion)?.[1].toLowerCase()}${a.agregacion === 'cuenta' ? '' : ` de «${a.columna}»`} ${a.operador} ${num(a.umbral)}`;

function Pildora({ estado, activa }) {
  if (!activa) return <span className="pildora pildora-neutro">Pausada</span>;
  const [texto, clase] = ESTADOS[estado] || ESTADOS.nuevo;
  return <span className={`pildora pildora-${clase}`}>{texto}</span>;
}

// ---------- Formulario ----------
function FormAlerta({ inicial, origenes, onGuardado, onCancelar }) {
  const nueva = !inicial.id;
  const [d, setD] = useState({
    nombre: '', descripcion: '', origen_id: origenes[0]?.id ?? null, consulta: '', rango: '1h', columna: '', agregacion: 'ultima', operador: '>', umbral: '',
    intervalo_min: 5, repeticiones: 1, severidad: 'aviso', ...inicial, webhook: '',
  });
  const [quitar, setQuitar] = useState(false);
  const [guardadas, setGuardadas] = useState([]);
  const [prueba, setPrueba] = useState(null);
  const [probando, setProbando] = useState(false);
  const [avisoPrueba, setAvisoPrueba] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const c = (k) => (e) => setD({ ...d, [k]: e.target.type === 'number' ? e.target.value : e.target.value });
  const tipoOrigen = origenes.find((o) => o.id === d.origen_id)?.tipo;

  useEffect(() => { get('/catalogo/consultas').then((r) => setGuardadas(r.consultas)).catch(() => {}); }, []);

  const datos = () => ({
    ...d, umbral: d.umbral === '' ? '' : Number(d.umbral), intervalo_min: Number(d.intervalo_min), repeticiones: Number(d.repeticiones),
    ...(quitar ? { quitar_webhook: true } : {}),
  });

  async function probar() {
    setProbando(true); setPrueba(null);
    try {
      const r = await post('/alertas/probar', { ...datos(), umbral: d.umbral === '' ? 0 : Number(d.umbral) });
      setPrueba(r);
      if (r.ok && !d.columna && d.agregacion !== 'cuenta') {
        const primera = r.columnas[0];
        if (primera) setD((x) => ({ ...x, columna: primera }));
      }
    } catch (err) { setPrueba({ ok: false, error: err.message }); } finally { setProbando(false); }
  }

  async function probarAviso() {
    setAvisoPrueba('Enviando…');
    try { const r = await post('/alertas/probar-aviso', { url: d.webhook }); setAvisoPrueba(r.resultado === 'enviado' ? 'Aviso de prueba enviado.' : `No llegó: ${r.resultado.replace('falló: ', '')}.`); } catch (err) { setAvisoPrueba(err.message); }
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true); setError('');
    try {
      if (nueva) await post('/alertas', datos()); else await put(`/alertas/${inicial.id}`, datos());
      onGuardado();
    } catch (err) { setError(err.message); } finally { setGuardando(false); }
  }

  const necesitaColumna = d.agregacion !== 'cuenta';
  return (
    <div className="modal-fondo">
      <form className="modal modal-ancho" onSubmit={guardar}>
        <h2>{nueva ? 'Nueva alerta' : 'Editar alerta'}</h2>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="fila">
          <label>Nombre<input value={d.nombre} maxLength={80} onChange={c('nombre')} required autoFocus /></label>
          <label>Importancia
            <Selector value={d.severidad} onChange={c('severidad')}>{SEVERIDADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
          </label>
        </div>
        <label>Descripción (opcional)<input value={d.descripcion} maxLength={300} onChange={c('descripcion')} placeholder="Qué significa que se dispare y qué hacer" /></label>

        <h3 className="subtitulo">1. ¿Qué se vigila?</h3>
        <div className="fila">
          <label>Origen
            <Selector value={d.origen_id ?? ''} onChange={(e) => setD({ ...d, origen_id: Number(e.target.value) })} required>
              {origenes.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
            </Selector>
          </label>
          {guardadas.length > 0 && (
            <label>Usar una consulta guardada
              <Selector value="" onChange={(e) => { const g = guardadas.find((x) => x.id === Number(e.target.value)); if (g) setD({ ...d, origen_id: g.origen_id, consulta: g.consulta }); setPrueba(null); }}>
                <option value="">Elegir…</option>
                {guardadas.map((g) => <option key={g.id} value={g.id}>{g.nombre} ({g.origen_nombre})</option>)}
              </Selector>
            </label>
          )}
          <label>Rango de tiempo de la consulta
            <Selector value={d.rango} onChange={c('rango')}>{RANGOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
          </label>
        </div>
        <label>{tipoOrigen === 'mongodb' ? 'Consulta (JSON)' : tipoOrigen === 'http' ? 'Petición HTTP' : 'Consulta'}
          <textarea className="sql" rows={5} spellCheck={false} value={d.consulta} onChange={c('consulta')} required
            placeholder="select sum(kilos) as kilos from recepciones where fecha >= $__desde" />
          <span className="ayuda">Puede usar <code>$__desde</code> y <code>$__hasta</code>: se reemplazan por el rango de tiempo elegido arriba.</span>
        </label>
        <div className="fila fila-acciones">
          <button type="button" className="btn btn-secundario" disabled={probando || !d.consulta.trim() || (necesitaColumna && !d.columna.trim())} onClick={probar}>{probando ? 'Probando…' : '▶ Probar'}</button>
          {prueba?.ok && prueba.valor !== null && <span className={d.umbral !== '' && prueba.cumple ? 'error-texto' : 'ok'}>Valor actual: <strong>{num(prueba.valor)}</strong>{d.umbral !== '' && (prueba.cumple ? ' · con esta condición se dispararía' : ' · con esta condición no se dispararía')}</span>}
          {prueba?.ok && prueba.valor === null && <span className="ayuda">La consulta no devolvió datos.</span>}
          {(prueba && !prueba.ok) && <span className="error-texto">{prueba.error}</span>}
        </div>

        <h3 className="subtitulo">2. ¿Cuándo se dispara?</h3>
        <div className="fila">
          <label>Se mira el…
            <Selector value={d.agregacion} onChange={c('agregacion')}>{AGREGACIONES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
          </label>
          {necesitaColumna && (
            <label>de la columna
              {prueba?.ok && prueba.columnas.length > 0
                ? <Selector value={d.columna} onChange={c('columna')} required>{!prueba.columnas.includes(d.columna) && <option value="">Elegir…</option>}{prueba.columnas.map((x) => <option key={x} value={x}>{x}</option>)}</Selector>
                : <input value={d.columna} onChange={c('columna')} placeholder="kilos" required />}
            </label>
          )}
          <label>cuando sea
            <Selector value={d.operador} onChange={c('operador')}>{OPERADORES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
          </label>
          <label>este número<input type="number" step="any" value={d.umbral} onChange={c('umbral')} required /></label>
        </div>
        <div className="fila">
          <label>Se revisa
            <Selector value={d.intervalo_min} onChange={c('intervalo_min')}>
              {INTERVALOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              {!INTERVALOS.some(([v]) => v === Number(d.intervalo_min)) && <option value={d.intervalo_min}>cada {d.intervalo_min} min</option>}
            </Selector>
          </label>
          <label>Avisar tras
            <Selector value={d.repeticiones} onChange={c('repeticiones')}>
              {[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n === 1 ? '1 revisión (de inmediato)' : `${n} revisiones seguidas`}</option>)}
            </Selector>
          </label>
        </div>

        <h3 className="subtitulo">3. ¿A quién se avisa?</h3>
        <p className="ayuda">Siempre se ve en la campana y en esta página. Además puedes enviar un aviso a una dirección web (Slack, Teams, n8n…): recibe un POST con JSON al dispararse, resolverse o fallar.</p>
        <label>Dirección del aviso (opcional)
          <input type="url" value={d.webhook} maxLength={500} onChange={(e) => { setD({ ...d, webhook: e.target.value }); setQuitar(false); }}
            placeholder={inicial.tiene_webhook ? `Guardada (${inicial.webhook_host}). Déjala vacía para conservarla` : 'https://hooks.ejemplo.com/…'} />
        </label>
        <div className="fila fila-acciones">
          <button type="button" className="btn btn-secundario" disabled={!d.webhook} onClick={probarAviso}>Enviar aviso de prueba</button>
          {inicial.tiene_webhook && !d.webhook && <label className="casilla"><input type="checkbox" checked={quitar} onChange={(e) => setQuitar(e.target.checked)} /> Quitar el aviso guardado</label>}
          {avisoPrueba && <span className="ayuda">{avisoPrueba}</span>}
        </div>

        <div className="modal-pie">
          <button type="button" className="btn btn-secundario" onClick={onCancelar}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </div>
  );
}

// ---------- Historial ----------
function Historial({ alerta, onCerrar }) {
  const [eventos, setEventos] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { get(`/alertas/${alerta.id}/eventos`).then((r) => setEventos(r.eventos)).catch((e) => setError(e.message)); }, [alerta.id]);
  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal modal-ancho" role="dialog" aria-label={`Historial de ${alerta.nombre}`}>
        <h2>Historial · {alerta.nombre}</h2>
        {error && <div className="error">{error}</div>}
        {eventos && eventos.length === 0 && <p className="ayuda">Todavía no hubo cambios: la alerta se ha mantenido normal.</p>}
        {eventos?.length > 0 && (
          <div className="tabla-caja resultado-caja">
            <table className="tabla">
              <thead><tr><th>Cuándo</th><th>Qué pasó</th><th>Valor</th><th>Aviso</th></tr></thead>
              <tbody>
                {eventos.map((e) => {
                  const [t, clase] = TIPO_EVENTO[e.tipo] || [e.tipo, 'neutro'];
                  return (
                    <tr key={e.id}>
                      <td>{fecha(e.ts)}</td>
                      <td className="celda-ancha"><span className={`pildora pildora-${clase}`}>{t}</span> {e.mensaje}</td>
                      <td className="num">{num(e.valor)}</td>
                      <td>{e.aviso || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="modal-pie"><button className="btn btn-secundario" onClick={onCerrar}>Cerrar</button></div>
      </div>
    </div>
  );
}

// ---------- Página ----------
export default function Alertas() {
  const [alertas, setAlertas] = useState(null);
  const [origenes, setOrigenes] = useState([]);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [formulario, setFormulario] = useState(null);
  const [historial, setHistorial] = useState(null);
  const [evaluando, setEvaluando] = useState(null);

  const cargar = useCallback(() => { get('/alertas').then((r) => setAlertas(r.alertas)).catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    cargar();
    get('/origenes').then((r) => setOrigenes(r.origenes)).catch(() => {});
    const t = setInterval(() => { if (!document.hidden) cargar(); }, 30000);
    return () => clearInterval(t);
  }, [cargar]);

  async function evaluar(a) {
    setEvaluando(a.id); setError(''); setAviso('');
    try {
      const r = (await post(`/alertas/${a.id}/evaluar`)).alerta;
      setAviso(`«${a.nombre}»: ${ESTADOS[r.estado]?.[0].toLowerCase()}${r.valor !== null ? ` (valor ${num(r.valor)})` : ''}.`);
      cargar();
    } catch (err) { setError(err.message); } finally { setEvaluando(null); }
  }
  async function pausar(a) {
    try { await post(`/alertas/${a.id}/activa`, { activa: !a.activa }); cargar(); } catch (err) { setError(err.message); }
  }
  async function eliminar(a) {
    if (!(await confirmar({ titulo: 'Eliminar alerta', mensaje: `¿Eliminar la alerta «${a.nombre}» y su historial?`, peligro: true }))) return;
    try { await del(`/alertas/${a.id}`); cargar(); } catch (err) { setError(err.message); }
  }

  if (!alertas) return <div className="centrado">{error || 'Cargando…'}</div>;
  const disparadas = alertas.filter((a) => a.activa && a.estado === 'disparada').length;
  return (
    <div>
      <div className="encabezado">
        <div>
          <h1>Alertas</h1>
          <p className="ayuda">Vigilan un número de tus datos y avisan cuando cumple una condición. El servidor las revisa solo{disparadas ? ` · ${disparadas} disparada${disparadas === 1 ? '' : 's'} ahora` : ''}.</p>
        </div>
        <button className="btn btn-primario" disabled={!origenes.length} onClick={() => setFormulario({})}>+ Nueva alerta</button>
      </div>
      {error && <div className="error">{error}</div>}
      {aviso && <div className="aviso" role="status">{aviso}</div>}
      <div className="tabla-caja">
        <table className="tabla">
          <thead><tr><th>Estado</th><th>Alerta</th><th>Condición</th><th>Valor</th><th>Revisión</th><th>Aviso</th><th></th></tr></thead>
          <tbody>
            {alertas.map((a) => (
              <tr key={a.id} className={a.activa ? '' : 'fila-apagada'}>
                <td><Pildora estado={a.estado} activa={a.activa} /></td>
                <td>
                  <strong>{a.nombre}</strong> <span className={`sev-etiqueta sev-${a.severidad}`}>{SEVERIDADES.find(([v]) => v === a.severidad)?.[1]}</span>
                  <br /><small>{a.origen_nombre}{a.estado === 'error' && a.ultimo_error ? ` · ${a.ultimo_error}` : ''}</small>
                </td>
                <td className="celda-ancha">{condicion(a)}{a.repeticiones > 1 ? ` (${a.repeticiones} revisiones seguidas)` : ''}</td>
                <td className="num"><strong>{num(a.valor)}</strong></td>
                <td>{cadaTexto(a.intervalo_min)}<br /><small>última {hace(a.ultima_eval)}</small></td>
                <td>{a.tiene_webhook ? a.webhook_host : '—'}</td>
                <td className="acciones-fila">
                  <button className="btn btn-secundario btn-chico" disabled={evaluando === a.id} onClick={() => evaluar(a)}>{evaluando === a.id ? 'Evaluando…' : 'Evaluar ahora'}</button>
                  <button className="btn btn-secundario btn-chico" onClick={() => setHistorial(a)}>Historial</button>
                  <button className="btn btn-secundario btn-chico" onClick={() => pausar(a)}>{a.activa ? 'Pausar' : 'Reanudar'}</button>
                  <button className="btn btn-secundario btn-chico" onClick={() => setFormulario(a)}>Editar</button>
                  <button className="btn btn-peligro btn-chico" onClick={() => eliminar(a)}>Eliminar</button>
                </td>
              </tr>
            ))}
            {alertas.length === 0 && <tr><td colSpan={7} className="vacio-celda">Todavía no hay alertas. Crea la primera con «Nueva alerta».</td></tr>}
          </tbody>
        </table>
      </div>
      {formulario && <FormAlerta inicial={formulario} origenes={origenes} onCancelar={() => setFormulario(null)} onGuardado={() => { setFormulario(null); cargar(); }} />}
      {historial && <Historial alerta={historial} onCerrar={() => setHistorial(null)} />}
    </div>
  );
}
