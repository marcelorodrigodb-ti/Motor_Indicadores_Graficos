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
  const [menuId, setMenuId] = useState(null);
  const [red, setRed] = useState(null);

  const cargar = useCallback(() => { get('/presentaciones').then((r) => setLista(r.presentaciones)).catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    cargar();
    get('/paneles').then((r) => setPaneles(r.paneles)).catch(() => {});
    get('/red').then(setRed).catch(() => {});
  }, [cargar]);
  // Las pantallas conectadas cambian solas: se vuelve a leer la lista cada 20 s (sin molestar si hay un cuadro abierto).
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden && !form) cargar(); }, 20000);
    return () => clearInterval(t);
  }, [cargar, form]);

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
    nombre: p.nombre, items: p.items.filter((i) => i.nombre !== null).map((i) => ({ panel: i.panel, pestana: i.pestana, ...(i.seg ? { seg: i.seg } : {}) })), segundos: p.segundos, expira: p.expira, activo: !p.activo,
  }));
  const recargarPantallas = async (p) => {
    try { await post(`/presentaciones/${p.id}/recargar`); avisar({ titulo: 'Recarga enviada', mensaje: 'Las pantallas abiertas se recargarán en unos 20 segundos.' }); } catch (e) { setError(e.message); }
  };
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
                <span className="pantalla-cab-der">
                  <span className={`etiqueta ${ETIQUETA[p.estado]} ${p.estado === 'activa' ? 'etiqueta-viva' : ''}`}>{p.estado}</span>
                  <span className="pn-menu-caja">
                    <button type="button" className="pn-mas" aria-haspopup="menu" aria-expanded={menuId === p.id} aria-label={`Más acciones de ${p.nombre}`} onClick={() => setMenuId(menuId === p.id ? null : p.id)}>⋯</button>
                    {menuId === p.id && (
                      <div className="pn-menu" role="menu" onMouseLeave={() => setMenuId(null)}>
                        <button role="menuitem" onClick={() => { setMenuId(null); setForm(p); }}>Editar</button>
                        <button role="menuitem" onClick={() => { setMenuId(null); copiar(p); }}>Copiar enlace de este equipo</button>
                        <button role="menuitem" onClick={() => { setMenuId(null); recargarPantallas(p); }}>Recargar las pantallas</button>
                        <button role="menuitem" onClick={() => { setMenuId(null); alternar(p); }}>{p.activo ? 'Ocultar' : 'Activar'}</button>
                        <button role="menuitem" onClick={() => { setMenuId(null); renovar(p); }}>Renovar enlace</button>
                        <button role="menuitem" className="peligro" onClick={() => { setMenuId(null); eliminar(p); }}>Eliminar</button>
                      </div>
                    )}
                  </span>
                </span>
              </header>
              <ul className="pantalla-paneles">
                {p.items.map((x, i) => <li key={i}><span>{i + 1}.</span> {x.nombre ?? '(eliminado)'}{x.pestana_nombre && p.items.some((y) => y.panel === x.panel && y.pestana !== x.pestana) ? ` · ${x.pestana_nombre}` : ''} <small className="pantalla-seg">{x.seg || p.segundos} s</small></li>)}
                {p.items.length > 1 && <li className="pantalla-seg">Rota por las diapositivas en este orden</li>}
              </ul>
              <p className={`pantalla-conectadas${p.pantallas ? ' hay' : ''}`} title="Pantallas que tienen abierta esta presentación en este momento">
                <span className="punto-vivo" aria-hidden="true" />
                {p.pantallas ? `${p.pantallas} ${p.pantallas === 1 ? 'pantalla conectada' : 'pantallas conectadas'}` : 'Ninguna pantalla conectada'}
              </p>
              <p className="pantalla-meta">
                {p.tiene_clave ? '🔒 Con contraseña' : 'Solo el enlace'} · {p.expira ? `vence ${fechaCorta(p.expira)}` : 'sin vencimiento'} · {p.vistas} {p.vistas === 1 ? 'vista' : 'vistas'}{p.listada ? ' · en la lista pública' : ''}
              </p>
              <label className="pantalla-campo">{ext ? 'Dirección para la red (otros equipos)' : 'Dirección en este equipo'}
                <input readOnly value={ext || enlaceDe(p)} onFocus={(e) => e.target.select()} />
              </label>
              <div className="pantalla-botones">
                <a className="btn btn-primario btn-chico" href={enlaceDe(p)} target="_blank" rel="noreferrer">▷ Abrir</a>
                <button className="btn btn-secundario btn-chico" onClick={() => (ext ? copiarExterno(p) : copiar(p))} title={ext ? 'Copia el enlace con la dirección IP de este equipo, para abrirlo desde otros PC de la red' : 'Copia el enlace'}>{copiado === p.id || copiado === `ext${p.id}` ? '✓ Copiado' : 'Copiar enlace'}</button>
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
  // La presentación es una lista ordenada de diapositivas: cada una es un panel con UNA de sus pestañas y, si se quiere, su propio tiempo.
  const [items, setItems] = useState(() => (inicial.items || []).filter((i) => i.nombre !== null).map((i, k) => ({ k, panel: i.panel, pestana: i.pestana, seg: i.seg ?? '' })));
  const [contador, setContador] = useState(1000);
  const [segundos, setSegundos] = useState(inicial.segundos || 20);
  const [pestanasDe, setPestanasDe] = useState({}); // id de panel -> [{id, nombre}]
  const [expira, setExpira] = useState(aInputLocal(inicial.expira));
  const [clave, setClave] = useState('');
  const [quitarClave, setQuitarClave] = useState(false);
  const [listada, setListada] = useState(!!inicial.listada);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    [...new Set(items.map((i) => i.panel))].filter((id) => !pestanasDe[id]).forEach((id) => {
      get(`/paneles/${id}`).then((r) => setPestanasDe((m) => ({ ...m, [id]: r.panel.pestanas || [] }))).catch(() => setPestanasDe((m) => ({ ...m, [id]: [] })));
    });
  }, [items, pestanasDe]);
  const nombreDe = (id) => paneles.find((p) => p.id === id)?.nombre ?? '?';
  const cambiar = (k, parte) => setItems((l) => l.map((i) => (i.k === k ? { ...i, ...parte } : i)));
  // Al agregar un panel se elige su primera pestaña; si tiene una sola, queda esa por defecto.
  const agregar = async (id) => {
    let tabs = pestanasDe[id];
    if (!tabs) { try { tabs = (await get(`/paneles/${id}`)).panel.pestanas || []; } catch { tabs = []; } setPestanasDe((m) => ({ ...m, [id]: tabs })); }
    setItems((l) => [...l, { k: contador, panel: id, pestana: tabs[0]?.id || '', seg: '' }]);
    setContador((c) => c + 1);
  };
  const cambiarPanel = async (k, id) => {
    let tabs = pestanasDe[id];
    if (!tabs) { try { tabs = (await get(`/paneles/${id}`)).panel.pestanas || []; } catch { tabs = []; } setPestanasDe((m) => ({ ...m, [id]: tabs })); }
    cambiar(k, { panel: id, pestana: tabs[0]?.id || '' });
  };
  const mover = (i, paso) => {
    const l = [...items];
    [l[i], l[i + paso]] = [l[i + paso], l[i]];
    setItems(l);
  };

  async function guardar(e) {
    e.preventDefault();
    setError('');
    if (!items.length) { setError('Agrega al menos una diapositiva (un panel con su pestaña).'); return; }
    const itemsEnvio = items.map((i) => ({ panel: i.panel, pestana: i.pestana, ...(i.seg !== '' && i.seg !== null ? { seg: Number(i.seg) } : {}) }));
    setOcupado(true);
    const datos = {
      nombre, items: itemsEnvio, segundos: Number(segundos), expira: expira ? new Date(expira).getTime() : null,
      listada, ...(clave ? { clave } : {}), ...(quitarClave ? { quitar_clave: true } : {}),
    };
    try {
      if (editando) await put(`/presentaciones/${inicial.id}`, datos); else await post('/presentaciones', datos);
      onGuardado();
    } catch (err) { setError(err.message); setOcupado(false); }
  }

  return (
    <div className="modal-fondo">
      <form className="modal modal-ancho" onSubmit={guardar}>
        <h2>{editando ? 'Editar presentación' : 'Nueva presentación pública'}</h2>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="cuadricula-form">
          <label className="ancho-completo">Nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} placeholder="Indicadores de planta" required autoFocus />
          </label>

          <fieldset className="ancho-completo diapositivas">
            <legend>Diapositivas, en el orden en que rotan</legend>
            {items.length === 0 && <p className="ayuda">Agrega un panel con el selector de abajo. Después elige su pestaña y cuánto tiempo se muestra. El mismo panel se puede agregar otra vez con otra pestaña.</p>}
            {items.length > 0 && (
              <div className="diap-fila diap-cabecera" aria-hidden="true">
                <span /><span>Panel</span><span>Pestaña</span><span>Segundos</span><span />
              </div>
            )}
            {items.map((it, i) => (
              <div key={it.k} className="diap-fila">
                <span className="diap-num">{i + 1}</span>
                <Selector value={String(it.panel)} onChange={(e) => cambiarPanel(it.k, Number(e.target.value))} aria-label={`Panel de la diapositiva ${i + 1}`}>
                  {paneles.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </Selector>
                {(pestanasDe[it.panel]?.length || 0) > 1 ? (
                  <Selector value={it.pestana} onChange={(e) => cambiar(it.k, { pestana: e.target.value })} aria-label={`Pestaña de la diapositiva ${i + 1}`}>
                    {pestanasDe[it.panel].map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                  </Selector>
                ) : <span className="diap-unica" title="Este panel tiene una sola pestaña">{pestanasDe[it.panel]?.[0]?.nombre ?? '…'}</span>}
                <input type="number" min={5} max={600} value={it.seg} placeholder={String(segundos)} aria-label={`Segundos de la diapositiva ${i + 1}`} onChange={(e) => cambiar(it.k, { seg: e.target.value })} />
                <span className="diap-acciones">
                  <button type="button" className="icono" title="Subir" disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
                  <button type="button" className="icono" title="Bajar" disabled={i === items.length - 1} onClick={() => mover(i, 1)}>↓</button>
                  <button type="button" className="icono peligro" title="Quitar" onClick={() => setItems(items.filter((x) => x.k !== it.k))}>✕</button>
                </span>
              </div>
            ))}
            {paneles.length > 0 && (
              <Selector value="" onChange={(e) => { if (e.target.value) agregar(Number(e.target.value)); }} aria-label="Agregar panel">
                <option value="">+ Agregar un panel…</option>
                {paneles.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </Selector>
            )}
          </fieldset>

          <label>Segundos por diapositiva (general)
            <input type="number" min={5} max={600} value={segundos} onChange={(e) => setSegundos(e.target.value)} disabled={items.length < 2} />
            <span className="ayuda">{items.length < 2 ? 'Solo aplica con 2 o más diapositivas.' : 'Entre 5 y 600. Cada diapositiva puede tener su propio tiempo.'}</span>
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
