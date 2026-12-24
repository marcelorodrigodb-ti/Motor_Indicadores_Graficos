import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { get, post, put } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import WidgetCard from '../components/WidgetCard.jsx';
import EditorPanel from '../components/EditorPanel.jsx';
import { agruparPestanas } from '../lib/grupos.js';
import Rejilla from '../components/Rejilla.jsx';
import Pestanas from '../components/Pestanas.jsx';
import Ampliado from '../components/Ampliado.jsx';
import BarraFiltros from '../components/BarraFiltros.jsx';
import EditorVariables from '../components/EditorVariables.jsx';
import ConfiguracionPanel, { IconoConfig } from '../components/ConfiguracionPanel.jsx';
import { leerFiltros, textoFiltros, elegidos } from '../lib/filtros.js';
import { acomodar, lugarLibre } from '../lib/rejilla.js';
import { confirmar } from '../components/Dialogos.jsx';

const hora = (t) => new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
const nuevoId = () => `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const rect = (w) => ({ id: w.id, ...w.pos });

// Vuelve a acomodar una pestaña sin solapes; «fijoId» es el widget que no debe moverse.
function ordenarPestana(widgets, pestana, fijoId) {
  const propios = widgets.filter((w) => w.pestana === pestana);
  const nuevas = new Map(acomodar(propios.map(rect), fijoId).map((r) => [r.id, r]));
  return widgets.map((w) => (nuevas.has(w.id) ? { ...w, pos: { ...w.pos, x: nuevas.get(w.id).x, y: nuevas.get(w.id).y } } : w));
}

export default function PanelVer() {
  const { id } = useParams();
  const { puedeEditar: rolEdita } = useAuth();
  const ubicacion = useLocation();
  const [panel, setPanel] = useState(null); // lo que se muestra y edita
  // Editar depende del rol y también de qué nivel tiene esta persona sobre este tablero (ver / editar / propietario).
  const puedeEditar = rolEdita && ['editar', 'propietario'].includes(panel?.mi_nivel);
  const [configurando, setConfigurando] = useState(false);
  const [version, setVersion] = useState(0);
  const [datos, setDatos] = useState({}); // id de widget -> datos
  const [minuto, setMinuto] = useState(null);
  const [proxima, setProxima] = useState(null); // cuándo el servidor vuelve a leer los datos
  const [pantallaCompleta, setPantallaCompleta] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const cambio = () => {
      const si = !!document.fullscreenElement;
      setPantallaCompleta(si);
      document.documentElement.classList.toggle('modo-pantalla', si);
    };
    document.addEventListener('fullscreenchange', cambio);
    return () => { document.removeEventListener('fullscreenchange', cambio); document.documentElement.classList.remove('modo-pantalla'); };
  }, []);
  // Rotación automática entre las pestañas del panel (solo en pantalla completa); cada panel recuerda su intervalo en este navegador.
  const [rotacion, setRotacion] = useState(() => Number(localStorage.getItem(`mg_rotacion_${id}`)) || 0);
  const elegirRotacion = (s) => { setRotacion(s); if (s) localStorage.setItem(`mg_rotacion_${id}`, String(s)); else localStorage.removeItem(`mg_rotacion_${id}`); };
  const idsPestanas = (panel?.pestanas || []).map((x) => x.id).join('|');
  useEffect(() => {
    if (!rotacion || !pantallaCompleta || !idsPestanas) return undefined;
    const lista = idsPestanas.split('|');
    if (lista.length < 2) return undefined;
    const t = setInterval(() => setPestana((actual) => lista[(Math.max(0, lista.indexOf(actual)) + 1) % lista.length]), rotacion * 1000);
    return () => clearInterval(t);
  }, [rotacion, pantallaCompleta, idsPestanas]);
  const alternarPantallaCompleta = () => {
    if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const [editando, setEditando] = useState(!!ubicacion.state?.editar && rolEdita);
  const [sucio, setSucio] = useState(false);
  const [formulario, setFormulario] = useState(null); // null | { tipo } (nuevo) | widget
  const [menuAgregar, setMenuAgregar] = useState(false);
  const [origenes, setOrigenes] = useState([]);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [pestana, setPestana] = useState(null); // id de la pestaña a la vista
  const [ampliado, setAmpliado] = useState(null); // widget ampliado
  const [editorFiltros, setEditorFiltros] = useState(false);
  const [variables, setVariables] = useState([]); // definiciones con sus opciones
  const [params, setParams] = useSearchParams();
  const temporizador = useRef(null);

  // Lo que eligió quien mira (rango y variables) vive en la dirección: se puede compartir y sobrevive a recargar.
  const textoF = params.get('f') || '';
  const filtros = useMemo(() => leerFiltros(textoF), [textoF]);
  const filtrosRef = useRef(filtros);
  filtrosRef.current = filtros;

  // Los datos se piden juntos (una sola respuesta) y se renuevan cuando el servidor cierra el minuto.
  const cargarDatos = useCallback(async () => {
    try {
      const f = filtrosRef.current;
      const r = await get(`/paneles/${id}/datos${textoFiltros(f) ? `?contexto=${encodeURIComponent(JSON.stringify(f))}` : ''}`);
      setDatos(r.widgets);
      setMinuto(r.minuto);
      setProxima(r.proxima);
      setError('');
      return r.proxima;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [id]);

  useEffect(() => {
    let vivo = true;
    get(`/paneles/${id}`).then((r) => {
      if (!vivo) return;
      setPanel(r.panel);
      setVersion(r.panel.version);
      setPestana((actual) => (r.panel.pestanas.some((p) => p.id === actual) ? actual : r.panel.pestanas[0].id));
    }).catch((err) => vivo && setError(err.message));
    get('/origenes').then((r) => vivo && setOrigenes(r.origenes)).catch(() => {});
    return () => { vivo = false; };
  }, [id]);

  // El servidor lee los orígenes una sola vez por periodo (lo fija quien administra el panel) y todos ven lo mismo:
  // aquí solo se vuelve a pedir cuando llega la hora de la próxima actualización.
  const intervalo = panel ? panel.ajustes.actualizar_min ?? 1 : 1;
  const proximaRef = useRef(0);
  useEffect(() => {
    let vivo = true;
    async function ciclo() {
      const p = document.hidden ? null : await cargarDatos();
      if (!vivo) return;
      if (p) proximaRef.current = p;
      temporizador.current = setTimeout(ciclo, p ? Math.max(p + 1500 - Date.now(), 5000) : 15000);
    }
    ciclo();
    const alVolver = () => {
      if (document.hidden) return;
      if (Date.now() >= proximaRef.current) { clearTimeout(temporizador.current); ciclo(); }
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => { vivo = false; clearTimeout(temporizador.current); document.removeEventListener('visibilitychange', alVolver); };
  }, [id, cargarDatos, intervalo]);

  // Al cambiar los filtros se vuelve a leer enseguida (la primera lectura ya la hace el ciclo de arriba).
  const primeraVez = useRef(true);
  useEffect(() => {
    if (primeraVez.current) { primeraVez.current = false; return; }
    cargarDatos();
  }, [textoF, cargarDatos]);

  // Opciones de las variables: del servidor; mientras se editan sin guardar, con las definiciones nuevas.
  const clave = panel ? JSON.stringify(panel.ajustes) : '';
  useEffect(() => {
    if (!panel) return undefined;
    let vivo = true;
    const pedir = sucio && puedeEditar ? post('/variables/opciones', { ajustes: panel.ajustes }) : get(`/paneles/${id}/variables`);
    pedir.then((r) => vivo && setVariables(r.variables)).catch(() => vivo && setVariables([]));
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, clave, sucio, minuto]);

  const aplicarFiltros = (nuevo) => { const t = textoFiltros(nuevo); setParams(t ? { f: t } : {}, { replace: true }); };
  const cambiarRango = (r) => aplicarFiltros({ ...r, ...(filtros.vars ? { vars: filtros.vars } : {}) });
  function cambiarVariable(nombre, lista) {
    const v = variables.find((x) => x.nombre === nombre);
    const porDefecto = elegidos(v, {});
    const igual = lista.length === porDefecto.length && lista.every((x) => porDefecto.includes(x));
    const vars = { ...filtros.vars };
    if (igual) delete vars[nombre]; else vars[nombre] = lista;
    const { rango, desde, hasta } = filtros;
    aplicarFiltros({ ...(rango ? { rango } : {}), ...(desde !== undefined ? { desde, hasta } : {}), ...(Object.keys(vars).length ? { vars } : {}) });
  }

  const cambiar = (cambios) => { setPanel((p) => ({ ...p, ...cambios })); setSucio(true); };

  function aceptarWidget(w) {
    const existe = panel.widgets.some((x) => x.id === w.id);
    let widgets;
    if (existe) {
      widgets = panel.widgets.map((x) => (x.id === w.id ? { ...w, pestana: x.pestana } : x));
      widgets = ordenarPestana(widgets, panel.widgets.find((x) => x.id === w.id).pestana, w.id);
    } else {
      const aqui = panel.widgets.filter((x) => x.pestana === pestana).map(rect);
      const lugar = lugarLibre(aqui, w.pos.w, w.pos.h);
      widgets = [...panel.widgets, { ...w, pestana, pos: { ...w.pos, ...lugar } }];
    }
    cambiar({ widgets });
    setFormulario(null);
  }
  const quitar = async (w) => {
    if (!(await confirmar({ titulo: 'Quitar widget', mensaje: `¿Quitar «${w.titulo}» del panel?`, textoOk: 'Quitar', peligro: true }))) return;
    cambiar({ widgets: ordenarPestana(panel.widgets.filter((x) => x.id !== w.id), w.pestana, null) });
  };
  // «+ Pestaña» en una tarjeta: la convierte en tarjeta con pestañas (si no lo era) y abre el editor para el gráfico de la pestaña nueva.
  function agregarPestana(w) {
    const grupo = (w.config?.tarjeta_grupo || '').trim() || w.titulo.slice(0, 40) || 'Tarjeta';
    if (!w.config?.tarjeta_grupo) cambiar({ widgets: panel.widgets.map((x) => (x.id === w.id ? { ...x, config: { ...x.config, tarjeta_grupo: grupo, tarjeta_pestana: x.config?.tarjeta_pestana || x.titulo.slice(0, 40) } } : x)) });
    setFormulario({ config: { tarjeta_grupo: grupo } });
  }
  function duplicar(w) {
    const aqui = panel.widgets.filter((x) => x.pestana === w.pestana).map(rect);
    const copia = { ...w, id: nuevoId(), titulo: `${w.titulo} (copia)`.slice(0, 80), pos: { ...w.pos, ...lugarLibre(aqui, w.pos.w, w.pos.h) } };
    cambiar({ widgets: [...panel.widgets, copia] });
  }
  // Copiar y pegar un widget entre paneles: la copia vive en el navegador (localStorage), así sirve para pasar de un panel a otro.
  const CLAVE_COPIA = 'mg_widget_copiado';
  const leerCopia = () => { try { const c = JSON.parse(localStorage.getItem(CLAVE_COPIA) || 'null'); return c?.widget ? c : null; } catch { return null; } };
  const [copiado, setCopiado] = useState(leerCopia);
  useEffect(() => {
    const alCambiar = (e) => { if (e.key === CLAVE_COPIA) setCopiado(leerCopia()); };
    window.addEventListener('storage', alCambiar);
    return () => window.removeEventListener('storage', alCambiar);
  }, []);
  function copiar(w) {
    const { id: _id, pestana: _pestana, ...resto } = w;
    const c = { widget: JSON.parse(JSON.stringify(resto)), de: panel.nombre };
    try { localStorage.setItem(CLAVE_COPIA, JSON.stringify(c)); setCopiado(c); } catch { setError('No se pudo copiar el widget en este navegador.'); }
  }
  function pegar() {
    const c = leerCopia();
    if (!c) return;
    const w = c.widget;
    const aqui = panel.widgets.filter((x) => x.pestana === pestana).map(rect);
    const ancho = w.pos?.w || 16; const alto = w.pos?.h || 15;
    const nuevo = { ...w, id: nuevoId(), pestana: pestana, pos: { ...(w.pos || {}), w: ancho, h: alto, ...lugarLibre(aqui, ancho, alto) } };
    cambiar({ widgets: [...panel.widgets, nuevo] });
  }
  // Un solo widget como archivo JSON: sin claves ni direcciones; del origen solo van su nombre y tipo.
  function descargarWidget(w) {
    const { id: _id, pestana: _pestana, origen_id, ...resto } = w;
    const o = origenes.find((x) => x.id === origen_id);
    const archivo = { formato: 'motor-grafico/widget', version: 1, exportado: new Date().toISOString(), widget: { ...resto, origen_ref: o ? 'o1' : null }, origenes: o ? [{ ref: 'o1', nombre: o.nombre, tipo: o.tipo }] : [] };
    const nombre = String(w.titulo || w.tipo || 'widget').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'widget';
    const url = URL.createObjectURL(new Blob([JSON.stringify(archivo, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `widget-${nombre}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const entradaArchivo = useRef(null);
  async function subirWidget(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      if (f.size > 1024 * 1024) throw new Error('El archivo es demasiado grande para ser un widget.');
      const d = JSON.parse(await f.text());
      if (d?.formato !== 'motor-grafico/widget' || d.version !== 1 || !d.widget || typeof d.widget !== 'object') throw new Error('El archivo no es un widget exportado por Motor Gráfico.');
      const { origen_ref, id: _i, pestana: _p, origen_id: _o, ...w } = d.widget;
      // El origen se busca en esta instalación por nombre y tipo; si no existe, queda sin origen para elegirlo en el editor.
      const pedido = (d.origenes || []).find((x) => x.ref === origen_ref);
      const local = pedido && origenes.find((x) => x.nombre === pedido.nombre && x.tipo === pedido.tipo);
      const aqui = panel.widgets.filter((x) => x.pestana === pestana).map(rect);
      const ancho = Number(w.pos?.w) || 16; const alto = Number(w.pos?.h) || 15;
      const nuevo = { ...w, id: nuevoId(), pestana, origen_id: local ? local.id : null, pos: { ...(w.pos || {}), w: ancho, h: alto, ...lugarLibre(aqui, ancho, alto) } };
      cambiar({ widgets: [...panel.widgets, nuevo] });
      setError(pedido && !local ? `Se agregó el widget, pero no hay un origen «${pedido.nombre}» (${pedido.tipo}) en esta instalación: edítalo y elige el origen.` : '');
    } catch (err) { setError(err instanceof SyntaxError ? 'El archivo no es un JSON válido.' : err.message); }
  }
  // Posiciones nuevas tras arrastrar o redimensionar: { id: {x,y,w,h} }.
  const mover = useCallback((cambio) => {
    setPanel((p) => ({ ...p, widgets: p.widgets.map((w) => (cambio[w.id] ? { ...w, pos: { ...w.pos, ...cambio[w.id] } } : w)) }));
    setSucio(true);
  }, []);
  function cambiarPestanas(lista) { cambiar({ pestanas: lista }); }
  async function quitarPestana() {
    const p = panel.pestanas.find((x) => x.id === pestana);
    const cuantos = panel.widgets.filter((w) => w.pestana === pestana).length;
    if (!(await confirmar({ titulo: 'Quitar pestaña', mensaje: `¿Quitar la pestaña «${p.nombre}»${cuantos ? ` y sus ${cuantos} widgets` : ''}?`, textoOk: 'Quitar', peligro: true }))) return;
    const resto = panel.pestanas.filter((x) => x.id !== pestana);
    cambiar({ pestanas: resto, widgets: panel.widgets.filter((w) => w.pestana !== pestana) });
    setPestana(resto[0].id);
  }

  async function guardar() {
    setGuardando(true);
    setError('');
    try {
      const r = await put(`/paneles/${id}`, { nombre: panel.nombre, descripcion: panel.descripcion, widgets: panel.widgets, pestanas: panel.pestanas, ajustes: panel.ajustes, version });
      setVersion(r.version);
      setSucio(false);
      setEditando(false);
      cargarDatos();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function descartar() {
    if (sucio && !(await confirmar({ titulo: 'Descartar cambios', mensaje: 'Se perderán los cambios sin guardar.', textoOk: 'Descartar', peligro: true }))) return;
    const r = await get(`/paneles/${id}`);
    setPanel(r.panel);
    setVersion(r.panel.version);
    setPestana((actual) => (r.panel.pestanas.some((p) => p.id === actual) ? actual : r.panel.pestanas[0].id));
    setSucio(false);
    setEditando(false);
    cargarDatos();
  }

  const delPestana = panel ? panel.widgets.filter((w) => w.pestana === pestana) : [];

  if (!panel) return <div className="panel-vista">{error ? <div className="error">{error}</div> : <div className="centrado">Cargando…</div>}</div>;

  const barraFiltros = (
    <BarraFiltros filtros={filtros} porDefecto={panel.ajustes.rango} variables={variables} onRango={cambiarRango} onVariable={cambiarVariable}
      onLimpiar={() => aplicarFiltros({})} hayCambios={!!textoFiltros(filtros)} completa={panel.ajustes.filtros_completo === true} />
  );
  if (formulario) {
    return (
      <EditorPanel key={formulario.id || 'nuevo'} origenes={origenes} inicial={formulario.id ? formulario : { tipo: formulario.tipo, config: formulario.config }} nombreTablero={panel.nombre} gruposExistentes={[...new Set(panel.widgets.map((w) => w.config?.tarjeta_grupo).filter(Boolean))]}
        ajustes={panel.ajustes} contexto={filtros} barraFiltros={barraFiltros} onAplicar={aceptarWidget} onDescartar={() => setFormulario(null)} />
    );
  }

  return (
    <div className="panel-vista">
      <div className="encabezado">
        <div className="encabezado-titulo">
          <Link to="/" className="boton-salir" title="Salir a Paneles" aria-label="Salir a Paneles"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="M10 17l-5-5 5-5" /><path d="M5 12h12" /></svg></Link>
          <div className="encabezado-texto">
          {editando
            ? <input className="titulo-editable" value={panel.nombre} maxLength={80} onChange={(e) => cambiar({ nombre: e.target.value })} />
            : <h1>{panel.nombre}</h1>}
          <p className="ayuda">{minuto ? `Datos de las ${hora(minuto)} · próxima actualización a las ${hora(proxima)}` : 'Cargando datos…'}
            {panel.mi_nivel === 'ver' && ' · Solo lectura'}
            {!panel.propio && panel.mi_nivel !== 'propietario' && ' · compartido contigo'}</p>
          </div>
        </div>
        <div className="acciones">
            {editando && puedeEditar ? (
              <>
                <div className="menu-agregar">
                  <button className="btn btn-primario" onClick={() => setMenuAgregar((v) => !v)} aria-haspopup="menu" aria-expanded={menuAgregar}>+ Agregar ▾</button>
                  {menuAgregar && (
                    <div className="menu" role="menu" onMouseLeave={() => setMenuAgregar(false)}>
                      <button role="menuitem" onClick={() => { setMenuAgregar(false); setFormulario({}); }}>Visualización</button>
                      <button role="menuitem" onClick={() => { setMenuAgregar(false); setFormulario({ tipo: 'kpi' }); }}>Indicador (KPI)</button>
                      <button role="menuitem" onClick={() => { setMenuAgregar(false); setFormulario({ tipo: 'texto' }); }}>Texto</button>
                      <button role="menuitem" onClick={() => { setMenuAgregar(false); setFormulario({ tipo: 'imagen' }); }}>Imagen</button>
                      <button role="menuitem" onClick={() => { setMenuAgregar(false); setFormulario({ tipo: 'reloj' }); }}>Reloj</button>
                      <button role="menuitem" onClick={() => { setMenuAgregar(false); entradaArchivo.current?.click(); }}>Importar widget (JSON)…</button>
                    </div>
                  )}
                </div>
                <input ref={entradaArchivo} type="file" accept=".json,application/json" hidden onChange={subirWidget} />
                {copiado && <button className="btn btn-secundario" onClick={pegar} title={`Pega aquí una copia de «${copiado.widget.titulo}»${copiado.de ? ` (de ${copiado.de})` : ''}`}>Pegar «{String(copiado.widget.titulo || 'widget').slice(0, 22)}»</button>}
                <button className="btn btn-secundario" onClick={() => setEditorFiltros(true)}>Filtros…</button>
                <button className="btn btn-secundario" onClick={descartar}>Cancelar</button>
                <button className="btn btn-primario" disabled={guardando || !sucio} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
              </>
            ) : (
              <>
                {panel.mi_nivel === 'propietario' && puedeEditar && <button className="btn btn-secundario btn-solo-icono" onClick={() => setConfigurando(true)} title="Configuración" aria-label="Configuración"><IconoConfig tam={18} /></button>}
                {(panel.pestanas?.length || 0) > 1 && (
                  <select className="btn btn-secundario" value={rotacion} onChange={(e) => elegirRotacion(Number(e.target.value))} title="Al ver el panel a pantalla completa, cambia solo de pestaña" aria-label="Rotación automática de pestañas">
                    <option value={0}>Rotación: apagada</option><option value={10}>Rotar cada 10 s</option><option value={20}>Rotar cada 20 s</option><option value={30}>Rotar cada 30 s</option>
                  </select>
                )}
                <button className="btn btn-secundario btn-solo-icono" onClick={alternarPantallaCompleta} title={pantallaCompleta ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'} aria-label="Pantalla completa"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{pantallaCompleta ? <path d="M9 3v4a2 2 0 0 1-2 2H3M21 9h-4a2 2 0 0 1-2-2V3M3 15h4a2 2 0 0 1 2 2v4M15 21v-4a2 2 0 0 1 2-2h4" /> : <path d="M3 9V5a2 2 0 0 1 2-2h4M15 3h4a2 2 0 0 1 2 2v4M21 15v4a2 2 0 0 1-2 2h-4M9 21H5a2 2 0 0 1-2-2v-4" />}</svg></button>
                {puedeEditar && <button className="btn btn-secundario btn-solo-icono" onClick={() => setEditando(true)} title="Editar el panel" aria-label="Editar el panel"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button>}
              </>
            )}
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {ubicacion.state?.importado > 0 && puedeEditar && (
        <div className="aviso" role="status">
          Tablero importado. {ubicacion.state.importado} {ubicacion.state.importado === 1 ? 'widget quedó' : 'widgets quedaron'} sin origen de datos:
          pulsa «Editar» y elige el origen en cada widget (o en «Filtros…» para las variables).
        </div>
      )}
      {barraFiltros}
      <Pestanas pestanas={panel.pestanas} activa={pestana} onElegir={setPestana} editando={editando}
        onCambiar={cambiarPestanas} onQuitar={quitarPestana} />
      {delPestana.length === 0 && (
        <div className="vacio">Esta pestaña no tiene widgets.{editando ? ' Pulsa «+ Widget» para agregar el primero.' : puedeEditar ? ' Pulsa «Editar» para agregarlos.' : ''}</div>
      )}
      {editando && delPestana.length > 0 && <p className="ayuda">Arrastra un widget por su título para moverlo y tira de la esquina inferior derecha para cambiar su tamaño.</p>}
      <Rejilla widgets={editando ? delPestana : agruparPestanas(delPestana)} editando={editando} onCambio={mover}
        dibujar={(w) => (
          <WidgetCard widget={w} datos={datos[w.id]} datosDe={(id) => datos[id]} minuto={minuto} editando={editando}
            onEditar={() => setFormulario(w)} onEliminar={() => quitar(w)} onDuplicar={() => duplicar(w)} onCopiar={() => copiar(w)} onDescargar={() => descargarWidget(w)} onPestana={() => agregarPestana(w)} onAmpliar={(m) => setAmpliado(m?.tipo ? m : w)} />
        )} />
      {configurando && (
        <ConfiguracionPanel panelId={panel.id} nombre={panel.nombre} onCerrar={() => setConfigurando(false)}
          onCambio={({ nombre, descripcion, actualizar_min, grupo, color, icono, etiquetas, filtros_completo }) => setPanel((p) => ({ ...p, nombre, descripcion, ajustes: { ...p.ajustes, actualizar_min, filtros_completo, grupo, color, icono, etiquetas } }))} />
      )}
      {editorFiltros && (
        <EditorVariables ajustes={panel.ajustes} origenes={origenes} onCancelar={() => setEditorFiltros(false)}
          onAplicar={(ajustes) => { cambiar({ ajustes }); setEditorFiltros(false); }} />
      )}
      {ampliado && <Ampliado widget={ampliado} datos={datos[ampliado.id]} onCerrar={() => setAmpliado(null)} />}
    </div>
  );
}
