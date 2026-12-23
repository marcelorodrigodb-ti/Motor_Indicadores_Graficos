import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { get, post } from '../lib/api.js';
import { useTema, cambiarTema } from '../lib/tema.js';
import { agruparPestanas } from '../lib/grupos.js';
import { cambiarApariencia } from '../lib/apariencia.js';
import WidgetCard from '../components/WidgetCard.jsx';
import Marca from '../components/Marca.jsx';
import Rejilla from '../components/Rejilla.jsx';
import { ContextoImagenes, urlImagenPublica } from '../lib/imagenes.js';

const hora = (t) => new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

// Barra de avance de la rotación. Tiene su propio reloj para que el resto de la pantalla no se redibuje.
function Temporizador({ segundos, pausado, reinicio, onFin }) {
  const barra = useRef(null);
  const alFin = useRef(onFin);
  alFin.current = onFin;
  useEffect(() => {
    let transcurrido = 0;
    let ultimo = performance.now();
    if (barra.current) barra.current.style.width = '0%';
    const id = setInterval(() => {
      const ahora = performance.now();
      if (!pausado && !document.hidden) transcurrido += ahora - ultimo;
      ultimo = ahora;
      if (barra.current) barra.current.style.width = `${Math.min(transcurrido / (segundos * 1000), 1) * 100}%`;
      if (transcurrido >= segundos * 1000) { clearInterval(id); alFin.current(); }
    }, 200);
    return () => clearInterval(id);
  }, [segundos, pausado, reinicio]);
  return <div className="pub-progreso" aria-hidden="true"><div ref={barra} /></div>;
}

