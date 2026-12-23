import { useCallback, useEffect, useState } from 'react';
import { get, post, put, del } from '../lib/api.js';
import Selector from '../components/Selector.jsx';
import SelectorFecha from '../components/SelectorFecha.jsx';
import { avisar, confirmar, pedirTexto } from '../components/Dialogos.jsx';

const enlaceDe = (p) => `${window.location.origin}/p/${p.token}`;
const fechaCorta = (ms) => new Date(ms).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const aInputLocal = (ms) => {
  if (!ms) return '';
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};
const ETIQUETA = { activa: 'etiqueta-ok', vencida: 'etiqueta-aviso', desactivada: 'etiqueta-gris' };

export default function Presentaciones() {
  const [lista, setLista] = useState(null);
  const [paneles, setPaneles] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // null | {} (nueva) | presentación
  const [copiado, setCopiado] = useState(null);
  const [red, setRed] = useState(null);

  const cargar = useCallback(() => { get('/presentaciones').then((r) => setLista(r.presentaciones)).catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    cargar();
    get('/paneles').then((r) => setPaneles(r.paneles)).catch(() => {});
    get('/red').then(setRed).catch(() => {});
  }, [cargar]);

  // Enlace con la dirección IP de este equipo (no «localhost»), para compartirlo con otros PC de la red.
  const enlaceExterno = (p, ip) => {
    const puerto = red?.puerto;
    const defecto = (red?.https ? 443 : 80) === puerto;
    return `${red?.https ? 'https' : 'http'}://${ip}${defecto ? '' : `:${puerto}`}/p/${p.token}`;
  };
  async function copiarExterno(p) {
    if (!red?.direcciones?.length) { await avisar({ titulo: 'Sin dirección de red', mensaje: 'Este equipo no tiene una dirección de red activa. Conéctalo a la red y vuelve a intentar.' }); return; }
    let ip = red.direcciones[0].ip;
    if (red.direcciones.filter((d) => !d.virtual).length > 1) {
      const r = await pedirTexto({ titulo: 'Este equipo tiene varias direcciones', mensaje: `Escribe la que alcanzan los otros PC: ${red.direcciones.map((d) => `${d.ip} (${d.adaptador})`).join(' · ')}`, valor: ip, textoOk: 'Copiar enlace' });
      if (!r) return;
      ip = r.trim();
    }
    const enlace = enlaceExterno(p, ip);
    if (!red.abierto && !(await confirmar({ titulo: 'El servidor no está abierto a la red', mensaje: 'Ahora solo acepta conexiones de este mismo PC, así que el enlace no abrirá desde otros equipos. Para abrirlo, vuelve a ejecutar el instalador con la opción de red (HOST=0.0.0.0 y el puerto permitido en el firewall). ¿Copiar el enlace igual?', textoOk: 'Copiar igual' }))) return;
    try { await navigator.clipboard.writeText(enlace); setCopiado(`ext${p.id}`); setTimeout(() => setCopiado(null), 2500); } catch { await pedirTexto({ titulo: 'Copia el enlace externo', mensaje: 'Tu navegador no permitió copiarlo solo: selecciónalo y cópialo con Ctrl+C.', valor: enlace, soloLectura: true, textoOk: 'Listo' }); }
  }
  async function copiar(p) {
    try { await navigator.clipboard.writeText(enlaceDe(p)); setCopiado(p.id); setTimeout(() => setCopiado(null), 2000); } catch { await pedirTexto({ titulo: 'Copia el enlace', mensaje: 'Tu navegador no permitió copiarlo solo: selecciónalo y cópialo con Ctrl+C.', valor: enlaceDe(p), soloLectura: true, textoOk: 'Listo' }); }
  }
  async function accion(promesa) { setError(''); try { await promesa; cargar(); } catch (e) { setError(e.message); } }
  const alternar = (p) => accion(put(`/presentaciones/${p.id}`, {
    nombre: p.nombre, paneles: p.paneles.map((x) => x.id), segundos: p.segundos, expira: p.expira, activo: !p.activo,
  }));
  const renovar = async (p) => {
    if (await confirmar({ titulo: 'Renovar enlace', mensaje: `El enlace actual de «${p.nombre}» dejará de funcionar y se creará uno nuevo. ¿Continuar?`, textoOk: 'Renovar' })) accion(post(`/presentaciones/${p.id}/renovar`));
  };
  const eliminar = async (p) => {
    if (await confirmar({ titulo: 'Eliminar presentación', mensaje: `¿Eliminar la presentación «${p.nombre}»? Su enlace dejará de funcionar para siempre.`, peligro: true })) accion(del(`/presentaciones/${p.id}`));
  };

  return (
    <div>
      <div className="encabezado">
        <div>
          <h1>Presentaciones públicas</h1>
          <p className="ayuda">Un enlace que muestra uno o varios paneles en rotación, sin iniciar sesión: pensado para pantallas de sala o para compartir. Quien tenga el enlace ve los datos de esos paneles.</p>
        </div>
        <button className="btn btn-primario" disabled={!paneles.length} onClick={() => setForm({})}>+ Nueva presentación</button>
      </div>
      {!paneles.length && lista && <div className="aviso">Crea primero algún panel para poder publicarlo.</div>}
      {error && <div className="error" role="alert">{error}</div>}
      <div className="pantallas-rejilla">
        {lista?.map((p) => {
          const ext = red?.direcciones?.length ? enlaceExterno(p, red.direcciones[0].ip) : null;
          return (
            <article key={p.id} className={`pantalla-tarjeta ${p.activo ? '' : 'inactiva'}`}>
              <header>
                <h3>{p.nombre}</h3>
                <span className={`etiqueta ${ETIQUETA[p.estado]}`}>{p.estado}</span>
              </header>
              <ul className="pantalla-paneles">
                {p.paneles.map((x, i) => <li key={x.id ?? i}><span>{i + 1}.</span> {x.nombre ?? '(eliminado)'}</li>)}
                {p.paneles.length > 1 && <li className="pantalla-seg">Rota cada {p.segundos} s</li>}
              </ul>
              <p className="pantalla-meta">
                {p.tiene_clave ? '🔒 Con contraseña' : 'Solo el enlace'} · {p.expira ? `vence ${fechaCorta(p.expira)}` : 'sin vencimiento'} · {p.vistas} {p.vistas === 1 ? 'vista' : 'vistas'}{p.listada ? ' · en la lista pública' : ''}
              </p>
              <label className="pantalla-campo">Dirección en este equipo
                <input readOnly value={enlaceDe(p)} onFocus={(e) => e.target.select()} />
              </label>
              <label className="pantalla-campo">Dirección para otros equipos de la red
                <input readOnly value={ext || 'Sin dirección de red activa'} onFocus={(e) => e.target.select()} />
              </label>
              <div className="pantalla-botones">
                <a className="btn btn-primario btn-chico" href={enlaceDe(p)} target="_blank" rel="noreferrer">▷ Abrir</a>
                <button className="btn btn-secundario btn-chico" onClick={() => copiar(p)}>{copiado === p.id ? '✓ Copiado' : 'Copiar'}</button>
                <button className="btn btn-secundario btn-chico" onClick={() => copiarExterno(p)} title="Copia el enlace con la dirección IP de este equipo, para abrirlo desde otros PC de la red">{copiado === `ext${p.id}` ? '✓ Copiado' : 'Copiar enlace externo'}</button>
                <button className="btn btn-secundario btn-chico" onClick={() => setForm(p)}>Editar</button>
                <button className="btn btn-secundario btn-chico" onClick={() => alternar(p)}>{p.activo ? 'Ocultar' : 'Activar'}</button>
                <button className="btn btn-secundario btn-chico" onClick={() => renovar(p)} title="Genera un enlace nuevo; el anterior deja de servir">Renovar</button>
                <button className="btn btn-peligro btn-chico" onClick={() => eliminar(p)}>Eliminar</button>
              </div>
            </article>
          );
        })}
        {lista?.length === 0 && <div className="vacio">Todavía no hay presentaciones públicas.</div>}
      </div>
      {form && <PresentacionForm inicial={form} paneles={paneles} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); cargar(); }} />}
    </div>
  );
}

