import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { get, post } from '../lib/api.js';
import {
  TIPOS, GRUPOS_TIPO, TAMANO_INICIAL, UNIDADES, AGREGACIONES, OPCIONES_LEYENDA, UMBRALES_INICIALES, UMBRALES_SEMAFORO,
  etiquetaTipo, columnasDe, SIN_CONSULTA, ZONAS_RELOJ,
} from '../lib/graficos.js';
import { PALETAS_GRAFICO, FUENTES } from '../lib/apariencia.js';
import { CuerpoWidget } from './WidgetCard.jsx';
import IconoTipo from './IconoTipo.jsx';
import ConstructorConsultas from './ConstructorConsultas.jsx';
import { admiteConstructor, generarSql, modeloNuevo, citar } from '../lib/constructor.js';
import Selector from './Selector.jsx';
import SelectorColor from './SelectorColor.jsx';
import { confirmar, pedirTexto } from './Dialogos.jsx';
import SelectorImagen from './SelectorImagen.jsx';
import { urlImagen } from '../lib/imagenes.js';

const ANCHOS = [[8, 'Muy angosto'], [12, 'Un cuarto'], [16, 'Un tercio'], [24, 'Mitad'], [32, 'Dos tercios'], [36, 'Tres cuartos'], [48, 'Todo el ancho']];
const nuevoId = () => `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const hora = (ms) => new Date(ms).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const CART = ['barras', 'barras_h', 'lineas', 'area', 'tiempo', 'apilado', 'combinado'];
const DISP = ['dispersion', 'burbujas'];
const CON_CATEGORIA = [...CART, 'cascada', 'velas', 'podio', 'torta', 'anillo', 'embudo', 'arbol', 'barra_medidor', 'estado', 'mapa_calor', 'radar'];
const CON_VALOR = ['cascada', 'velocimetro', 'podio', 'sparkline', 'sankey', 'torta', 'anillo', 'embudo', 'arbol', 'barra_medidor', 'estado', 'mapa_calor', 'kpi', 'indicador', 'medidor', 'histograma'];
const CON_LEYENDA = [...CART, 'dispersion', 'burbujas', 'torta', 'anillo', 'radar', 'mapa_calor'];
const CON_TOOLTIP = [...CART, 'dispersion', 'burbujas', 'cascada', 'velas', 'sankey', 'torta', 'anillo', 'embudo', 'arbol', 'radar', 'mapa_calor'];
const CON_UMBRALES = [...CART, 'velocimetro', 'sparkline', 'kpi', 'indicador', 'kpis', 'medidor', 'barra_medidor', 'estado', 'tabla', 'mapa_calor'];
const CON_COLORES = [...CART, 'dispersion', 'burbujas', 'cascada', 'sankey', 'velocimetro', 'sparkline', 'histograma', 'torta', 'anillo', 'embudo', 'arbol', 'radar', 'mapa_calor', 'kpi', 'indicador', 'kpis', 'medidor', 'barra_medidor', 'estado'];
const CON_ETIQUETAS = [...CART, 'cascada', 'torta', 'anillo', 'histograma', 'mapa_calor'];
const ETIQUETA_CATEGORIA = {
  tiempo: 'Columna de fecha', torta: 'Categoría (cada parte)', anillo: 'Categoría (cada parte)', embudo: 'Etapa', arbol: 'Categoría', barra_medidor: 'Nombre de cada barra',
  estado: 'Nombre de cada celda', mapa_calor: 'Eje X (columnas)', radar: 'Nombre de cada serie',
};
const FORMATOS_FECHA = [['larga', 'Miércoles, 23 de diciembre de 2026'], ['larga_sin_dia', '23 de diciembre de 2026'], ['abreviada', 'mié, 23 dic 2026'], ['dmy_barra', '23/12/2026'], ['dmy_guion', '23-12-2026'], ['iso', '2026-12-23'], ['mdy_barra', '12/23/2026']];
const TAMANOS_LETRA = [['', 'Automático'], ['minima', 'Mínima'], ['chica', 'Chica'], ['normal', 'Normal'], ['grande', 'Grande'], ['enorme', 'Muy grande'], ['gigante', 'Gigante']];

const configInicial = () => ({
  categoria: '', valores: [], valor: '', formato: 'numero', agregacion: 'primera', umbrales: [], modo_color: 'paleta', leyenda: { mostrar: true, posicion: 'abajo', valores: [] }, tooltip: 'todas',
});

// Editor de un widget como el de Grafana: vista previa arriba, consulta y datos debajo y opciones a la derecha.
export default function EditorPanel({ origenes, inicial, nombreTablero, gruposExistentes, ajustes, contexto, barraFiltros, onAplicar, onDescartar }) {
  const esNuevo = !inicial?.id;
  const [titulo, setTitulo] = useState(inicial?.titulo || '');
  const [tipo, setTipo] = useState(inicial?.tipo || 'barras');
  const [origenId, setOrigenId] = useState(inicial?.origen_id ?? origenes[0]?.id ?? null);
  const [consulta, setConsulta] = useState(inicial?.consulta || '');
  const [config, setConfig] = useState({ ...configInicial(), ...(inicial?.config || {}), leyenda: { ...configInicial().leyenda, ...(inicial?.config?.leyenda || {}) } });
  const [ancho, setAncho] = useState(inicial?.pos?.w ?? TAMANO_INICIAL[inicial?.tipo || 'barras'].w);
  const [alto, setAlto] = useState(inicial?.pos?.h ?? TAMANO_INICIAL[inicial?.tipo || 'barras'].h);
  const [prueba, setPrueba] = useState(null);
  const [actualizado, setActualizado] = useState(null);
  const [probando, setProbando] = useState(false);
  const [tablas, setTablas] = useState([]);
  const [tiposOrigen, setTiposOrigen] = useState([]);
  const [guardadas, setGuardadas] = useState([]);
  const [aviso, setAviso] = useState('');
  const [pestana, setPestana] = useState('consulta');
  useEffect(() => { if (inicial?.tipo === 'texto' && !inicial?.id) setConfig((c) => ({ ...c, contenido: c.contenido || '## Título\n\nEscribe aquí **texto**, listas y [enlaces](https://ejemplo.cl).' })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [vista, setVista] = useState('grafico');
  const [selector, setSelector] = useState(esNuevo && !inicial?.tipo);
  const [eligiendoImagen, setEligiendoImagen] = useState(esNuevo && inicial?.tipo === 'imagen'); // un widget de imagen nuevo empieza por elegir la imagen
  const [buscarTipo, setBuscarTipo] = useState('');
  const [buscar, setBuscar] = useState('');
  const [altoVista, setAltoVista] = useState(340);
  const [cerradas, setCerradas] = useState({});
  const areaConsulta = useRef(null);
  const ultimaEjecutada = useRef(null);
  const foto = useRef(null);

  const origen = origenes.find((o) => o.id === origenId);
  const tipoOrigen = tiposOrigen.find((t) => t.tipo === origen?.tipo);
  const sinConsulta = SIN_CONSULTA.includes(tipo);
  const puedeConstruir = admiteConstructor(origen?.tipo);
  const modelo = config.editor || null;
  // Un widget nuevo empieza en el constructor; uno que ya tenía código se abre en código.
  const modoVisual = puedeConstruir && (modelo ? modelo.modo === 'visual' : esNuevo && !consulta.trim());
  const modeloActual = modelo || modeloNuevo();
  const [explorar, setExplorar] = useState('');
  const cfg = (parte) => setConfig((c) => ({ ...c, ...parte }));
  const ley = (parte) => setConfig((c) => ({ ...c, leyenda: { ...c.leyenda, ...parte } }));

  useEffect(() => { get('/catalogo/consultas').then((r) => setGuardadas(r.consultas)).catch(() => {}); get('/tipos-origen').then((r) => setTiposOrigen(r.tipos)).catch(() => {}); }, []);
  useEffect(() => {
    setTablas([]);
    if (origenId) get(`/origenes/${origenId}/tablas`).then((r) => setTablas(r.tablas || [])).catch(() => {});
  }, [origenId]);

  const ejecutar = useCallback(async (texto = consulta, origen = origenId) => {
    if (!origen || !texto.trim()) return;
    ultimaEjecutada.current = `${origen}|${texto}`;
    setProbando(true);
    try {
      const r = await post('/consultas/ejecutar', { origen_id: origen, consulta: texto, ajustes, contexto });
      setPrueba(r);
      setActualizado(Date.now());
      // Se proponen las columnas según sus tipos si las elegidas ya no existen.
      const sugerido = columnasDe({ config: {} }, r.columnas);
      const existe = (n) => r.columnas.some((x) => x.nombre === n);
      setConfig((c) => ({
        ...c,
        categoria: existe(c.categoria) ? c.categoria : sugerido.categoria,
        valores: c.valores.some(existe) ? c.valores.filter(existe) : sugerido.valores,
        valor: existe(c.valor) ? c.valor : sugerido.valor,
      }));
    } catch (err) {
      setPrueba({ ok: false, error: err.message });
    } finally {
      setProbando(false);
    }
  }, [consulta, origenId, ajustes, contexto]);

  // En modo constructor la consulta se arma sola con lo elegido y se ejecuta tras una pausa corta.
  const sqlGenerado = useMemo(() => {
    if (!modoVisual) return null;
    const t = tablas.find((x) => x.nombre === modeloActual.tabla);
    if (!modeloActual.tabla) return '';
    return t ? generarSql(modeloActual, origen?.tipo, t) : null; // null: las tablas aún no llegaron
  }, [modoVisual, modeloActual, tablas, origen?.tipo]);
  useEffect(() => {
    if (sqlGenerado === null || (!sqlGenerado && !consulta)) return undefined;
    if (sqlGenerado === consulta) return undefined;
    setConsulta(sqlGenerado);
    if (!sqlGenerado) return undefined;
    const espera = setTimeout(() => ejecutar(sqlGenerado), 500);
    return () => clearTimeout(espera);
  }, [sqlGenerado]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al editar un widget con consulta, se ejecuta sola para ver la vista previa.
  useEffect(() => { if (inicial?.consulta && inicial?.origen_id) ejecutar(inicial.consulta, inicial.origen_id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  // Como en Grafana: al salir del cuadro de consulta se ejecuta si cambió.
  const alSalirDeConsulta = () => { if (`${origenId}|${consulta}` !== ultimaEjecutada.current) ejecutar(); };

  const columnas = prueba?.ok ? prueba.columnas : null;
  const numericas = columnas?.filter((c) => c.tipo === 'numero') || [];
  const widget = useMemo(() => ({ tipo, config, titulo }), [tipo, config, titulo]);

  const estadoActual = JSON.stringify({ titulo, tipo, origenId, consulta, config, ancho, alto });
  if (foto.current === null) foto.current = estadoActual;
  const sucio = esNuevo ? true : foto.current !== estadoActual;

  function elegirTipo(t) {
    setTipo(t);
    if (esNuevo) { setAncho(TAMANO_INICIAL[t].w); setAlto(TAMANO_INICIAL[t].h); }
    if (t === 'texto' && !config.contenido) cfg({ contenido: '## Título\n\nEscribe aquí **texto**, listas y [enlaces](https://ejemplo.cl).' });
    setSelector(false);
    setBuscarTipo('');
    setPestana(t === 'texto' || t === 'imagen' ? 'contenido' : 'consulta');
    if (t === 'imagen' && !config.imagen) setEligiendoImagen(true);
  }

  const cambiarModelo = (m) => cfg({ editor: { ...m, modo: 'visual' } });
  async function pasarAConstructor() {
    if (consulta.trim() && modelo?.modo !== 'visual' && !(await confirmar({ titulo: 'Pasar al constructor', mensaje: 'El constructor armará la consulta de nuevo y reemplazará el código escrito a mano.', textoOk: 'Reemplazar' }))) return;
    cfg({ editor: { ...(modelo || modeloNuevo()), modo: 'visual' } });
  }
  function pasarACodigo() { cfg({ editor: { ...(modelo || modeloNuevo()), modo: 'codigo' } }); }
  function usarGuardada(id) {
    const c = guardadas.find((x) => x.id === Number(id));
    if (!c) return;
    setOrigenId(c.origen_id); setConsulta(c.consulta); setPrueba(null); if (config.editor) cfg({ editor: { ...config.editor, modo: 'codigo' } });
    if (!titulo.trim()) setTitulo(c.nombre);
    setAviso('');
    ejecutar(c.consulta, c.origen_id);
  }
  async function guardarEnCatalogo() {
    const nombre = await pedirTexto({ titulo: 'Guardar en el catálogo', mensaje: 'La consulta quedará disponible para otros widgets y tableros.', etiqueta: 'Nombre de la consulta', valor: titulo.trim() || 'Consulta nueva', textoOk: 'Guardar' });
    if (!nombre?.trim()) return;
    try {
      await post('/catalogo/consultas', { nombre: nombre.trim(), origen_id: origenId, consulta });
      setAviso(`Guardada en el catálogo como «${nombre.trim()}».`);
      get('/catalogo/consultas').then((r) => setGuardadas(r.consultas)).catch(() => {});
    } catch (err) { setAviso(err.message); }
  }
  function insertar(macro) {
    const el = areaConsulta.current;
    const ini = el?.selectionStart ?? consulta.length;
    const fin = el?.selectionEnd ?? consulta.length;
    setConsulta(consulta.slice(0, ini) + macro + consulta.slice(fin));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(ini + macro.length, ini + macro.length); });
  }

  function aplicar() {
    onAplicar({
      id: inicial?.id || nuevoId(), titulo: titulo.trim() || 'Sin título', tipo, origen_id: sinConsulta ? null : origenId, consulta: sinConsulta ? '' : consulta.trim(),
      config, pestana: inicial?.pestana, pos: { ...inicial?.pos, w: Number(ancho), h: Number(alto) },
    });
  }
  async function descartar() {
    if (!esNuevo && sucio && !(await confirmar({ titulo: 'Descartar cambios', mensaje: 'Se perderán los cambios de este widget.', textoOk: 'Descartar', peligro: true }))) return;
    onDescartar();
  }

  // Divisor entre la vista previa y las pestañas (se arrastra con el mouse o el dedo).
  function arrastrarDivisor(e) {
    e.preventDefault();
    const y0 = e.clientY; const h0 = altoVista;
    const mover = (m) => setAltoVista(Math.min(720, Math.max(160, h0 + m.clientY - y0)));
    const soltar = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  }

  // Nombres sobre los que se pueden elegir colores propios (series o categorías).
  const nombresSerie = useMemo(() => {
    if (!columnas) return [];
    const { categoria, valores, valor } = columnasDe({ config }, columnas);
    if (CART.includes(tipo)) return valores;
    if (['torta', 'anillo', 'embudo', 'arbol'].includes(tipo)) return [...new Set(prueba.filas.map((f) => String(f[categoria] ?? '')))].slice(0, 12);
    if (tipo === 'radar') return [...new Set(prueba.filas.slice(0, 8).map((f) => String(f[categoria] ?? '')))];
    if (DISP.includes(tipo) && config.grupo) return [...new Set(prueba.filas.map((f) => String(f[config.grupo] ?? '')))].slice(0, 12);
    if (tipo === 'histograma' || DISP.includes(tipo)) return [valor];
    return [];
  }, [columnas, config, tipo, prueba]);

  // ---------------------------------------------------------------- Opciones de la derecha
  const sel = (clave, lista, def = '') => (
    <Selector value={config[clave] ?? def} onChange={(e) => cfg({ [clave]: e.target.value })}>{lista.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
  );
  const interruptor = (valor, cambiar) => <input type="checkbox" className="interruptor" checked={!!valor} onChange={(e) => cambiar(e.target.checked)} />;
  const columnaSel = (clave, lista = columnas || [], vacio = false) => (
    <Selector value={config[clave] ?? ''} onChange={(e) => cfg({ [clave]: e.target.value })}>
      {vacio && <option value="">(ninguna)</option>}
      {lista.map((c) => <option key={c.nombre} value={c.nombre}>{c.nombre}</option>)}
    </Selector>
  );
  const numeroOpc = (clave, ph = '') => (
    <input type="number" value={config[clave] ?? ''} placeholder={ph} onChange={(e) => cfg({ [clave]: e.target.value === '' ? null : Number(e.target.value) })} />
  );
  const sinColumnas = <span className="ayuda">Ejecuta la consulta para elegir columnas.</span>;

  const umbrales = config.umbrales?.length ? config.umbrales : [];
  const cambiarUmbral = (i, parte) => cfg({ umbrales: umbrales.map((u, k) => (k === i ? { ...u, ...parte } : u)) });

  const opciones = [];
  const op = (s, l, n, extra = {}) => opciones.push({ s, l, n, ...extra });

  op('Panel', 'Título', <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={80} placeholder="Título del panel" />);
  op('Panel', 'Descripción', <textarea rows={2} value={config.descripcion || ''} maxLength={300} onChange={(e) => cfg({ descripcion: e.target.value })} placeholder="Se muestra al pasar el mouse sobre ⓘ" />);
  op('Panel', 'Tarjeta con pestañas', <>
    <input list="grupos-pestanas" value={config.tarjeta_grupo || ''} onChange={(e) => cfg({ tarjeta_grupo: e.target.value })} maxLength={40} placeholder="Nombre de la tarjeta (vacío = sin pestañas)" />
    <datalist id="grupos-pestanas">{(gruposExistentes || []).map((g) => <option key={g} value={g} />)}</datalist>
  </>);
  if (config.tarjeta_grupo) op('Panel', 'Nombre de la pestaña', <input value={config.tarjeta_pestana || ''} onChange={(e) => cfg({ tarjeta_pestana: e.target.value })} maxLength={40} placeholder={titulo || 'Nombre de esta pestaña'} />);
  const selectorColor = (clave, def) => (
    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
      <input type="color" value={config[clave] || def} onChange={(e) => cfg({ [clave]: e.target.value })} aria-label="Elegir color" />
      {config[clave] ? <button type="button" className="btn btn-secundario" onClick={() => cfg({ [clave]: '' })}>Quitar</button> : <span className="ayuda">Automático</span>}
    </span>
  );
  op('Panel', 'Color del texto', selectorColor('color_texto', '#e6edf7'));
  op('Panel', 'Color del título', selectorColor('color_titulo', '#e6edf7'));
  if (!config.transparente) op('Panel', 'Color de fondo', selectorColor('color_fondo', '#1f2a40'));
  op('Panel', 'Fondo transparente', interruptor(config.transparente, (v) => cfg({ transparente: v })), { linea: true });
  op('Panel', 'Ancho (de 48)', <div className="ed-medida">
    <input type="number" min={8} max={48} value={ancho} onChange={(e) => setAncho(Math.min(48, Math.max(8, Number(e.target.value) || 8)))} />
    <Selector value="" onChange={(e) => e.target.value && setAncho(Number(e.target.value))}><option value="">Medidas…</option>{ANCHOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
  </div>);
  op('Panel', 'Alto (unidades de 14 px)', <input type="number" min={10} max={120} value={alto} onChange={(e) => setAlto(Math.min(120, Math.max(10, Number(e.target.value) || 10)))} />);
  if (tipo !== 'imagen') op('Panel', 'Tamaño de letra', sel('tam_letra', TAMANOS_LETRA));
  op('Panel', 'Ocultar el título del widget', interruptor(config.ocultar_titulo, (v) => cfg({ ocultar_titulo: v })), { linea: true });
  if (tipo !== 'imagen') op('Panel', 'Fuente del texto', sel('fuente', [['', 'La de la apariencia general'], ...FUENTES.map((f) => [f.valor, f.etiqueta])]));

  if (tipo === 'reloj') {
    op('Reloj', 'Zona horaria', <Selector value={config.reloj_zona || ''} onChange={(ev) => cfg({ reloj_zona: ev.target.value })}>{ZONAS_RELOJ.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>);
    op('Reloj', 'Formato de hora', sel('reloj_formato', [['24', '24 horas'], ['12', '12 horas (a. m. / p. m.)']], '24'));
    op('Reloj', 'Mostrar segundos', interruptor(config.reloj_segundos !== false, (v) => cfg({ reloj_segundos: v })), { linea: true });
    op('Reloj', 'Mostrar la fecha', interruptor(config.reloj_fecha !== false, (v) => cfg({ reloj_fecha: v })), { linea: true });
    if (config.reloj_fecha !== false) op('Reloj', 'Formato de la fecha', sel('reloj_fecha_formato', FORMATOS_FECHA, 'larga'));
    op('Reloj', 'Incluir número de semana', interruptor(config.reloj_semana, (v) => cfg({ reloj_semana: v })), { linea: true });
    op('Reloj', 'Tamaño de la hora', sel('reloj_tam_hora', TAMANOS_LETRA));
    if (config.reloj_fecha !== false) op('Reloj', 'Tamaño de la fecha', sel('reloj_tam_fecha', TAMANOS_LETRA));
    if (config.reloj_semana) op('Reloj', 'Tamaño de la semana', sel('reloj_tam_semana', TAMANOS_LETRA));
    op('Reloj', 'Color de la hora', selectorColor('reloj_color', '#4f8cff'));
    op('Reloj', 'Color de la fecha y semana', selectorColor('reloj_color_fecha', '#93a1bb'));
    op('Reloj', 'Etiqueta', <input value={config.reloj_etiqueta || ''} maxLength={40} placeholder="Ej.: Hora planta, Hora Madrid" onChange={(ev) => cfg({ reloj_etiqueta: ev.target.value })} />);
  }
  if (tipo === 'imagen') {
    op('Imagen', 'Ajuste', sel('ajuste_imagen', [['contener', 'Contener: se ve completa'], ['cubrir', 'Cubrir: llena y recorta los bordes'], ['estirar', 'Estirar: llena y se deforma']], 'contener'));
    op('Imagen', 'Texto alternativo', <input value={config.alt || ''} maxLength={200} placeholder="Describe la imagen" onChange={(e) => cfg({ alt: e.target.value })} />);
  }

  if (!sinConsulta) {
    if (CON_CATEGORIA.includes(tipo)) op('Datos', ETIQUETA_CATEGORIA[tipo] || 'Categoría (eje X)', columnas ? columnaSel('categoria') : sinColumnas);
    if (tipo === 'mapa_calor') op('Datos', 'Eje Y (filas)', columnas ? columnaSel('categoria2', columnas, true) : sinColumnas);
    if (CON_VALOR.includes(tipo)) op('Datos', tipo === 'histograma' ? 'Columna a repartir' : 'Columna del valor', columnas ? <Selector value={config.valor} onChange={(e) => cfg({ valor: e.target.value })}>{(numericas.length ? numericas : columnas).map((c) => <option key={c.nombre} value={c.nombre}>{c.nombre}</option>)}</Selector> : sinColumnas);
    if (CART.includes(tipo) || tipo === 'radar' || tipo === 'kpis') {
      op('Datos', tipo === 'radar' ? 'Ejes (mín. 3 columnas numéricas)' : tipo === 'kpis' ? 'Columnas (ninguna = todas)' : 'Valores (columnas numéricas)', columnas ? (
        <div className="ed-checks">
          {numericas.length ? numericas.map((c) => (
            <label key={c.nombre} className="casilla"><input type="checkbox" checked={config.valores.includes(c.nombre)}
              onChange={() => cfg({ valores: config.valores.includes(c.nombre) ? config.valores.filter((v) => v !== c.nombre) : [...config.valores, c.nombre] })} /> {c.nombre}</label>
          )) : <span className="ayuda">La consulta no devuelve columnas numéricas.</span>}
        </div>) : sinColumnas);
    }
    if (DISP.includes(tipo)) {
      op('Datos', 'Eje X', columnas ? columnaSel('x', numericas) : sinColumnas);
      op('Datos', 'Eje Y', columnas ? columnaSel('y', numericas) : sinColumnas);
      op('Datos', tipo === 'burbujas' ? 'Tamaño de la burbuja' : 'Tamaño del punto', columnas ? columnaSel('tamano', numericas, true) : sinColumnas);
      op('Datos', 'Agrupar por', columnas ? columnaSel('grupo', columnas, true) : sinColumnas);
    }
    if (tipo === 'medidor') {
      op('Gráfico', 'Estilo del medidor', sel('medidor_estilo', [['relleno', 'Relleno de color hasta el valor'], ['zonas', 'Anillo con zonas de color por fuera'], ['aguja', 'Aguja estilo velocímetro']], 'relleno'));
      op('Gráfico', 'Números de la escala', sel('medidor_escala', [['ninguna', 'Sin números'], ['extremos', 'Solo mínimo y máximo'], ['completa', 'Escala completa']], 'ninguna'));
    }
    if (tipo === 'combinado') {
      op('Datos', 'Columnas que van como línea', columnas ? (
        <div className="ed-checks">
          {numericas.length ? numericas.map((c) => (
            <label key={c.nombre} className="casilla"><input type="checkbox" checked={(config.linea_columnas || []).includes(c.nombre)}
              onChange={() => cfg({ linea_columnas: (config.linea_columnas || []).includes(c.nombre) ? config.linea_columnas.filter((v) => v !== c.nombre) : [...(config.linea_columnas || []), c.nombre] })} /> {c.nombre}</label>
          )) : <span className="ayuda">La consulta no devuelve columnas numéricas.</span>}
        </div>) : sinColumnas);
      op('Datos', 'Línea en un segundo eje', interruptor(config.eje_secundario !== false, (v) => cfg({ eje_secundario: v })), { linea: true });
    }
    if (tipo === 'cascada') op('Datos', 'Mostrar el total al final', interruptor(config.cascada_total !== false, (v) => cfg({ cascada_total: v })), { linea: true });
    if (tipo === 'velas') {
      op('Datos', 'Apertura', columnas ? columnaSel('vela_apertura', numericas) : sinColumnas);
      op('Datos', 'Cierre', columnas ? columnaSel('vela_cierre', numericas) : sinColumnas);
      op('Datos', 'Mínimo', columnas ? columnaSel('vela_minimo', numericas) : sinColumnas);
      op('Datos', 'Máximo', columnas ? columnaSel('vela_maximo', numericas) : sinColumnas);
    }
    if (tipo === 'sankey') {
      op('Datos', 'Origen', columnas ? columnaSel('origen_col', columnas) : sinColumnas);
      op('Datos', 'Destino', columnas ? columnaSel('destino_col', columnas) : sinColumnas);
    }
    if (tipo === 'podio') {
      op('Podio', 'Orden', sel('podio_orden', [['desc', 'Del valor más alto al más bajo'], ['asc', 'Del valor más bajo al más alto']], 'desc'));
      op('Podio', 'Mostrar el resto en lista', interruptor(config.podio_resto !== false, (v) => cfg({ podio_resto: v })), { linea: true });
      op('Podio', 'Cantidad de lugares', <input type="number" min={3} max={20} value={config.podio_max ?? 8} onChange={(e) => cfg({ podio_max: Math.min(20, Math.max(3, Number(e.target.value) || 8)) })} />);
      [['1.er lugar', 0], ['2.º lugar', 1], ['3.er lugar', 2]].forEach(([t, i]) => {
        const actuales = [0, 1, 2].map((k) => (config.podio_colores || [])[k] || ['#f2b01e', '#a9b4c4', '#c9803f'][k]);
        op('Podio', `Color del ${t}`, <SelectorColor className="ed-color" value={actuales[i]} onChange={(e) => cfg({ podio_colores: actuales.map((c, k) => (k === i ? e.target.value : c)) })} />);
      });
    }
    if (tipo === 'arbol') op('Datos', 'Agrupar por (opcional)', columnas ? columnaSel('grupo', columnas, true) : sinColumnas);
    if (tipo === 'histograma') op('Datos', 'Cantidad de rangos', <input type="number" min={3} max={100} value={config.cubos ?? 12} onChange={(e) => cfg({ cubos: Math.min(100, Math.max(3, Number(e.target.value) || 12)) })} />);
    if (['kpi', 'sparkline', 'indicador', 'kpis', 'medidor', 'velocimetro'].includes(tipo)) op('Datos', 'Cálculo', <Selector value={config.agregacion || 'primera'} onChange={(e) => cfg({ agregacion: e.target.value })}>{AGREGACIONES.map((a) => <option key={a.valor} value={a.valor}>{a.etiqueta}</option>)}</Selector>);
    if (['kpi', 'sparkline', 'indicador', 'kpis'].includes(tipo)) {
      op('Datos', 'Comparar con', sel('comparar', [['ninguna', 'No comparar'], ['anterior', 'Fila anterior'], ['primera', 'Primera fila']], 'ninguna'));
      op('Datos', 'Subir es…', sel('mejor', [['alto', 'Bueno (verde)'], ['bajo', 'Malo (rojo)']], 'alto'));
    }
    if (tipo === 'indicador') {
      op('Datos', 'Meta (número)', numeroOpc('meta', 'ej. 1000'));
      op('Datos', 'o columna con la meta', columnas ? columnaSel('meta_columna', columnas, true) : sinColumnas);
    }
    if (tipo === 'tabla') {
      op('Datos', 'Columnas a mostrar (ninguna = todas)', columnas ? (
        <div className="ed-checks">{columnas.map((c) => (
          <label key={c.nombre} className="casilla"><input type="checkbox" checked={(config.columnas || []).includes(c.nombre)}
            onChange={() => cfg({ columnas: (config.columnas || []).includes(c.nombre) ? config.columnas.filter((x) => x !== c.nombre) : [...(config.columnas || []), c.nombre] })} /> {c.nombre}</label>
        ))}</div>) : sinColumnas);
      op('Tabla', 'Filas por página', sel('por_pagina', [5, 10, 15, 20, 50, 100].map((n) => [n, n]), 10));
      op('Tabla', 'Fila de totales', interruptor(config.totales, (v) => cfg({ totales: v })), { linea: true });
      op('Tabla', 'Colorear números con los umbrales', interruptor(config.color_celdas, (v) => cfg({ color_celdas: v })), { linea: true });
    }
  }

  if (CON_LEYENDA.includes(tipo)) {
    op('Leyenda', 'Mostrar leyenda', interruptor(config.leyenda.mostrar, (v) => ley({ mostrar: v })), { linea: true });
    if (config.leyenda.mostrar !== false) {
      op('Leyenda', 'Posición', <Selector value={config.leyenda.posicion} onChange={(e) => ley({ posicion: e.target.value })}>{[['abajo', 'Abajo'], ['arriba', 'Arriba'], ['derecha', 'Derecha'], ['izquierda', 'Izquierda']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>);
      if (CART.includes(tipo)) {
        op('Leyenda', 'Valores en la leyenda', (
          <div className="ed-checks">{OPCIONES_LEYENDA.map(([v, t]) => (
            <label key={v} className="casilla"><input type="checkbox" checked={config.leyenda.valores.includes(v)}
              onChange={() => ley({ valores: config.leyenda.valores.includes(v) ? config.leyenda.valores.filter((x) => x !== v) : [...config.leyenda.valores, v] })} /> {t}</label>
          ))}</div>));
      }
    }
  }
  if (CON_TOOLTIP.includes(tipo)) op('Tooltip', 'Al pasar el mouse', sel('tooltip', [['todas', 'Todas las series'], ['una', 'Solo la que apunto'], ['oculto', 'Ocultar']], 'todas'));

  // Opciones propias de cada gráfico
  if (['barras', 'barras_h', 'lineas', 'area', 'tiempo'].includes(tipo)) op('Gráfico', 'Apilar series', interruptor(config.apilado, (v) => cfg({ apilado: v })), { linea: true });
  if (['lineas', 'area', 'tiempo', 'radar'].includes(tipo)) op('Gráfico', 'Grosor de línea', <input type="range" min={0} max={8} step={0.5} value={config.ancho_linea ?? 2} onChange={(e) => cfg({ ancho_linea: Number(e.target.value) })} />);
  if (['lineas', 'area', 'tiempo'].includes(tipo)) {
    op('Gráfico', 'Interpolación', sel('interpolacion', [['lineal', 'Recta'], ['suave', 'Suave'], ['escalon', 'Escalón']], 'lineal'));
    op('Gráfico', 'Relleno bajo la línea (%)', <input type="range" min={0} max={100} step={5} value={config.relleno ?? (tipo === 'area' ? 22 : 0)} onChange={(e) => cfg({ relleno: Number(e.target.value) })} />);
    op('Gráfico', 'Puntos', sel('puntos', [['auto', 'Automático'], ['siempre', 'Siempre'], ['nunca', 'Nunca']], 'auto'));
  }
  if (CON_ETIQUETAS.includes(tipo)) op('Gráfico', 'Mostrar valores sobre el gráfico', interruptor(config.etiquetas, (v) => cfg({ etiquetas: v })), { linea: true });
  if (config.etiquetas && CART.includes(tipo) && config.etiquetas_modo === 'dentro' || config.etiquetas && config.apilado || config.etiquetas && tipo === 'apilado') op('Gráfico', 'Ocultar números de segmentos chicos (% del eje)', <input type="number" min={0} max={50} value={config.etiquetas_minimo ?? 6} onChange={(e) => cfg({ etiquetas_minimo: Math.min(50, Math.max(0, Number(e.target.value) || 0)) })} />);
  if ([...CART, 'cascada', 'velas', 'dispersion', 'burbujas', 'histograma'].includes(tipo)) {
    const ANG = [[0, 'Horizontal'], [-30, 'Inclinado 30°'], [-45, 'Inclinado 45°'], [-60, 'Inclinado 60°'], [-90, 'Vertical']];
    const angulo = (clave) => (
      <Selector value={String(config[clave] ?? 0)} onChange={(e) => cfg({ [clave]: Number(e.target.value) })}>{ANG.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
    );
    op('Gráfico', 'Inclinación de los números del eje', angulo('eje_inclinacion'));
    op('Gráfico', 'Inclinación de los nombres (categorías)', angulo('categoria_inclinacion'));
  }
  if ([...CART, 'cascada', 'velas', 'dispersion', 'burbujas', 'histograma'].includes(tipo)) op('Gráfico', 'Abreviar los números del eje (70 mil)', interruptor(config.eje_abreviado, (v) => cfg({ eje_abreviado: v })), { linea: true });
  if (config.etiquetas && [...CART, 'cascada'].includes(tipo)) op('Gráfico', 'Dónde van los números', sel('etiquetas_modo', [['fuera', 'Fuera de la barra'], ['dentro', 'Dentro de la barra'], ['hover', 'Solo al pasar el mouse']], 'fuera'));
  if (CART.includes(tipo)) {
    op('Gráfico', 'Escala del eje', sel('escala', [['lineal', 'Lineal'], ['log', 'Logarítmica']], 'lineal'));
    if (CON_UMBRALES.includes(tipo)) op('Gráfico', 'Líneas de umbral', sel('mostrar_umbrales', [['ninguno', 'No mostrar'], ['lineas', 'Líneas punteadas']], 'ninguno'));
  }
  if (tipo === 'anillo') op('Gráfico', 'Total en el centro', sel('centro', [['', 'Mostrar'], ['nada', 'Ocultar']], ''));
  if (tipo === 'kpi' || tipo === 'sparkline') {
    op('Gráfico', 'Tendencia de fondo', interruptor(config.tendencia, (v) => cfg({ tendencia: v })), { linea: true });
    op('Gráfico', 'Pintar con el color', sel('color_modo', [['valor', 'El número'], ['fondo', 'El fondo'], ['ninguno', 'Nada']], 'valor'));
  }

  if (!sinConsulta) {
    op('Opciones estándar', 'Unidad', (
      <Selector value={config.unidad || ''} onChange={(e) => cfg({ unidad: e.target.value })}>
        {UNIDADES.map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.items.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</optgroup>)}
      </Selector>));
    if (config.unidad === 'personalizada') op('Opciones estándar', 'Texto de la unidad', <input value={config.unidad_texto || ''} maxLength={12} placeholder="ej. cajas" onChange={(e) => cfg({ unidad_texto: e.target.value })} />);
    op('Opciones estándar', 'Decimales', <input type="number" min={0} max={6} value={config.decimales ?? ''} placeholder="automático" onChange={(e) => cfg({ decimales: e.target.value === '' ? null : Math.min(6, Math.max(0, Math.round(Number(e.target.value)))) })} />);
    if (CART.includes(tipo) || ['medidor', 'velocimetro', 'barra_medidor', 'dispersion', 'burbujas'].includes(tipo)) {
      op('Opciones estándar', 'Mínimo', numeroOpc('min', 'automático'));
      op('Opciones estándar', 'Máximo', numeroOpc('max', 'automático'));
    }
    op('Opciones estándar', 'Si no hay valor mostrar', <input value={config.sin_valor || ''} maxLength={20} placeholder="—" onChange={(e) => cfg({ sin_valor: e.target.value })} />);
  }

  if (CON_COLORES.includes(tipo)) {
    op('Colores', 'Modo de color', sel('modo_color', [['paleta', 'Paleta de colores'], ['umbrales', 'Según umbrales'], ['fijo', 'Un solo color']], 'paleta'));
    if (config.modo_color === 'umbrales' && !umbrales.length) { /* el editor de umbrales ofrece los valores iniciales */ }
    if (config.modo_color !== 'umbrales') {
      op('Colores', 'Paleta', <Selector value={config.paleta || ''} onChange={(e) => cfg({ paleta: e.target.value })}>
        <option value="">La de mi apariencia</option>{PALETAS_GRAFICO.map((p) => <option key={p.valor} value={p.valor}>{p.etiqueta}</option>)}</Selector>);
    }
    if (config.modo_color === 'fijo') op('Colores', 'Color', <SelectorColor className="ed-color" value={config.color_fijo || '#4f8cff'} onChange={(e) => cfg({ color_fijo: e.target.value })} />);
    if (nombresSerie.length > 0 && config.modo_color !== 'umbrales') {
      op('Colores', 'Color de cada serie', (
        <div className="ed-series">{nombresSerie.map((n) => (
          <div key={n} className="ed-serie"><SelectorColor className="ed-color" value={config.colores_serie?.[n] || '#4f8cff'} onChange={(e) => cfg({ colores_serie: { ...(config.colores_serie || {}), [n]: e.target.value } })} />
            <span title={n}>{n}</span>
            {config.colores_serie?.[n] && <button type="button" className="icono" title="Quitar color propio" onClick={() => { const { [n]: _, ...resto } = config.colores_serie; cfg({ colores_serie: resto }); }}>✕</button>}</div>
        ))}</div>));
    }
  }

  if (CON_UMBRALES.includes(tipo)) {
    op('Umbrales', 'Colores por valor', (
      <div className="ed-umbrales">
        {umbrales.map((u, i) => (
          <div key={i} className="ed-umbral">
            <SelectorColor className="ed-color" value={u.color} onChange={(e) => cambiarUmbral(i, { color: e.target.value })} aria-label="Color" />
            {i === 0 ? <span className="ed-base">Base</span> : <input type="number" value={u.valor ?? ''} onChange={(e) => cambiarUmbral(i, { valor: e.target.value === '' ? null : Number(e.target.value) })} aria-label="Desde este valor" />}
            {i > 0 && <button type="button" className="icono peligro" title="Quitar umbral" onClick={() => cfg({ umbrales: umbrales.filter((_, k) => k !== i) })}>✕</button>}
          </div>
        ))}
        <div className="ed-umbral-botones">
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => cfg({ umbrales: umbrales.length ? [...umbrales, { valor: (Math.max(...umbrales.map((u) => u.valor ?? 0)) || 0) + 10, color: '#f5a524' }] : UMBRALES_INICIALES, modo_color: 'umbrales' })}>+ Agregar umbral</button>
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => cfg({ umbrales: UMBRALES_SEMAFORO, modo_color: 'umbrales' })}>Semáforo</button>
          {umbrales.length > 0 && <button type="button" className="btn btn-secundario btn-chico" onClick={() => cfg({ umbrales: [] })}>Limpiar</button>}
        </div>
        <span className="ayuda">Cada color se usa desde su valor hacia arriba. Elige «Según umbrales» en Colores para aplicarlos.</span>
      </div>), { siempre: false });
  }

  const q = buscar.trim().toLowerCase();
  const visibles = q ? opciones.filter((o) => `${o.l} ${o.s}`.toLowerCase().includes(q)) : opciones;
  const secciones = [...new Set(visibles.map((o) => o.s))];
  const tiposFiltrados = TIPOS.filter((t) => !buscarTipo || `${t.etiqueta} ${t.grupo} ${t.ayuda}`.toLowerCase().includes(buscarTipo.toLowerCase()));

  // ---------------------------------------------------------------- Vista previa
  const datosVista = sinConsulta ? { ok: true, columnas: [], filas: [] } : prueba;
  const cuerpoVista = vista === 'tabla' && prueba?.ok ? (
    <div className="tabla-caja ed-tabla"><table className="tabla"><thead><tr>{prueba.columnas.map((c) => <th key={c.nombre}>{c.nombre}</th>)}</tr></thead>
      <tbody>{prueba.filas.slice(0, 200).map((f, i) => <tr key={i}>{prueba.columnas.map((c) => <td key={c.nombre}>{String(f[c.nombre] ?? '')}</td>)}</tr>)}</tbody></table></div>
  ) : datosVista ? <CuerpoWidget widget={widget} datos={datosVista} /> : <div className="widget-estado">{origenes.length ? 'Escribe la consulta y pulsa «Ejecutar» para ver el gráfico.' : 'No hay orígenes: agrégalos en «Orígenes».'}</div>;

  return (
    <div className="editor">
      <header className="editor-barra">
        <button type="button" className="btn btn-secundario" onClick={descartar}>← Volver al tablero</button>
        <div className="editor-migas">
          <span className="ayuda">{nombreTablero}</span>
          <strong>{esNuevo ? 'Nuevo widget' : 'Editar widget'}</strong>
        </div>
        <div className="espacio" />
        {barraFiltros}
        <button type="button" className="btn btn-secundario" onClick={descartar}>Descartar</button>
        <button type="button" className="btn btn-primario" onClick={aplicar} disabled={sinConsulta ? (tipo === 'imagen' && !config.imagen) : (!origenId || !consulta.trim())}>Aplicar</button>
      </header>

      <div className="editor-cuerpo">
        <div className="editor-izq">
          <div className="editor-vista" style={{ height: altoVista }}>
            <div className="editor-vista-barra">
              <strong className="editor-vista-titulo" title={titulo}>{titulo || 'Sin título'}</strong>
              <span className="etiqueta">{etiquetaTipo(tipo)}</span>
              <div className="espacio" />
              {actualizado && <time className="ayuda" title="Hora de la última ejecución">Actualizado {hora(actualizado)}</time>}
              {!sinConsulta && (
                <div className="segmentado" role="group" aria-label="Qué mostrar">
                  <button type="button" className={vista === 'grafico' ? 'activo' : ''} onClick={() => setVista('grafico')}>Gráfico</button>
                  <button type="button" className={vista === 'tabla' ? 'activo' : ''} onClick={() => setVista('tabla')} disabled={!prueba?.ok}>Tabla</button>
                </div>)}
              {!sinConsulta && <button type="button" className="btn btn-secundario btn-chico" disabled={probando || !origenId || !consulta.trim()} onClick={() => ejecutar()}>{probando ? 'Ejecutando…' : '↻ Ejecutar'}</button>}
            </div>
            <div className={`editor-vista-caja${config.transparente ? ' transparente' : ''}`}>{cuerpoVista}</div>
          </div>
          <div className="divisor" role="separator" aria-orientation="horizontal" aria-label="Cambiar el alto de la vista previa" onPointerDown={arrastrarDivisor} />

          <div className="editor-pestanas" role="tablist">
            {sinConsulta
              ? <button role="tab" aria-selected className="activa">{tipo === 'imagen' ? 'Imagen' : tipo === 'reloj' ? 'Reloj' : 'Contenido'}</button>
              : (
                <>
                  <button role="tab" aria-selected={pestana === 'consulta'} className={pestana === 'consulta' ? 'activa' : ''} onClick={() => setPestana('consulta')}>Consulta</button>
                  <button role="tab" aria-selected={pestana === 'datos'} className={pestana === 'datos' ? 'activa' : ''} onClick={() => setPestana('datos')}>Datos{prueba?.ok ? <span className="contador">{prueba.filas.length}{prueba.truncado ? '+' : ''}</span> : null}</button>
                </>
              )}
          </div>
          <div className="editor-pestana-cuerpo">
            {tipo === 'imagen' && (
              <div className="pila">
                <div className="ed-imagen">
                  <div className="ed-imagen-vista">
                    {config.imagen ? <img src={urlImagen(config.imagen)} alt={config.alt || ''} /> : <span className="ayuda">Todavía no elegiste una imagen</span>}
                  </div>
                  <div className="ed-imagen-acciones">
                    <button type="button" className="btn btn-primario" onClick={() => setEligiendoImagen(true)}>{config.imagen ? 'Cambiar imagen…' : 'Elegir imagen…'}</button>
                    {config.imagen && <button type="button" className="btn btn-secundario" onClick={() => cfg({ imagen: '' })}>Quitar</button>}
                  </div>
                </div>
                <span className="ayuda">Elige una de la biblioteca o sube una nueva desde la misma ventana. Cada imagen se guarda una vez y se puede usar en todos los paneles que quieras.</span>
              </div>
            )}
            {tipo === 'reloj' && <div className="pila"><span className="ayuda">El reloj se ve en la vista previa de arriba. Elige la zona horaria, el formato y lo que muestra en el panel de opciones. El tamaño y el color de la hora, la fecha y la semana, y el formato de la fecha, también están ahí.</span></div>}
            {tipo === 'texto' && (
              <div className="pila">
                <label>Texto (admite Markdown)
                  <textarea className="sql" rows={12} value={config.contenido || ''} maxLength={5000} onChange={(e) => cfg({ contenido: e.target.value })} spellCheck={false} />
                </label>
                <span className="ayuda"># Título · ## Subtítulo · **negrita** · *cursiva* · - lista · 1. numerada · [texto](https://enlace) · --- línea</span>
              </div>
            )}
            {!sinConsulta && pestana === 'consulta' && (
              <div className="pila">
                <div className="fila-consulta">
                  <label>Origen de datos
                    <Selector value={origenId ?? ''} onChange={(e) => { setOrigenId(Number(e.target.value) || null); setPrueba(null); if (config.editor) cfg({ editor: { ...modeloNuevo(), modo: config.editor.modo } }); }}>
                      {!origenes.length && <option value="">No hay orígenes</option>}
                      {origenes.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
                    </Selector>
                  </label>
                  {guardadas.length > 0 && (
                    <label>Consulta guardada
                      <Selector value="" onChange={(e) => usarGuardada(e.target.value)}><option value="">Elegir…</option>{guardadas.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.origen_nombre})</option>)}</Selector>
                    </label>)}
                  {puedeConstruir && (
                    <div className="modo-consulta" role="group" aria-label="Cómo armar la consulta">
                      <button type="button" className={modoVisual ? 'activa' : ''} onClick={pasarAConstructor}>Constructor</button>
                      <button type="button" className={!modoVisual ? 'activa' : ''} onClick={pasarACodigo}>Código</button>
                    </div>
                  )}
                </div>
                {modoVisual ? (
                  <>
                    <ConstructorConsultas modelo={modeloActual} onCambio={cambiarModelo} tablas={tablas} variables={ajustes?.variables || []} />
                    {sqlGenerado && (
                      <details className="sql-generado">
                        <summary>Ver el SQL generado</summary>
                        <pre>{sqlGenerado}</pre>
                        <span className="ayuda">Para cambiarlo a mano, pasa a «Código»: la consulta queda tal como está.</span>
                      </details>
                    )}
                  </>
                ) : (
                <>
                  {tablas.length > 0 && (
                    <div className="fila-consulta">
                      <label>{tipoOrigen?.lenguaje === 'mongo' ? 'Colección' : 'Tabla de ejemplo'}
                        <Selector value="" onChange={(e) => { const t = tablas.find((x) => x.nombre === e.target.value); if (t) { setConsulta(t.ejemplo); ejecutar(t.ejemplo); } }}><option value="">Insertar…</option>{tablas.map((t) => <option key={t.nombre} value={t.nombre}>{t.nombre}</option>)}</Selector>
                      </label>
                      {tipoOrigen?.lenguaje === 'sql' && (
                        <label>Ver los campos de
                          <Selector value={explorar} onChange={(e) => setExplorar(e.target.value)}><option value="">Elegir tabla…</option>{tablas.map((t) => <option key={t.nombre} value={t.nombre}>{t.nombre}</option>)}</Selector>
                        </label>)}
                    </div>
                  )}
                  {explorar && (
                    <div className="campos-tabla" aria-label={`Campos de ${explorar}`}>
                      {(tablas.find((t) => t.nombre === explorar)?.columnas || []).map((c) => (
                        <button key={c.nombre} type="button" className="btn btn-secundario btn-chico" title={`${c.tipoDb || c.tipo} · clic para insertarlo en la consulta`} onClick={() => insertar(citar(origen?.tipo, c.nombre))}>{c.nombre}<small> {c.tipoDb || c.tipo}</small></button>
                      ))}
                    </div>
                  )}
                <div className="consulta-caja">
                  <span className="consulta-letra" title="Consulta A">A</span>
                  <div className="consulta-editor">
                    <textarea ref={areaConsulta} className="sql" rows={8} spellCheck={false} value={consulta} placeholder={tipoOrigen?.ejemploConsulta}
                      onChange={(e) => setConsulta(e.target.value)} onBlur={alSalirDeConsulta}
                      onKeyDown={(e) => { if (e.key === 'Enter' && (e.shiftKey || e.ctrlKey)) { e.preventDefault(); ejecutar(); } }}
                      aria-label={tipoOrigen?.lenguaje === 'mongo' ? 'Consulta (JSON)' : tipoOrigen?.lenguaje === 'sql' || !tipoOrigen ? 'Consulta SQL' : 'Petición HTTP'} />
                    <div className="consulta-pie">
                      <span className="ayuda">{tipoOrigen?.ayudaConsulta} · Mayús+Entrar ejecuta.</span>
                    </div>
                  </div>
                </div>
                </>
                )}
                <div className="macros">
                  <span className="ayuda">Insertar filtro del tablero:</span>
                  <button type="button" className="btn btn-secundario btn-chico" onClick={() => insertar('$__desde')} title="Inicio del rango de tiempo">$__desde</button>
                  <button type="button" className="btn btn-secundario btn-chico" onClick={() => insertar('$__hasta')} title="Fin del rango de tiempo">$__hasta</button>
                  {(ajustes?.variables || []).map((v) => (
                    <button key={v.nombre} type="button" className="btn btn-secundario btn-chico" onClick={() => insertar(`\${${v.nombre}}`)} title={`Valores elegidos de «${v.etiqueta}». Úsala así: IN (\${${v.nombre}})`}>{`\${${v.nombre}}`}</button>
                  ))}
                  <div className="espacio" />
                  <button type="button" className="btn btn-secundario btn-chico" disabled={!origenId || !consulta.trim()} onClick={guardarEnCatalogo} title="Guarda esta consulta para reutilizarla en otros widgets y tableros">Guardar en el catálogo</button>
                </div>
                {aviso && <div className="aviso" role="status">{aviso}</div>}
                {prueba?.ok === false && <div className="error" role="alert">{prueba.error}</div>}
                {prueba?.ok && <span className="ok">{prueba.filas.length}{prueba.truncado ? '+' : ''} filas · {prueba.columnas.length} columnas</span>}
              </div>
            )}
            {!sinConsulta && pestana === 'datos' && (
              prueba?.ok ? (
                <div className="pila">
                  <div className="ed-estadisticas">
                    <span><strong>{prueba.filas.length}</strong> filas{prueba.truncado ? ' (recortadas)' : ''}</span>
                    <span><strong>{prueba.columnas.length}</strong> columnas</span>
                    {actualizado && <span>Ejecutada a las <strong>{hora(actualizado)}</strong></span>}
                  </div>
                  <div className="tabla-caja ed-tabla"><table className="tabla">
                    <thead><tr>{prueba.columnas.map((c) => <th key={c.nombre}>{c.nombre} <small>{c.tipo}</small></th>)}</tr></thead>
                    <tbody>{prueba.filas.slice(0, 100).map((f, i) => <tr key={i}>{prueba.columnas.map((c) => <td key={c.nombre} className={c.tipo === 'numero' ? 'num' : ''}>{String(f[c.nombre] ?? '')}</td>)}</tr>)}</tbody>
                  </table></div>
                </div>
              ) : <div className="widget-estado">Ejecuta la consulta para ver sus datos.</div>
            )}
          </div>
        </div>

        <aside className="editor-der" aria-label="Opciones del widget">
          <button type="button" className="ed-tipo-actual" onClick={() => setSelector((v) => !v)} aria-expanded={selector}>
            <span className="ed-tipo-icono"><IconoTipo tipo={tipo} tam={24} /></span>
            <span><small>Visualización</small><strong>{etiquetaTipo(tipo)}</strong></span>
            <span className="ed-tipo-flecha" aria-hidden="true">{selector ? '▴' : '▾'}</span>
          </button>
          {selector ? (
            <div className="ed-selector">
              <input type="search" placeholder="Buscar visualización…" value={buscarTipo} onChange={(e) => setBuscarTipo(e.target.value)} autoFocus />
              {GRUPOS_TIPO.map((g) => {
                const lista = tiposFiltrados.filter((t) => t.grupo === g);
                if (!lista.length) return null;
                return (
                  <section key={g}>
                    <h4>{g}</h4>
                    <div className="ed-tipos">
                      {lista.map((t) => (
                        <button key={t.valor} type="button" className={`ed-tipo${t.valor === tipo ? ' activo' : ''}`} onClick={() => elegirTipo(t.valor)} title={t.ayuda}>
                          <IconoTipo tipo={t.valor} tam={26} /><span>{t.etiqueta}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                );
              })}
              {!tiposFiltrados.length && <p className="ayuda">Sin coincidencias.</p>}
            </div>
          ) : (
            <>
              <input type="search" className="ed-buscar" placeholder="Buscar opciones…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar opciones" />
              {secciones.map((s) => {
                const abierta = q ? true : !cerradas[s];
                return (
                  <section key={s} className="ed-seccion">
                    <button type="button" className="ed-seccion-titulo" onClick={() => setCerradas((c) => ({ ...c, [s]: !c[s] }))} aria-expanded={abierta}>
                      <span aria-hidden="true">{abierta ? '▾' : '▸'}</span> {s}
                    </button>
                    {abierta && visibles.filter((o) => o.s === s).map((o) => (
                      o.linea
                        ? <label key={o.l} className="ed-op ed-op-linea"><span>{o.l}</span>{o.n}</label>
                        : <div key={o.l} className="ed-op"><span className="ed-op-etiqueta">{o.l}</span>{o.n}</div>
                    ))}
                  </section>
                );
              })}
              {!secciones.length && <p className="ayuda">Ninguna opción coincide con «{buscar}».</p>}
            </>
          )}
        </aside>
      </div>
      {eligiendoImagen && <SelectorImagen valor={config.imagen} onElegir={(ref) => { cfg({ imagen: ref }); setEligiendoImagen(false); }} onCerrar={() => setEligiendoImagen(false)} />}
    </div>
  );
}