export default function Publico() {
  const { token } = useParams();
  const [tema, alternarTema] = useTema();
  // Enlace para pantallas de sala: ...?estilo=corporativo&tema=claro deja ese aspecto guardado en ese navegador.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('estilo') === 'corporativo' || q.get('estilo') === 'moderno') cambiarApariencia({ estilo: q.get('estilo') });
    if (q.get('tema') === 'claro' || q.get('tema') === 'oscuro') cambiarTema(q.get('tema'));
  }, []);
  const urlImagen = useMemo(() => urlImagenPublica(token), [token]); // las imágenes de una presentación se piden por su propio enlace
  const [meta, setMeta] = useState(null); // respuesta de /publico/:token
  const [fallo, setFallo] = useState('');
  const [clave, setClave] = useState('');
  const [errorClave, setErrorClave] = useState('');
  const [indice, setIndice] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [vista, setVista] = useState(null); // { panel, widgets, minuto } del panel en pantalla
  const [errorDatos, setErrorDatos] = useState('');
  const [reinicio, setReinicio] = useState(0); // cambia al avanzar a mano, para reiniciar el reloj
  const [quieto, setQuieto] = useState(false);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  const [pest, setPest] = useState(null); // pestaña a la vista del panel actual (null = la primera)
  const vistaRef = useRef(null);
  const pestRef = useRef(null);
  vistaRef.current = vista;
  pestRef.current = pest;

  const cargarMeta = useCallback(() => get(`/publico/${token}`).then(setMeta).catch((err) => setFallo(err.message)), [token]);
  useEffect(() => { cargarMeta(); }, [cargarMeta]);
  // Avisa al servidor cada 30 s de que esta pantalla sigue abierta (para contar pantallas conectadas).
  useEffect(() => {
    if (!meta?.acceso) return undefined;
    const idPantalla = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    // Cada aviso trae la «revisión» de la presentación: si cambió (paneles nuevos, orden, tiempos…) se vuelve a leer sola;
    // si el administrador pidió recargar o el sistema se actualizó, la página se recarga entera.
    let rev = null; let recarga = null; let version = null;
    const avisar = () => {
      if (document.hidden) return;
      post(`/publico/${token}/latido`, { id: idPantalla }).then((r) => {
        if (version !== null && r.version !== version) { location.reload(); return; }
        if (recarga !== null && r.recarga !== recarga) { location.reload(); return; }
        if (rev !== null && r.rev !== rev) cargarMeta();
        rev = r.rev; recarga = r.recarga; version = r.version;
      }).catch(() => {});
    };
    avisar();
    const t = setInterval(avisar, 20000);
    return () => clearInterval(t);
  }, [meta?.acceso, token, cargarMeta]);
  useEffect(() => { if (meta?.nombre) document.title = meta.nombre; }, [meta?.nombre]);

  const paneles = meta?.acceso ? meta.paneles : [];
  const n = paneles.length;
  const actual = paneles[Math.min(indice, Math.max(n - 1, 0))];

  const ir = useCallback((i) => { setIndice(((i % n) + n) % n); setPest(null); setReinicio((r) => r + 1); }, [n]);
  // Al terminar el tiempo se pasa a la pestaña siguiente del panel y, tras la última, al panel siguiente.
  // Cada diapositiva es un panel con una pestaña elegida: al terminar el tiempo se pasa a la siguiente diapositiva.
  const siguiente = useCallback(() => {
    setIndice((i) => (i + 1) % Math.max(n, 1));
  }, [n]);

  // Datos del panel en pantalla; se renuevan cuando el servidor cierra el minuto.
  const actualId = actual?.id;
  useEffect(() => {
    if (!actualId) return undefined;
    let vivo = true;
    let temporizador;
    setVista(null);
    setPest(null);
    async function ciclo() {
      let proxima = null;
      if (!document.hidden) {
        try {
          const r = await get(`/publico/${token}/paneles/${actualId}`);
          if (!vivo) return;
          setVista(r);
          setErrorDatos('');
          proxima = r.proxima;
        } catch (err) {
          if (!vivo) return;
          if (err.status === 401) { cargarMeta(); return; } // venció el permiso de la contraseña
          if (err.status === 404) { cargarMeta().then(() => {}); setErrorDatos(err.message); }
          else setErrorDatos(err.message);
        }
      }
      if (vivo) temporizador = setTimeout(ciclo, proxima ? Math.max(proxima + 1500 - Date.now(), 5000) : 15000);
    }
    ciclo();
    return () => { vivo = false; clearTimeout(temporizador); };
  }, [token, actualId, cargarMeta]);

  // Teclado: ← → cambian de panel, espacio pausa, F pantalla completa.
  const alternarPantalla = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  useEffect(() => {
    const tecla = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      if (e.key === 'ArrowRight') ir(indice + 1);
      else if (e.key === 'ArrowLeft') ir(indice - 1);
      else if (e.key === ' ') { e.preventDefault(); setPausado((p) => !p); }
      else if (e.key.toLowerCase() === 'f') alternarPantalla();
    };
    const cambio = () => setPantallaCompleta(!!document.fullscreenElement);
    document.addEventListener('keydown', tecla);
    document.addEventListener('fullscreenchange', cambio);
    return () => { document.removeEventListener('keydown', tecla); document.removeEventListener('fullscreenchange', cambio); };
  }, [indice, ir, alternarPantalla]);

  // Los controles se esconden si el ratón queda quieto (útil en pantallas de sala).
  useEffect(() => {
    let id;
    const mover = () => { setQuieto(false); clearTimeout(id); id = setTimeout(() => setQuieto(true), 3500); };
    mover();
    window.addEventListener('mousemove', mover);
    window.addEventListener('touchstart', mover);
    return () => { clearTimeout(id); window.removeEventListener('mousemove', mover); window.removeEventListener('touchstart', mover); };
  }, []);

  async function entrar(e) {
    e.preventDefault();
    setErrorClave('');
    try { setMeta(await post(`/publico/${token}/entrar`, { clave })); setClave(''); } catch (err) { setErrorClave(err.message); }
  }

  if (fallo) {
    return <div className="pub-centro"><div className="pub-tarjeta"><h1>Presentación no disponible</h1><p className="ayuda">{fallo}</p></div></div>;
  }
  if (!meta) return <div className="pub-centro"><div className="widget-estado">Cargando…</div></div>;

  if (!meta.acceso) {
    return (
      <div className="pub-centro">
        <form className="pub-tarjeta" onSubmit={entrar}>
          <h1>{meta.nombre}</h1>
          <p className="ayuda">Esta presentación está protegida con contraseña.</p>
          {errorClave && <div className="error" role="alert">{errorClave}</div>}
          <label>Contraseña<input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="off" autoFocus required /></label>
          <button className="btn btn-primario" disabled={!clave}>Entrar</button>
        </form>
      </div>
    );
  }

  const pestanas = vista?.panel.pestanas || [];
  const pestActiva = pestanas.find((p) => p.id === actual?.pestana) || pestanas[0];
  const rota = n > 1;
  const widgetsVisibles = vista ? vista.panel.widgets.filter((w) => !pestActiva || w.pestana === pestActiva.id) : [];

  if (!n) return <div className="pub-centro"><div className="pub-tarjeta"><h1>{meta.nombre}</h1><p className="ayuda">Esta presentación ya no tiene paneles.</p></div></div>;

  return (
    <ContextoImagenes.Provider value={urlImagen}>
    <div className={`pub${quieto ? ' pub-quieto' : ''}`}>
      <header className="pub-barra">
        <Link className="pub-volver" to="/p" title="Volver a las presentaciones" aria-label="Volver a las presentaciones">
          <Marca tam={20} />
          <span className="pub-volver-texto">Presentaciones</span>
        </Link>
        <div className="pub-titulos">
          <span className="pub-presentacion">{meta.nombre}</span>
          <h1>{vista?.panel.nombre || actual.nombre}</h1>
        </div>
        <div className="pub-estado">
          {vista?.minuto && <span>Datos de las {hora(vista.minuto)}{vista.proxima ? ` · próxima ${hora(vista.proxima)}` : ''}{vista.rango && vista.rango !== 'Todo el historial' ? ` · ${vista.rango}` : ''}</span>}
          {n > 1 && <span>{indice + 1} / {n}</span>}
        </div>
        <div className="pub-controles">
          {n > 1 && <button className="icono" title="Anterior (←)" onClick={() => ir(indice - 1)}>‹</button>}
          {n > 1 && <button className="icono" title={pausado ? 'Reanudar (espacio)' : 'Pausar (espacio)'} onClick={() => setPausado(!pausado)}>{pausado ? '▶' : '❚❚'}</button>}
          {n > 1 && <button className="icono" title="Siguiente (→)" onClick={() => ir(indice + 1)}>›</button>}
          <button className="icono" title={tema === 'claro' ? 'Tema oscuro' : 'Tema claro'} onClick={alternarTema}>{tema === 'claro' ? '☾' : '☀'}</button>
          <button className="icono" title={pantallaCompleta ? 'Salir de pantalla completa (F)' : 'Pantalla completa (F)'} onClick={alternarPantalla}>{pantallaCompleta ? '⤡' : '⤢'}</button>
        </div>
      </header>
      {rota && <Temporizador segundos={actual?.segundos ?? meta.segundos} pausado={pausado} reinicio={`${indice}-${reinicio}-${pestActiva?.id}`} onFin={siguiente} />}
      <main className="pub-cuerpo">
        {errorDatos && !vista && <div className="error">{errorDatos}</div>}
        {!vista && !errorDatos && <div className="widget-estado">Cargando…</div>}
        {vista && (
          <div key={vista.panel.id} className="pub-panel">
            {false && pestanas.length > 1 && (
              <div className="pestanas" role="tablist" aria-label="Pestañas del panel">
                {pestanas.map((p) => (
                  <button key={p.id} type="button" role="tab" aria-selected={p.id === pestActiva.id}
                    className={`pestana${p.id === pestActiva.id ? ' activa' : ''}`}
                    onClick={() => { setPest(p.id); setReinicio((r) => r + 1); }}>{p.nombre}</button>
                ))}
              </div>
            )}
            {widgetsVisibles.length === 0 && <div className="vacio">Esta pestaña no tiene widgets.</div>}
            <Rejilla key={pestActiva?.id} widgets={agruparPestanas(widgetsVisibles)} editando={false}
              dibujar={(w) => <WidgetCard widget={w} datos={vista.widgets[w.id]} datosDe={(id) => vista.widgets[id]} editando={false} />} />
          </div>
        )}
      </main>
      {n > 1 && (
        <nav className="pub-puntos" aria-label="Paneles">
          {paneles.map((p, i) => (
            <button key={`${p.id}-${i}`} className={i === indice ? 'activo' : ''} title={p.pestana_nombre ? `${p.nombre} · ${p.pestana_nombre}` : p.nombre} aria-label={p.pestana_nombre ? `${p.nombre} · ${p.pestana_nombre}` : p.nombre} aria-current={i === indice} onClick={() => ir(i)} />
          ))}
        </nav>
      )}
    </div>
    </ContextoImagenes.Provider>
  );
}