function PresentacionForm({ inicial, paneles, onCerrar, onGuardado }) {
  const editando = !!inicial.id;
  const [nombre, setNombre] = useState(inicial.nombre || '');
  const [elegidos, setElegidos] = useState((inicial.paneles || []).filter((p) => p.nombre !== null).map((p) => p.id));
  const [segundos, setSegundos] = useState(inicial.segundos || 20);
  // Por panel: segundos propios (vacío = el general) y pestañas que se muestran (sin lista = todas).
  const [detalle, setDetalle] = useState(() => Object.fromEntries(Object.entries(inicial.detalle || {}).map(([id, d]) => [id, { seg: d.seg ?? '', pestanas: d.pestanas || null }])));
  const [pestanasDe, setPestanasDe] = useState({}); // id de panel -> [{id, nombre}]
  const poner = (id, parte) => setDetalle((d) => ({ ...d, [id]: { seg: '', pestanas: null, ...(d[id] || {}), ...parte } }));
  const [expira, setExpira] = useState(aInputLocal(inicial.expira));
  const [clave, setClave] = useState('');
  const [quitarClave, setQuitarClave] = useState(false);
  const [listada, setListada] = useState(!!inicial.listada);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    elegidos.filter((id) => !pestanasDe[id]).forEach((id) => {
      get(`/paneles/${id}`).then((r) => setPestanasDe((m) => ({ ...m, [id]: r.panel.pestanas || [] }))).catch(() => setPestanasDe((m) => ({ ...m, [id]: [] })));
    });
  }, [elegidos, pestanasDe]);
  const nombreDe = (id) => paneles.find((p) => p.id === id)?.nombre ?? '?';
  const libres = paneles.filter((p) => !elegidos.includes(p.id));

  const mover = (i, paso) => {
    const l = [...elegidos];
    [l[i], l[i + paso]] = [l[i + paso], l[i]];
    setElegidos(l);
  };

  async function guardar(e) {
    e.preventDefault();
    setError('');
    if (!elegidos.length) { setError('Elige al menos un panel.'); return; }
    const detalleEnvio = {};
    for (const id of elegidos) {
      const d = detalle[id] || {};
      const salida = {};
      if (d.seg !== '' && d.seg !== undefined && d.seg !== null) salida.seg = Number(d.seg);
      if (d.pestanas && d.pestanas.length) salida.pestanas = d.pestanas;
      if (Object.keys(salida).length) detalleEnvio[id] = salida;
    }
    setOcupado(true);
    const datos = {
      nombre, paneles: elegidos, segundos: Number(segundos), detalle: detalleEnvio, expira: expira ? new Date(expira).getTime() : null,
      listada, ...(clave ? { clave } : {}), ...(quitarClave ? { quitar_clave: true } : {}),
    };
    try {
      if (editando) await put(`/presentaciones/${inicial.id}`, datos); else await post('/presentaciones', datos);
      onGuardado();
    } catch (err) { setError(err.message); setOcupado(false); }
  }

  return (
    <div className="modal-fondo">
      <form className="modal" onSubmit={guardar}>
        <h2>{editando ? 'Editar presentación' : 'Nueva presentación pública'}</h2>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="cuadricula-form">
          <label className="ancho-completo">Nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} placeholder="Indicadores de planta" required autoFocus />
          </label>

          <fieldset className="ancho-completo">
            <legend>Paneles en el orden en que rotan</legend>
            {elegidos.length === 0 && <p className="ayuda">Agrega paneles desde la lista de abajo.</p>}
            {elegidos.map((id, i) => (
              <div key={id} className="item-orden">
                <span className="item-orden-nombre">{i + 1}. {nombreDe(id)}</span>
                <span className="tarjeta-acciones">
                  <button type="button" className="icono" title="Subir" disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
                  <button type="button" className="icono" title="Bajar" disabled={i === elegidos.length - 1} onClick={() => mover(i, 1)}>↓</button>
                  <button type="button" className="icono peligro" title="Quitar" onClick={() => setElegidos(elegidos.filter((x) => x !== id))}>✕</button>
                </span>
                <div className="item-orden-detalle">
                  <label>Segundos
                    <input type="number" min={5} max={600} value={detalle[id]?.seg ?? ''} placeholder={String(segundos)} onChange={(e) => poner(id, { seg: e.target.value })} />
                  </label>
                  {(pestanasDe[id]?.length || 0) > 1 && (
                    <div className="item-orden-pestanas" role="group" aria-label="Pestañas que se muestran">
                      <span className="ayuda">Pestañas:</span>
                      {pestanasDe[id].map((t) => {
                        const marcadas = detalle[id]?.pestanas || pestanasDe[id].map((x) => x.id);
                        const activa = marcadas.includes(t.id);
                        return (
                          <label key={t.id} className="casilla">
                            <input type="checkbox" checked={activa} disabled={activa && marcadas.length === 1}
                              onChange={() => poner(id, { pestanas: activa ? marcadas.filter((x) => x !== t.id) : pestanasDe[id].map((x) => x.id).filter((x) => x === t.id || marcadas.includes(x)) })} /> {t.nombre}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {libres.length > 0 && (
              <Selector value="" onChange={(e) => { if (e.target.value) setElegidos([...elegidos, Number(e.target.value)]); }} aria-label="Agregar panel">
                <option value="">+ Agregar un panel…</option>
                {libres.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </Selector>
            )}
          </fieldset>

          <label>Segundos por panel (general)
            <input type="number" min={5} max={600} value={segundos} onChange={(e) => setSegundos(e.target.value)} disabled={elegidos.length < 2} />
            <span className="ayuda">{elegidos.length < 2 ? 'Solo aplica con 2 o más paneles.' : 'Entre 5 y 600.'}</span>
          </label>
          <label>Vence el (opcional)
            <SelectorFecha value={expira} onChange={(e) => setExpira(e.target.value)} />
            <span className="ayuda">Después de esta fecha el enlace deja de funcionar.</span>
          </label>

          <label className="ancho-completo">
            {editando && inicial.tiene_clave ? 'Cambiar la contraseña (opcional)' : 'Contraseña (opcional)'}
            <input type="password" value={clave} onChange={(e) => { setClave(e.target.value); setQuitarClave(false); }} autoComplete="new-password" minLength={6}
              placeholder={editando && inicial.tiene_clave ? 'Sin cambios' : 'Vacío: cualquiera con el enlace puede verla'} />
          </label>
          {editando && inicial.tiene_clave && (
            <label className="casilla ancho-completo">
              <input type="checkbox" checked={quitarClave} onChange={(e) => { setQuitarClave(e.target.checked); if (e.target.checked) setClave(''); }} /> Quitar la contraseña
            </label>
          )}
          <label className="casilla ancho-completo">
            <input type="checkbox" checked={listada} onChange={(e) => setListada(e.target.checked)} /> Mostrarla en la lista pública (pantalla de inicio de pantallas)
          </label>
          {listada && <p className="ayuda ancho-completo">Cualquiera que abra la dirección <strong>/p</strong> verá el nombre de esta presentación y podrá abrirla{clave || (editando && inicial.tiene_clave && !quitarClave) ? ' (le pedirá la contraseña)' : ' sin contraseña'}.</p>}
        </div>
        <p className="ayuda" style={{ marginTop: 12 }}>
          El enlace público muestra los gráficos y sus datos, no las consultas ni las conexiones. Para verlo desde otros equipos, el servidor debe ser accesible por la red (ver «Acceso desde la red» en el README).
        </p>
        <div className="modal-pie">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" disabled={ocupado}>{editando ? 'Guardar' : 'Crear presentación'}</button>
        </div>
      </form>
    </div>
  );
}
