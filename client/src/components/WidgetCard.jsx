import { useEffect, useMemo, useState } from 'react';
import Grafico from './Grafico.jsx';
import TablaWidget from './TablaWidget.jsx';
import Texto from './Texto.jsx';
import ImagenWidget from './ImagenWidget.jsx';
import { opcionGrafico, opcionTendencia, dibujaConECharts, datosKpi, datosIndicador, datosKpis, datosEstado, datosPodio, escalaLetra, fuenteDe, formatear } from '../lib/graficos.js';
import { useTema } from '../lib/tema.js';
import { useApariencia } from '../lib/apariencia.js';

const hora = (ms) => new Date(ms).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

function Variacion({ pct, color }) {
  if (pct === null || pct === undefined) return null;
  return <span className="delta" style={color ? { color } : undefined}>{pct > 0 ? '▲' : pct < 0 ? '▼' : '■'} {Math.abs(pct).toLocaleString('es-CL', { maximumFractionDigits: 1 })}%</span>;
}

function Kpi({ widget, datos, tendencia }) {
  const k = datosKpi(widget, datos);
  const modo = widget.config?.color_modo || 'valor';
  const estilo = { '--k': escalaLetra(widget.config), ...(k.color && modo === 'fondo' ? { background: `${k.color}26`, '--kc': k.color } : k.color && modo === 'valor' ? { '--kc': k.color } : {}) };
  return (
    <div className={`kpi${tendencia ? ' kpi-tendencia' : ''}`} style={estilo}>
      {tendencia && <div className="kpi-fondo"><Grafico opcion={tendencia} /></div>}
      <div className="kpi-texto">
        <div className="kpi-valor" style={modo !== 'ninguno' && k.color ? { color: k.color } : undefined}>{k.texto}</div>
        <div className="kpi-columna">{k.columna} <Variacion pct={k.delta} color={k.colorDelta} /></div>
      </div>
    </div>
  );
}

function Indicador({ widget, datos }) {
  const k = datosIndicador(widget, datos);
  const ancho = k.pct === null ? 0 : Math.min(100, Math.max(0, k.pct));
  return (
    <div className="indicador" style={{ '--k': escalaLetra(widget.config), '--kc': k.color || 'var(--primario)' }}>
      <div className="kpi-columna">{k.columna}</div>
      <div className="kpi-valor" style={{ color: k.color || undefined }}>{k.texto}</div>
      <div className="indicador-barra" role="progressbar" aria-valuenow={Math.round(ancho)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${ancho}%` }} /></div>
      <div className="indicador-pie">
        {k.meta !== null ? <span>Meta <strong>{k.metaTexto}</strong> · <strong>{k.pct?.toLocaleString('es-CL', { maximumFractionDigits: 1 })}%</strong> logrado</span> : <span className="ayuda">Define la meta en el editor</span>}
        <Variacion pct={k.delta} color={k.colorDelta} />
      </div>
    </div>
  );
}

function PanelKpis({ widget, datos }) {
  const lista = datosKpis(widget, datos);
  return (
    <div className="kpis" style={{ '--k': escalaLetra(widget.config) }}>
      {lista.map((k) => (
        <div key={k.nombre} className="kpis-celda" style={k.color ? { '--kc': k.color } : undefined}>
          <div className="kpi-columna">{k.nombre}</div>
          <div className="kpi-valor" style={k.color ? { color: k.color } : undefined}>{k.texto}</div>
          <Variacion pct={k.delta} color={k.colorDelta} />
        </div>
      ))}
    </div>
  );
}

function Estados({ widget, datos }) {
  const lista = datosEstado(widget, datos);
  return (
    <div className="estados" style={{ '--k': escalaLetra(widget.config) }}>
      {lista.map((e, i) => (
        <div key={i} className="estado-celda" style={e.color ? { background: `${e.color}2e`, borderColor: `${e.color}99`, '--kc': e.color } : undefined} title={`${e.nombre}: ${e.texto}`}>
          <span className="estado-punto" style={e.color ? { background: e.color } : undefined} />
          <span className="estado-nombre">{e.nombre}</span>
          <strong style={e.color ? { color: e.color } : undefined}>{e.texto}</strong>
        </div>
      ))}
    </div>
  );
}

// El contenido de un widget según su tipo. Lo usan la tarjeta del panel, la vista previa del editor y la vista ampliada.
// Ranking / Podio: los tres primeros lugares sobre un podio (2.º, 1.º, 3.º) y el resto como lista.
function Podio({ widget, datos }) {
  const p = datosPodio(widget, datos);
  if (!p) return <div className="widget-estado">Elige la columna de nombres y la de valores en el editor.</div>;
  const orden = [p.podio[1], p.podio[0], p.podio[2]].filter(Boolean);
  const alto = { 1: 100, 2: 76, 3: 58 };
  return (
    <div className="podio" style={{ '--k': escalaLetra(widget.config) }}>
      <div className="podio-escalones">
        {orden.map((d) => (
          <div key={d.lugar} className={`podio-lugar lugar-${d.lugar}`} style={{ '--pc': d.color }}>
            <span className="podio-nombre" title={d.nombre}>{d.nombre}</span>
            <strong className="podio-valor">{d.texto}</strong>
            <div className="podio-bloque" style={{ height: `${alto[d.lugar]}%` }}><span>{d.lugar}</span></div>
          </div>
        ))}
      </div>
      {p.resto.length > 0 && (
        <ol className="podio-resto" start={4}>
          {p.resto.map((d) => (
            <li key={d.lugar}>
              <span className="podio-n">{d.lugar}</span>
              <span className="podio-r-nombre" title={d.nombre}>{d.nombre}</span>
              <span className="podio-barra"><i style={{ width: `${d.pct}%` }} /></span>
              <strong>{d.texto}</strong>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function CuerpoWidget({ widget: original, datos }) {
  // «Tarjeta con tendencia» es un KPI con su mini gráfico de fondo siempre encendido.
  const widget = useMemo(() => (original.tipo === 'sparkline' ? { ...original, tipo: 'kpi', config: { ...original.config, tendencia: true } } : original), [original]);
  const [tema] = useTema();
  const apariencia = useApariencia(); // al cambiar paleta o fuente se vuelve a dibujar
  const tipo = widget.tipo;
  const dibuja = datos?.ok !== false && datos && datos.filas?.length;
  const opcion = useMemo(
    () => (dibuja && dibujaConECharts(tipo) ? opcionGrafico(widget, datos, tema) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dibuja, tipo, widget, datos, tema, apariencia],
  );
  const tendencia = useMemo(
    () => (dibuja && tipo === 'kpi' && widget.config?.tendencia ? opcionTendencia(widget, datos, tema) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dibuja, tipo, widget, datos, tema, apariencia],
  );

  if (tipo === 'texto') return <Texto contenido={widget.config?.contenido} tam={widget.config?.tam_letra || 'auto'} />;
  if (tipo === 'imagen') return <ImagenWidget config={widget.config} />;
  if (tipo === 'reloj') return <RelojWidget config={widget.config} tam={escalaLetra(widget.config)} />;
  if (!datos) return <div className="widget-estado">Cargando…</div>;
  if (datos.ok === false) return <div className="widget-estado error">{datos.error}</div>;
  if (!datos.filas.length) return <div className="widget-estado">La consulta no devolvió filas.</div>;

  if (tipo === 'tabla') return <TablaWidget widget={widget} datos={datos} />;
  if (tipo === 'podio') return <Podio widget={widget} datos={datos} />;
  if (tipo === 'kpi') return <Kpi widget={widget} datos={datos} tendencia={tendencia} />;
  if (tipo === 'indicador') return <Indicador widget={widget} datos={datos} />;
  if (tipo === 'kpis') return <PanelKpis widget={widget} datos={datos} />;
  if (tipo === 'estado') return <Estados widget={widget} datos={datos} />;

  if (!opcion) return <div className="widget-estado">Elige las columnas en el editor.</div>;
  return (
    <>
      <Grafico opcion={opcion} />
      {datos.truncado && <div className="aviso-truncado" title="La consulta devolvió más filas que el máximo">Datos recortados</div>}
    </>
  );
}

// Varios gráficos en una tarjeta, uno por pestaña (ver lib/grupos.js). `datosDe(id)` entrega los datos de cada miembro.
function TarjetaPestanas({ widget, datosDe, minuto, onAmpliar }) {
  const [activa, setActiva] = useState(widget.miembros[0].id);
  const m = widget.miembros.find((x) => x.id === activa) || widget.miembros[0];
  return (
    <section className="tarjeta tarjeta-grupo">
      <header className="tarjeta-cabecera">
        <div className="grupo-pestanas" role="tablist" aria-label={widget.titulo}>
          {widget.miembros.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={x.id === m.id} className={`grupo-pestana${x.id === m.id ? ' activa' : ''}`} onClick={() => setActiva(x.id)} title={x.titulo}>{x.config?.tarjeta_pestana || x.titulo}</button>
          ))}
        </div>
        <div className="tarjeta-acciones">
          {minuto && <time className="tarjeta-hora" title={`Datos actualizados a las ${hora(minuto)}`}>{hora(minuto).slice(0, 5)}</time>}
          {onAmpliar && <button className="icono icono-ampliar" title="Ampliar" aria-label={`Ampliar ${m.titulo}`} onClick={() => onAmpliar(m)}>⤢</button>}
        </div>
      </header>
      <div className="tarjeta-cuerpo"><CuerpoWidget key={m.id} widget={m} datos={datosDe(m.id)} /></div>
    </section>
  );
}

// Hora y fecha en la zona elegida (o la del equipo). Se actualiza sola cada segundo, o cada medio minuto sin segundos.
// Número de semana ISO (lunes a domingo; la semana 1 contiene el primer jueves del año), según la zona horaria elegida.
function semanaIso(fecha, zona) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(fecha).map((q) => [q.type, q.value]));
  const d = new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
  const dia = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dia);
  return Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

// Fecha del reloj en el formato elegido (siempre en la zona horaria del reloj).
function formatoFecha(ahora, zona, formato = 'larga') {
  const f = (o) => new Intl.DateTimeFormat('es-CL', { timeZone: zona, ...o });
  if (formato === 'larga_sin_dia') return f({ day: 'numeric', month: 'long', year: 'numeric' }).format(ahora);
  if (formato === 'abreviada') return f({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(ahora).replace(/\./g, '');
  if (['dmy_barra', 'dmy_guion', 'iso', 'mdy_barra'].includes(formato)) {
    const p = Object.fromEntries(f({ day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(ahora).map((x) => [x.type, x.value]));
    if (formato === 'dmy_barra') return `${p.day}/${p.month}/${p.year}`;
    if (formato === 'dmy_guion') return `${p.day}-${p.month}-${p.year}`;
    if (formato === 'iso') return `${p.year}-${p.month}-${p.day}`;
    return `${p.month}/${p.day}/${p.year}`;
  }
  return f({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ahora);
}

// Tamaño de letra como fracción del espacio disponible (1 = lo llena): Gigante 1, Muy grande 0,76 … Mínima 0,32; sin elegir, 0,75.
const FRACCION_LETRA = { minima: 0.32, chica: 0.4, normal: 0.52, grande: 0.6, enorme: 0.76, gigante: 1 };
const fraccion = (t) => FRACCION_LETRA[t] ?? 0.75;

function RelojWidget({ config = {}, tam }) {
  const [ahora, setAhora] = useState(() => new Date());
  const seg = config.reloj_segundos !== false;
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), seg ? 1000 : 15000);
    return () => clearInterval(t);
  }, [seg]);
  const zona = config.reloj_zona || undefined;
  const doce = config.reloj_formato === '12';
  const opcionesHora = { timeZone: zona, hour: '2-digit', minute: '2-digit', ...(seg ? { second: '2-digit' } : {}), hour12: doce };
  let hora, fecha;
  try {
    hora = new Intl.DateTimeFormat('es-CL', opcionesHora).format(ahora);
    fecha = formatoFecha(ahora, zona, config.reloj_fecha_formato);
  } catch {
    hora = ahora.toLocaleTimeString('es-CL'); fecha = ahora.toLocaleDateString('es-CL');
  }
  return (
    <div className="wg-reloj" style={{
      // El texto se adapta al ancho y alto del widget: «Gigante» lo llena; «Automático» ocupa cerca de las tres cuartas partes.
      '--k': fraccion(config.reloj_tam_hora || config.tam_letra),
      '--kf': fraccion(config.reloj_tam_fecha || config.tam_letra),
      '--ks': fraccion(config.reloj_tam_semana || config.tam_letra),
      '--ajuste-hora': `${(94 / (Math.max(hora.length, 4) * 0.6)).toFixed(2)}cqw`,
      '--ajuste-fecha': `${(94 / (Math.max(fecha.length, 4) * 0.5)).toFixed(2)}cqw`,
      '--ajuste-semana': `${(94 / (Math.max(String(`Semana ${semanaIso(ahora, zona)}`).length, 4) * 0.5)).toFixed(2)}cqw`,
      ...((config.reloj_color || config.color_texto) ? { '--reloj-color': config.reloj_color || config.color_texto } : {}),
      ...((config.reloj_color_fecha || config.color_texto) ? { '--reloj-color-fecha': config.reloj_color_fecha || config.color_texto } : {}),
    }}>
      <div className="wg-reloj-hora">{hora}</div>
      {config.reloj_fecha !== false && <div className="wg-reloj-fecha">{fecha}</div>}
      {config.reloj_semana && <div className="wg-reloj-fecha wg-reloj-semana">Semana {semanaIso(ahora, zona)}</div>}
      {config.reloj_etiqueta && <div className="wg-reloj-etiqueta">{config.reloj_etiqueta}</div>}
    </div>
  );
}

export default function WidgetCard({ widget, datos, datosDe, minuto, editando, onEditar, onEliminar, onDuplicar, onCopiar, onDescargar, onPestana, onAmpliar }) {
  if (widget.tipo === 'grupo') return <TarjetaPestanas widget={widget} datosDe={datosDe} minuto={minuto} onAmpliar={onAmpliar} />;
  const cfg = widget.config || {};
  return (
    <section style={{ ...(fuenteDe(cfg) ? { fontFamily: fuenteDe(cfg) } : {}), '--kt': escalaLetra(cfg), ...(cfg.color_texto ? { color: cfg.color_texto, '--texto': cfg.color_texto } : {}), ...(cfg.color_titulo ? { '--color-titulo': cfg.color_titulo } : {}), ...(cfg.color_fondo && !cfg.transparente ? { background: cfg.color_fondo } : {}) }} className={`tarjeta${cfg.ocultar_titulo && !editando ? ' tarjeta-sin-titulo' : ''}${cfg.transparente ? ' tarjeta-transparente' : ''}${widget.tipo === 'texto' ? ' tarjeta-texto' : ''}${widget.tipo === 'imagen' ? ' tarjeta-imagen' : ''}`}>
      <header className="tarjeta-cabecera">
        <h3 title={widget.titulo}>{widget.titulo}</h3>
        {editando && cfg.tarjeta_grupo && <span className="chip-grupo" title="Esta tarjeta se verá con pestañas">▤ {cfg.tarjeta_grupo}</span>}
        {cfg.descripcion && <span className="info" title={cfg.descripcion} aria-label={cfg.descripcion} tabIndex={0}>ⓘ</span>}
        <div className="tarjeta-acciones">
          {minuto && widget.tipo !== 'texto' && widget.tipo !== 'imagen' && <time className="tarjeta-hora" title={`Datos actualizados a las ${hora(minuto)}`}>{hora(minuto).slice(0, 5)}</time>}
          {editando ? (
            <>
              {onPestana && widget.tipo !== 'texto' && widget.tipo !== 'imagen' && <button className="icono icono-pestana" title="Agregar una pestaña con otro gráfico a esta tarjeta" onClick={onPestana}>＋ Pestaña</button>}
              <button className="icono" title="Editar" onClick={onEditar}>✎</button>
              <button className="icono" title="Duplicar en este panel" onClick={onDuplicar}>⧉</button>
              {onCopiar && <button className="icono" title="Copiar (para pegarlo en otro panel)" onClick={onCopiar}>⎘</button>}
              {onDescargar && <button className="icono" title="Descargar este widget como archivo JSON" onClick={onDescargar}>⭳</button>}
              <button className="icono peligro" title="Quitar" onClick={onEliminar}>✕</button>
            </>
          ) : onAmpliar && <button className="icono icono-ampliar" title="Ampliar" aria-label={`Ampliar ${widget.titulo}`} onClick={onAmpliar}>⤢</button>}
        </div>
      </header>
      <div className="tarjeta-cuerpo"><CuerpoWidget widget={widget} datos={datos} /></div>
    </section>
  );
}

export { formatear };
