// Paneles (tableros) con sus widgets. Los widgets se guardan como JSON dentro de cada panel; cada
// cambio exige la versión vigente, para no pisar lo que otra persona guardó antes.
import fs from 'node:fs';
import path from 'node:path';
import { DATOS } from './config.js';
import { db, transaccion } from './store.js';
import { falla } from './errores.js';
import { ejecutarConsulta } from './consultas.js';
import { conexion } from './origenes.js';
import { RANGOS, RANGO_INICIAL, resolverRango, resolver, valorSeguro } from './macros.js';

export const TIPOS_WIDGET = [
  'barras', 'barras_h', 'lineas', 'area', 'tiempo', 'dispersion', 'torta', 'anillo', 'medidor', 'barra_medidor', 'kpi', 'estado',
  'tabla', 'mapa_calor', 'embudo', 'radar', 'arbol', 'histograma', 'texto', 'indicador', 'kpis', 'imagen', 'reloj',
  'apilado', 'combinado', 'cascada', 'velocimetro', 'burbujas', 'velas', 'sankey', 'podio', 'sparkline',
];
// Tipos que no leen datos: el contenido es el propio texto o la imagen del widget.
export const SIN_CONSULTA = ['texto', 'imagen', 'reloj'];
const UNIDADES = ['ninguna', 'numero', 'porcentaje', 'porcentaje_unidad', 'moneda_clp', 'moneda_usd', 'moneda_eur', 'kg', 'ton', 'litros', 'unidades', 'bytes', 'segundos', 'milisegundos', 'minutos', 'horas', 'grados', 'personalizada'];
const PALETAS = ['', 'clasica', 'fria', 'calida', 'vivida', 'pastel', 'daltonico', 'monocromo'];
const color = (v) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : '');
const uno = (v, lista, defecto) => (lista.includes(v) ? v : defecto);

// Modelo del constructor de consultas (lo que se eligió en pantalla). La consulta real es el SQL del widget: esto solo
// permite volver a abrir el constructor tal como se dejó.
const OPERADORES = ['=', '!=', '>', '>=', '<', '<=', 'like', 'in', 'not in', 'es nulo', 'no es nulo', 'rango'];
const AGREGADOS = ['', 'count', 'sum', 'avg', 'min', 'max', 'count distinct'];
function limpiarEditor(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
  return {
    modo: e.modo === 'visual' ? 'visual' : 'codigo',
    tabla: texto(e.tabla, 200),
    columnas: lista(e.columnas, 40).map((c) => ({ col: texto(c?.col, 128), agg: uno(c?.agg, AGREGADOS, ''), alias: texto(c?.alias, 60) })).filter((c) => c.col),
    filtros: lista(e.filtros, 20).map((f) => ({
      col: texto(f?.col, 128), op: uno(f?.op, OPERADORES, '='), valor: texto(typeof f?.valor === 'number' ? String(f.valor) : f?.valor, 500), variable: /^[a-z_][a-z0-9_]{0,30}$/.test(f?.variable) ? f.variable : '',
    })).filter((f) => f.col),
    agrupar: lista(e.agrupar, 20).map((g) => texto(g, 128)).filter(Boolean),
    orden: lista(e.orden, 10).map((o) => ({ col: texto(o?.col, 128), dir: o?.dir === 'desc' ? 'desc' : 'asc' })).filter((o) => o.col),
    limite: entero(e.limite, 1000, 1, 10000),
    tiempo: texto(e.tiempo, 128),
  };
}

// Opciones de apariencia de un widget (unidades, umbrales, leyenda, colores, letras…): solo se guardan campos conocidos.
function limpiarVisual(c) {
  const umbrales = Array.isArray(c.umbrales)
    ? c.umbrales.slice(0, 12).map((u, i) => ({ valor: i === 0 ? null : numero(u?.valor), color: color(u?.color) || '#34d399' })).filter((u, i) => i === 0 || u.valor !== null)
    : [];
  const ley = c.leyenda && typeof c.leyenda === 'object' ? c.leyenda : {};
  const colores = {};
  if (c.colores_serie && typeof c.colores_serie === 'object' && !Array.isArray(c.colores_serie)) {
    for (const [k, v] of Object.entries(c.colores_serie).slice(0, 24)) if (color(v)) colores[texto(k, 128)] = color(v);
  }
  return {
    descripcion: texto(c.descripcion, 300),
    transparente: c.transparente === true,
    color_texto: color(c.color_texto),
    color_titulo: color(c.color_titulo),
    color_fondo: color(c.color_fondo),
    tarjeta_grupo: texto(c.tarjeta_grupo, 40),
    tarjeta_pestana: texto(c.tarjeta_pestana, 40),
    unidad: uno(c.unidad, UNIDADES, ''),
    unidad_texto: texto(c.unidad_texto, 12),
    decimales: Number.isInteger(c.decimales) ? Math.min(Math.max(c.decimales, 0), 6) : null,
    sin_valor: texto(c.sin_valor, 20),
    umbrales,
    modo_color: uno(c.modo_color, ['paleta', 'umbrales', 'fijo'], 'paleta'),
    color_fijo: color(c.color_fijo),
    paleta: uno(c.paleta, PALETAS, ''),
    colores_serie: colores,
    leyenda: {
      mostrar: ley.mostrar !== false,
      posicion: uno(ley.posicion, ['abajo', 'arriba', 'derecha', 'izquierda'], 'abajo'),
      valores: Array.isArray(ley.valores) ? ley.valores.filter((v) => ['ultimo', 'promedio', 'minimo', 'maximo', 'suma'].includes(v)).slice(0, 5) : [],
    },
    tooltip: uno(c.tooltip, ['todas', 'una', 'oculto'], 'todas'),
    ancho_linea: Number.isFinite(c.ancho_linea) ? Math.min(Math.max(c.ancho_linea, 0), 8) : 2,
    relleno: Number.isFinite(c.relleno) ? Math.min(Math.max(c.relleno, 0), 100) : null,
    puntos: uno(c.puntos, ['auto', 'siempre', 'nunca'], 'auto'),
    interpolacion: uno(c.interpolacion, ['lineal', 'suave', 'escalon'], c.suave === true ? 'suave' : 'lineal'),
    etiquetas: c.etiquetas === true,
    escala: uno(c.escala, ['lineal', 'log'], 'lineal'),
    tam_letra: uno(c.tam_letra, ['', 'minima', 'chica', 'normal', 'grande', 'enorme', 'gigante'], ''),
    eje_inclinacion: entero(c.eje_inclinacion, 0, -90, 90),
    categoria_inclinacion: entero(c.categoria_inclinacion, 0, -90, 90),
    eje_abreviado: c.eje_abreviado === true,
    etiquetas_minimo: entero(c.etiquetas_minimo, 6, 0, 50),
    medidor_estilo: uno(c.medidor_estilo, ['relleno', 'aguja', 'zonas'], 'relleno'),
    medidor_escala: uno(c.medidor_escala, ['ninguna', 'extremos', 'completa'], 'ninguna'),
    fuente: uno(c.fuente, ['', 'moderna', 'apple', 'redondeada', 'tecnica', 'editorial', 'compacta'], ''),
    color_modo: uno(c.color_modo, ['ninguno', 'valor', 'fondo'], 'valor'),
    color_celdas: c.color_celdas === true,
    mostrar_umbrales: uno(c.mostrar_umbrales, ['ninguno', 'lineas'], 'ninguno'),
    categoria2: texto(c.categoria2, 128),
    x: texto(c.x, 128),
    y: texto(c.y, 128),
    tamano: texto(c.tamano, 128),
    grupo: texto(c.grupo, 128),
    cubos: entero(c.cubos, 12, 3, 100),
    contenido: texto(c.contenido, 5000),
    // Widget de imagen: «imagen» es el nombre secreto (ref) de una imagen de la biblioteca; ajuste: cómo se acomoda en el widget.
    imagen: typeof c.imagen === 'string' && /^[\w-]{16,40}$/.test(c.imagen) ? c.imagen : '',
    etiquetas_modo: uno(c.etiquetas_modo, ['fuera', 'dentro', 'hover'], 'fuera'),
    vela_apertura: texto(c.vela_apertura, 128), vela_cierre: texto(c.vela_cierre, 128), vela_minimo: texto(c.vela_minimo, 128), vela_maximo: texto(c.vela_maximo, 128),
    origen_col: texto(c.origen_col, 128), destino_col: texto(c.destino_col, 128),
    linea_columnas: Array.isArray(c.linea_columnas) ? c.linea_columnas.map((v) => texto(v, 128)).filter(Boolean).slice(0, 8) : [],
    eje_secundario: c.eje_secundario !== false,
    cascada_total: c.cascada_total !== false,
    podio_orden: uno(c.podio_orden, ['desc', 'asc'], 'desc'),
    podio_resto: c.podio_resto !== false,
    podio_max: entero(c.podio_max, 8, 3, 20),
    podio_colores: Array.isArray(c.podio_colores) ? [0, 1, 2].map((i) => color(c.podio_colores[i])) : [],
    reloj_zona: zonaValida(c.reloj_zona),
    reloj_formato: uno(c.reloj_formato, ['24', '12'], '24'),
    reloj_segundos: c.reloj_segundos !== false,
    reloj_fecha: c.reloj_fecha !== false,
    ocultar_titulo: c.ocultar_titulo === true,
    reloj_semana: c.reloj_semana === true,
    reloj_etiqueta: texto(c.reloj_etiqueta, 40),
    reloj_color: color(c.reloj_color),
    reloj_color_fecha: color(c.reloj_color_fecha),
    reloj_tam_hora: uno(c.reloj_tam_hora, ['', 'minima', 'chica', 'normal', 'grande', 'enorme', 'gigante'], ''),
    reloj_tam_fecha: uno(c.reloj_tam_fecha, ['', 'minima', 'chica', 'normal', 'grande', 'enorme', 'gigante'], ''),
    reloj_tam_semana: uno(c.reloj_tam_semana, ['', 'minima', 'chica', 'normal', 'grande', 'enorme', 'gigante'], ''),
    reloj_fecha_formato: uno(c.reloj_fecha_formato, ['larga', 'larga_sin_dia', 'abreviada', 'dmy_barra', 'dmy_guion', 'iso', 'mdy_barra'], 'larga'),
    ajuste_imagen: uno(c.ajuste_imagen, ['contener', 'cubrir', 'estirar'], 'contener'),
    alt: texto(c.alt, 200),
    centro: uno(c.centro, ['', 'total', 'nada'], ''),
    editor: limpiarEditor(c.editor),
    meta: numero(c.meta),
    meta_columna: texto(c.meta_columna, 128),
    comparar: uno(c.comparar, ['ninguna', 'anterior', 'primera'], 'ninguna'),
    mejor: uno(c.mejor, ['alto', 'bajo'], 'alto'),
  };
}
const AGREGACIONES = ['primera', 'suma', 'promedio', 'minimo', 'maximo', 'ultima', 'cuenta'];
const MAX_WIDGETS = 60;
const MAX_PESTANAS = 12;
// Rejilla fina: 48 columnas y filas de 14 px (antes 12 columnas y filas de 70 px: cada celda vieja son 4 de ancho y 5 de alto).
const COLUMNAS = 48;
const ESCALA_X = 4;
const ESCALA_Y = 5;
export const aRejillaFina = (widgets) => widgets.map((w) => ({
  ...w,
  pos: {
    ...(Number.isInteger(w.pos?.x) && Number.isInteger(w.pos?.y) ? { x: w.pos.x * ESCALA_X, y: w.pos.y * ESCALA_Y } : {}),
    w: (Number.isInteger(w.pos?.w) ? w.pos.w : 6) * ESCALA_X, h: (Number.isInteger(w.pos?.h) ? w.pos.h : 4) * ESCALA_Y,
  },
}));

// Una sola vez al arrancar: los tableros guardados con la rejilla gruesa pasan a la fina (sin cambiar cómo se ven).
export async function migrarRejilla() {
  const filas = await db.todas('select id, widgets, ajustes from paneles');
  const pendientes = filas.filter((f) => { try { return JSON.parse(f.ajustes || '{}').rejilla !== 2; } catch { return true; } });
  if (!pendientes.length) return;
  // Copia de seguridad de lo que se va a convertir, por si hiciera falta volver atrás.
  try {
    fs.mkdirSync(DATOS, { recursive: true });
    fs.writeFileSync(path.join(DATOS, `respaldo-paneles-antes-rejilla-fina-${Date.now()}.json`), JSON.stringify(pendientes));
  } catch (e) { console.warn(`No se pudo guardar la copia previa a la rejilla fina: ${e.message}`); }
  let n = 0;
  for (const f of filas) {
    let aj; try { aj = JSON.parse(f.ajustes || '{}'); } catch { aj = {}; }
    if (aj.rejilla === 2) continue;
    let w; try { w = JSON.parse(f.widgets || '[]'); } catch { w = []; }
    await db.ejecutar('update paneles set widgets = $1, ajustes = $2 where id = $3', [JSON.stringify(aRejillaFina(Array.isArray(w) ? w : [])), JSON.stringify({ ...aj, rejilla: 2 }), f.id]);
    n += 1;
  }
  if (n) console.log(`Rejilla fina: ${n} tablero(s) convertido(s).`);
}
const PESTANA_INICIAL = [{ id: 't1', nombre: 'Principal' }];
const MAX_VARIABLES = 8;
const MAX_OPCIONES = 500;

// Panel guardado antes de existir la rejilla: los widgets se acomodan en filas, por orden y por pestaña.
function posicionar(widgets) {
  const cursor = new Map(); // pestaña -> { x, y, fila }
  for (const w of widgets) {
    if (Number.isInteger(w.pos?.x) && Number.isInteger(w.pos?.y)) continue;
    const c = cursor.get(w.pestana) || { x: 0, y: 0, fila: 0 };
    if (c.x + w.pos.w > COLUMNAS) { c.x = 0; c.y += c.fila; c.fila = 0; }
    w.pos = { ...w.pos, x: c.x, y: c.y };
    c.x += w.pos.w;
    c.fila = Math.max(c.fila, w.pos.h);
    cursor.set(w.pestana, c);
  }
  return widgets;
}

function aPanel(f) {
  const guardadas = JSON.parse(f.pestanas || '[]');
  const pestanas = guardadas.length ? guardadas : PESTANA_INICIAL;
  const widgets = JSON.parse(f.widgets).map((w) => ({ ...w, pestana: pestanas.some((p) => p.id === w.pestana) ? w.pestana : pestanas[0].id }));
  return { ...f, pestanas, ajustes: leerAjustes(f.ajustes), widgets: posicionar(widgets) };
}

function leerAjustes(json) {
  try { return limpiarAjustes(JSON.parse(json || '{}')); } catch { return limpiarAjustes({}); }
}

// ---------- Quién puede qué ----------
// ver < editar < propietario. El administrador siempre es propietario. Un lector nunca pasa de «ver».
export const VISIBILIDADES = ['privado', 'lectura', 'edicion'];
const NIVEL = { ver: 1, editar: 2, propietario: 3 };

// Número de panel listo para la base (0 si no puede ser uno: no existe y se responde 404).
const aId = (id) => {
  const n = Number(id);
  return Number.isInteger(n) && n >= 1 && n <= 2147483647 ? n : 0;
};

export function nivelDe(f, usuario, nivelAcceso) {
  if (usuario.rol === 'admin' || (f.creado_por !== null && f.creado_por === usuario.id)) return 'propietario';
  let nivel = nivelAcceso ?? null;
  if (!nivel && f.visibilidad === 'edicion' && usuario.rol === 'editor') nivel = 'editar';
  if (!nivel && (f.visibilidad === 'lectura' || f.visibilidad === 'edicion')) nivel = 'ver';
  if (nivel === 'editar' && usuario.rol === 'lector') nivel = 'ver';
  return nivel;
}

// Lanza 404 si el tablero no existe o no se puede ver (no se revela que existe) y 403 si falta nivel.
export async function exigir(id, usuario, minimo = 'ver') {
  const f = await db.una('select id, creado_por, visibilidad from paneles where id = $1', [aId(id)]);
  const nivel = f && nivelDe(f, usuario, (await db.una('select nivel from paneles_acceso where panel_id = $1 and usuario_id = $2', [f.id, usuario.id]))?.nivel);
  if (!nivel) throw falla(404, 'El panel no existe.');
  if (NIVEL[nivel] < NIVEL[minimo]) throw falla(403, minimo === 'propietario' ? 'Solo quien creó el tablero (o un administrador) puede hacer esto.' : 'No tienes permiso para modificar este tablero.');
  return nivel;
}

// Para la galería: datos básicos y un esquema de la primera pestaña (tipo y lugar de cada widget) para dibujar la miniatura.
// Solo trae los tableros que el usuario puede ver.
export const listar = async (usuario) => (await db.todas(`select p.id, p.nombre, p.descripcion, p.modificado, p.widgets, p.pestanas, p.ajustes, p.visibilidad, p.creado_por,
    u.usuario as propietario, (select count(*) from paneles_acceso a where a.panel_id = p.id) as n_compartidos,
    (select nivel from paneles_acceso a where a.panel_id = p.id and a.usuario_id = $1) as nivel_acceso
  from paneles p left join usuarios u on u.id = p.creado_por order by lower(p.nombre), p.id`, [usuario.id])).flatMap((f) => {
  const mi_nivel = nivelDe(f, usuario, f.nivel_acceso);
  if (!mi_nivel) return [];
  const p = aPanel(f);
  const primera = p.pestanas[0].id;
  return [{
    id: p.id, nombre: p.nombre, descripcion: p.descripcion, modificado: p.modificado,
    n_widgets: p.widgets.length, n_pestanas: p.pestanas.length, n_variables: p.ajustes.variables.length, grupo: p.ajustes.grupo, color: p.ajustes.color, icono: p.ajustes.icono, etiquetas: p.ajustes.etiquetas,
    miniatura: p.widgets.filter((w) => w.pestana === primera).map((w) => ({ tipo: w.tipo, x: w.pos.x, y: w.pos.y, w: w.pos.w, h: w.pos.h })),
    mi_nivel, visibilidad: f.visibilidad, propietario: f.propietario || '', n_compartidos: f.n_compartidos,
  }];
});

// Esquema (solo tipo y lugar de cada widget) de la primera pestaña de un panel, para dibujar su miniatura. Sin datos ni títulos.
export async function miniaturaDe(id) {
  const f = await db.una('select * from paneles where id = $1', [aId(id)]);
  if (!f) return null;
  const p = aPanel(f);
  const primera = p.pestanas[0]?.id;
  return p.widgets.filter((w) => w.pestana === primera).map((w) => ({ tipo: w.tipo, x: w.pos.x, y: w.pos.y, w: w.pos.w, h: w.pos.h }));
}

export async function obtener(id, q = db) {
  const f = await q.una('select * from paneles where id = $1', [aId(id)]);
  if (!f) throw falla(404, 'El panel no existe.');
  return aPanel(f);
}

// El tablero tal como lo ve este usuario: quien solo puede mirar no recibe las consultas ni los orígenes.
export async function obtenerPara(id, usuario) {
  const nivel = await exigir(id, usuario, 'ver');
  const p = await obtener(id);
  if (NIVEL[nivel] < NIVEL.editar) {
    p.widgets = p.widgets.map(({ consulta, origen_id, ...w }) => w);
    p.ajustes = { ...p.ajustes, variables: p.ajustes.variables.map(({ consulta, origen_id, ...v }) => v) };
  }
  return { ...p, mi_nivel: nivel, visibilidad: p.visibilidad, propio: p.creado_por === usuario.id };
}

const zonaValida = (z) => { if (typeof z !== 'string' || !z) return ''; try { new Intl.DateTimeFormat('es', { timeZone: z }); return z.slice(0, 60); } catch { return ''; } };
const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const entero = (v, defecto, min, max) => (Number.isInteger(v) ? Math.min(Math.max(v, min), max) : defecto);
const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function limpiarPestanas(lista) {
  if (lista === undefined) return PESTANA_INICIAL;
  if (!Array.isArray(lista) || !lista.length || lista.length > MAX_PESTANAS) throw falla(400, `Un panel admite entre 1 y ${MAX_PESTANAS} pestañas.`);
  const vistos = new Set();
  return lista.map((p) => {
    if (!p || typeof p.id !== 'string' || !/^[\w-]{1,40}$/.test(p.id) || vistos.has(p.id)) throw falla(400, 'Pestaña no válida.');
    vistos.add(p.id);
    return { id: p.id, nombre: texto(p.nombre, 40) || 'Pestaña' };
  });
}

// Deja solo los campos conocidos de cada widget.
function limpiarWidgets(lista, pestanas) {
  if (!Array.isArray(lista) || lista.length > MAX_WIDGETS) throw falla(400, `Un panel admite hasta ${MAX_WIDGETS} widgets.`);
  const vistos = new Set();
  return lista.map((w) => {
    if (!w || typeof w.id !== 'string' || !/^[\w-]{1,40}$/.test(w.id) || vistos.has(w.id)) throw falla(400, 'Widget no válido.');
    vistos.add(w.id);
    if (!TIPOS_WIDGET.includes(w.tipo)) throw falla(400, 'Tipo de gráfico no válido.');
    const config = w.config && typeof w.config === 'object' && !Array.isArray(w.config) ? w.config : {};
    const ancho = entero(w.pos?.w, 24, 8, COLUMNAS);
    return {
      id: w.id,
      titulo: texto(w.titulo, 80) || 'Sin título',
      tipo: w.tipo,
      origen_id: Number.isInteger(w.origen_id) ? w.origen_id : null,
      consulta: texto(w.consulta, 20000),
      config: {
        ...limpiarVisual(config),
        categoria: texto(config.categoria, 128),
        valores: Array.isArray(config.valores) ? config.valores.slice(0, 12).map((v) => texto(v, 128)).filter(Boolean) : [],
        valor: texto(config.valor, 128),
        formato: ['numero', 'moneda', 'porcentaje', 'entero'].includes(config.formato) ? config.formato : 'numero',
        agregacion: AGREGACIONES.includes(config.agregacion) ? config.agregacion : 'primera',
        tendencia: config.tendencia === true,
        horizontal: config.horizontal === true,
        apilado: config.apilado === true,
        suave: config.suave === true,
        min: numero(config.min),
        max: numero(config.max),
        por_pagina: entero(config.por_pagina, 10, 5, 100),
        totales: config.totales === true,
        columnas: Array.isArray(config.columnas) ? config.columnas.slice(0, 40).map((v) => texto(v, 128)).filter(Boolean) : [],
      },
      pestana: pestanas.some((p) => p.id === w.pestana) ? w.pestana : pestanas[0].id,
      // Posición en la rejilla de 12 columnas (la fila se mide en unidades de alto).
      // Sin x/y (cliente antiguo o API) no se guardan: al leer se acomodan en filas, sin solapes.
      pos: {
        ...(Number.isInteger(w.pos?.x) && Number.isInteger(w.pos?.y) ? { x: entero(w.pos.x, 0, 0, COLUMNAS - ancho), y: entero(w.pos.y, 0, 0, 9999) } : {}),
        w: ancho, h: entero(w.pos?.h, 20, 10, 120),
      },
    };
  });
}

const NOMBRE_VARIABLE = /^[a-z_][a-z0-9_]{0,30}$/;

// Rango por defecto y definición de variables. Una variable saca sus opciones de una consulta (primera columna)
// o de una lista fija que escribe quien edita el tablero.
// Cada cuántos minutos el servidor vuelve a leer los datos del tablero. Es una sola lectura para todas las personas.
export const ACTUALIZACIONES = [1, 2, 5, 10, 15, 30, 60];

export const COLORES_PANEL = ['azul', 'violeta', 'verde', 'naranja', 'turquesa', 'rojo', 'rosa', 'dorado'];
export const ICONOS_PANEL = ['tablero', 'barras', 'linea', 'torta', 'caja', 'camion', 'personas', 'fabrica', 'escudo', 'termometro', 'carpeta', 'dinero', 'reloj', 'globo', 'engranaje', 'hoja',
  'cereza', 'naranja', 'manzana', 'uva', 'cajas', 'pallet', 'avion', 'barco', 'tractor', 'contenedor', 'frio', 'gota', 'sol', 'planta', 'balanza', 'canasto'];
export function limpiarAjustes(a) {
  const x = a && typeof a === 'object' && !Array.isArray(a) ? a : {};
  const entrada = Array.isArray(x.variables) ? x.variables : [];
  if (entrada.length > MAX_VARIABLES) throw falla(400, `Un tablero admite hasta ${MAX_VARIABLES} variables.`);
  const vistos = new Set();
  const variables = entrada.map((v) => {
    if (!v || typeof v.nombre !== 'string' || !NOMBRE_VARIABLE.test(v.nombre) || v.nombre.startsWith('__')) {
      throw falla(400, 'El nombre de una variable solo puede tener minúsculas, números y «_», y no empezar con número.');
    }
    if (vistos.has(v.nombre)) throw falla(400, `La variable «${v.nombre}» está repetida.`);
    vistos.add(v.nombre);
    const tipo = v.tipo === 'lista' ? 'lista' : 'consulta';
    return {
      nombre: v.nombre,
      etiqueta: texto(v.etiqueta, 40) || v.nombre,
      tipo,
      origen_id: tipo === 'consulta' && Number.isInteger(v.origen_id) ? v.origen_id : null,
      consulta: tipo === 'consulta' ? texto(v.consulta, 20000) : '',
      opciones: tipo === 'lista' && Array.isArray(v.opciones) ? [...new Set(v.opciones.map((o) => texto(typeof o === 'number' ? String(o) : o, 100)).filter(Boolean))].slice(0, 200) : [],
      multiple: v.multiple === true,
      defecto: Array.isArray(v.defecto) ? v.defecto.filter((d) => typeof d === 'string').slice(0, 50) : 'todos',
    };
  });
  return { rejilla: 2, filtros_completo: x.filtros_completo === true, rango: Object.hasOwn(RANGOS, x.rango) ? x.rango : RANGO_INICIAL, variables, actualizar_min: ACTUALIZACIONES.includes(x.actualizar_min) ? x.actualizar_min : 1, grupo: texto(x.grupo, 40),
    color: COLORES_PANEL.includes(x.color) ? x.color : '', icono: ICONOS_PANEL.includes(x.icono) ? x.icono : '',
    etiquetas: Array.isArray(x.etiquetas) ? [...new Set(x.etiquetas.map((e) => texto(e, 20)).filter(Boolean))].slice(0, 5) : [] };
}

export async function crear({ nombre, descripcion }, usuarioId, q = db) {
  const n = texto(nombre, 80);
  if (!n) throw falla(400, 'Escribe un nombre para el panel.');
  return (await q.una("insert into paneles (nombre, descripcion, creado_por, visibilidad) values ($1, $2, $3, 'privado') returning id",
    [n, texto(descripcion, 300), usuarioId])).id;
}

// Devuelve la versión nueva, o lanza 409 si el panel cambió desde la versión recibida.
export async function guardar(id, { nombre, descripcion, widgets, pestanas: pestanasEntrada, ajustes: ajustesEntrada, version }, q = db) {
  const n = texto(nombre, 80);
  if (!n) throw falla(400, 'Escribe un nombre para el panel.');
  if (!Number.isInteger(version) || version < 0 || version > 2147483646) throw falla(400, 'Falta la versión del panel.');
  // Un cliente que no envía pestañas (API, versión antigua) conserva las que el panel ya tiene.
  const previas = pestanasEntrada === undefined ? JSON.parse((await q.una('select pestanas from paneles where id = $1', [aId(id)]))?.pestanas || '[]') : null;
  const pestanas = limpiarPestanas(previas?.length ? previas : pestanasEntrada);
  // Sin «ajustes» (cliente antiguo) se conservan los que ya tiene el panel.
  // La frecuencia de actualización solo se cambia en la configuración del tablero (propietario o administrador), nunca al editar.
  const actuales = (await obtener(id, q)).ajustes;
  const ajustes = ajustesEntrada === undefined ? actuales : { ...limpiarAjustes(ajustesEntrada), actualizar_min: actuales.actualizar_min, filtros_completo: actuales.filtros_completo, grupo: actuales.grupo, color: actuales.color, icono: actuales.icono, etiquetas: actuales.etiquetas };
  const r = await q.ejecutar(`update paneles set nombre = $1, descripcion = $2, widgets = $3, pestanas = $4, ajustes = $5, version = version + 1, modificado = ahora_utc()
    where id = $6 and version = $7`, [n, texto(descripcion, 300), JSON.stringify(limpiarWidgets(widgets, pestanas)), JSON.stringify(pestanas), JSON.stringify(ajustes), aId(id), version]);
  if (!r.cambios) {
    await obtener(id, q); // 404 si ya no existe
    throw falla(409, 'El panel cambió en otro equipo. Recarga la página.');
  }
  return version + 1;
}

// Lo que muestra la configuración de un tablero: con quién se comparte y sus datos generales.
export async function acceso(id) {
  const f = await db.una('select p.*, u.usuario as propietario from paneles p left join usuarios u on u.id = p.creado_por where p.id = $1', [aId(id)]);
  if (!f) throw falla(404, 'El panel no existe.');
  const p = aPanel(f);
  const usuarios = await db.todas(`select a.usuario_id, u.usuario, u.rol, a.nivel from paneles_acceso a join usuarios u on u.id = a.usuario_id
    where a.panel_id = $1 and u.activo = 1 order by lower(u.usuario), a.usuario_id`, [aId(id)]);
  return {
    visibilidad: f.visibilidad, propietario_id: f.creado_por, propietario: f.propietario || '', usuarios,
    nombre: f.nombre, descripcion: f.descripcion, creado: f.creado, modificado: f.modificado,
    n_widgets: p.widgets.length, n_pestanas: p.pestanas.length, n_variables: p.ajustes.variables.length, actualizar_min: p.ajustes.actualizar_min, grupo: p.ajustes.grupo, color: p.ajustes.color, icono: p.ajustes.icono, etiquetas: p.ajustes.etiquetas,
  };
}

// Nombre y descripción del tablero sin pasar por el editor. No cambia la versión: no interrumpe a quien lo esté editando.
// Devuelve un texto corto con lo que cambió, para la auditoría.
export async function configurar(id, { nombre, descripcion, actualizar_min, grupo, color, icono, etiquetas, filtros_completo } = {}) {
  const actual = await db.una('select nombre, descripcion, ajustes from paneles where id = $1', [aId(id)]);
  if (!actual) throw falla(404, 'El panel no existe.');
  if (nombre !== undefined && typeof nombre !== 'string') throw falla(400, 'El nombre no es válido.');
  if (descripcion !== undefined && typeof descripcion !== 'string') throw falla(400, 'La descripción no es válida.');
  const n = nombre === undefined ? actual.nombre : texto(nombre, 80);
  if (!n) throw falla(400, 'Escribe un nombre para el panel.');
  const d = descripcion === undefined ? actual.descripcion : texto(descripcion, 300);
  const ajustes = leerAjustes(actual.ajustes);
  if (actualizar_min !== undefined && !ACTUALIZACIONES.includes(actualizar_min)) throw falla(400, 'La frecuencia de actualización no es válida.');
  if (grupo !== undefined && typeof grupo !== 'string') throw falla(400, 'El grupo no es válido.');
  const m = actualizar_min === undefined ? ajustes.actualizar_min : actualizar_min;
  const g = grupo === undefined ? ajustes.grupo : texto(grupo, 40);
  const lim = limpiarAjustes({ color, icono, etiquetas });
  const c = color === undefined ? ajustes.color : lim.color;
  const ic = icono === undefined ? ajustes.icono : lim.icono;
  const et = etiquetas === undefined ? ajustes.etiquetas : lim.etiquetas;
  const fc = filtros_completo === undefined ? ajustes.filtros_completo === true : filtros_completo === true;
  const mismoAspecto = c === ajustes.color && ic === ajustes.icono && JSON.stringify(et) === JSON.stringify(ajustes.etiquetas);
  if (n === actual.nombre && d === actual.descripcion && m === ajustes.actualizar_min && g === ajustes.grupo && fc === (ajustes.filtros_completo === true) && mismoAspecto) return 'sin cambios';
  await db.ejecutar('update paneles set nombre = $1, descripcion = $2, ajustes = $3, modificado = ahora_utc() where id = $4', [n, d, JSON.stringify({ ...ajustes, actualizar_min: m, filtros_completo: fc, grupo: g, color: c, icono: ic, etiquetas: et }), aId(id)]);
  return [n !== actual.nombre && 'nombre', d !== actual.descripcion && 'descripción', !mismoAspecto && 'aspecto', g !== ajustes.grupo && `grupo «${g || 'ninguno'}»`, m !== ajustes.actualizar_min && `actualización ${m ? `cada ${m} min` : 'manual'}`].filter(Boolean).join(' y ');
}

// Reemplaza la visibilidad y la lista de personas con acceso. Devuelve un texto corto para la auditoría.
export async function compartir(id, { visibilidad, usuarios }) {
  const f = await db.una('select creado_por from paneles where id = $1', [aId(id)]);
  if (!f) throw falla(404, 'El panel no existe.');
  if (!VISIBILIDADES.includes(visibilidad)) throw falla(400, 'Elige quién puede ver el tablero.');
  if (!Array.isArray(usuarios) || usuarios.length > 200) throw falla(400, 'La lista de personas no es válida.');
  const vistos = new Set();
  const validas = [];
  for (const e of usuarios) {
    const uid = Number(e?.usuario_id);
    const u = Number.isInteger(uid) && uid >= 1 && uid <= 2147483647 && await db.una('select id, usuario, rol, activo from usuarios where id = $1', [uid]);
    if (!u || !u.activo) throw falla(400, 'Una de las personas elegidas no existe o está desactivada.');
    if (vistos.has(uid)) throw falla(400, 'Una persona está repetida.');
    vistos.add(uid);
    if (!['ver', 'editar'].includes(e.nivel)) throw falla(400, 'Elige si cada persona puede ver o editar.');
    if (e.nivel === 'editar' && u.rol === 'lector') throw falla(400, `«${u.usuario}» tiene un usuario de solo lectura: no puede editar tableros.`);
    validas.push({ uid, nivel: e.nivel, usuario: u.usuario });
  }
  const filas = validas.filter((x) => x.uid !== f.creado_por);
  await transaccion(async (tx) => {
    await tx.ejecutar('update paneles set visibilidad = $1 where id = $2', [visibilidad, aId(id)]);
    await tx.ejecutar('delete from paneles_acceso where panel_id = $1 and usuario_id in (select id from usuarios where activo = 1)', [aId(id)]);
    for (const x of filas) await tx.ejecutar('insert into paneles_acceso (panel_id, usuario_id, nivel) values ($1, $2, $3)', [aId(id), x.uid, x.nivel]);
  });
  return `${visibilidad}; ${filas.map((x) => `${x.usuario}:${x.nivel}`).join(', ') || 'sin personas'}`;
}

export async function eliminar(id) {
  if (!(await db.ejecutar('delete from paneles where id = $1', [aId(id)])).cambios) throw falla(404, 'El panel no existe.');
}

// Opciones de una variable: la primera columna de su consulta (sin repetidos ni valores raros) o su lista fija.
async function opcionesDe(v, cadaMin = 1) {
  if (v.tipo === 'lista') return { opciones: v.opciones.filter(valorSeguro) };
  if (!v.origen_id || !v.consulta) return { opciones: [], error: 'La variable no tiene origen o consulta.' };
  try {
    const r = await ejecutarConsulta(v.origen_id, v.consulta, { cadaMin });
    const col = r.columnas[0]?.nombre;
    const vistos = new Set();
    const opciones = [];
    for (const f of r.filas) {
      const o = f[col];
      if (o === null || o === undefined || typeof o === 'object' || vistos.has(String(o)) || !valorSeguro(typeof o === 'boolean' ? String(o) : o)) continue;
      vistos.add(String(o));
      opciones.push(typeof o === 'boolean' ? String(o) : o);
      if (opciones.length >= MAX_OPCIONES) break;
    }
    opciones.sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'es', { numeric: true })));
    return { opciones };
  } catch (err) {
    return { opciones: [], error: err.status ? err.message : 'No se pudieron leer las opciones.' };
  }
}

// Opciones y valores elegidos de cada variable. «validar»: solo se aceptan valores que sean opciones
// (así un visitante nunca mete texto propio en una consulta). Sin validar (vista previa del editor), se usan tal cual.
async function resolverContexto(ajustes, pedido, { publico = false, validar = true } = {}) {
  const rango = resolverRango(publico ? {} : pedido, ajustes.rango);
  const info = await Promise.all(ajustes.variables.map(async (v) => ({ v, ...(await opcionesDe(v, ajustes.actualizar_min)) })));
  const vars = {};
  for (const { v, opciones } of info) {
    const pedidos = publico ? undefined : pedido?.vars?.[v.nombre];
    let elegidos;
    if (Array.isArray(pedidos) && pedidos.length) {
      if (pedidos.length > MAX_OPCIONES) throw falla(400, `Demasiados valores para «${v.etiqueta}».`);
      const porTexto = new Map(opciones.map((o) => [String(o), o]));
      elegidos = pedidos.map((p) => {
        if (typeof p !== 'string' && typeof p !== 'number') throw falla(400, `Valor no válido para «${v.etiqueta}».`);
        if (!validar) return p;
        if (!porTexto.has(String(p))) throw falla(400, `«${p}» no es una opción de «${v.etiqueta}».`);
        return porTexto.get(String(p));
      });
      if (!v.multiple) elegidos = elegidos.slice(0, 1);
    } else if (Array.isArray(v.defecto)) {
      const porTexto = new Map(opciones.map((o) => [String(o), o]));
      elegidos = v.defecto.filter((d) => porTexto.has(d)).map((d) => porTexto.get(d));
      if (!elegidos.length) elegidos = opciones;
    } else {
      elegidos = opciones;
    }
    vars[v.nombre] = elegidos;
  }
  return { rango, vars, info };
}

// Variables con sus opciones, para dibujar la barra de filtros. «ajustes» sin guardar solo lo usa el editor.
export async function variablesDe(ajustes) {
  const limpios = limpiarAjustes(ajustes);
  const info = await Promise.all(limpios.variables.map(async (v) => ({ v, ...(await opcionesDe(v, limpios.actualizar_min)) })));
  return info.map(({ v, opciones, error }) => ({
    nombre: v.nombre, etiqueta: v.etiqueta, multiple: v.multiple, defecto: v.defecto, opciones, ...(error ? { error } : {}),
  }));
}
export const variables = async (id) => variablesDe((await obtener(id)).ajustes);

// Datos de todos los widgets del panel en una sola respuesta. Una consulta repetida se lee una vez.
// «contexto»: { rango | desde y hasta, vars: { nombre: [valores] } } elegido por quien mira.
// Con «publico», se usan solo los valores por defecto y los mensajes de error no revelan nada del origen.
export async function datos(id, { publico = false, contexto: pedido } = {}) {
  const panel = await obtener(id);
  const ctx = await resolverContexto(panel.ajustes, pedido, { publico });
  let minuto = 0;
  let proxima = 0;
  const periodo = panel.ajustes.actualizar_min * 60000;
  const salida = {};
  await Promise.all(panel.widgets.map(async (w) => {
    const sinDatos = 'No se pudieron leer los datos.';
    if (SIN_CONSULTA.includes(w.tipo)) { salida[w.id] = { ok: true, columnas: [], filas: [] }; return; }
    if (!w.origen_id || !w.consulta) { salida[w.id] = { ok: false, error: publico ? sinDatos : 'El widget no tiene origen o consulta.' }; return; }
    try {
      const texto = resolver(w.consulta, (await conexion(w.origen_id)).tipo, ctx);
      const r = await ejecutarConsulta(w.origen_id, texto, { cadaMin: panel.ajustes.actualizar_min });
      minuto = Math.max(minuto, r.minuto);
      proxima = proxima ? Math.min(proxima, r.proxima) : r.proxima;
      salida[w.id] = { ok: true, columnas: r.columnas, filas: r.filas, truncado: r.truncado };
    } catch (err) {
      salida[w.id] = { ok: false, error: err.status && !publico ? err.message : sinDatos };
    }
  }));
  const { desde, hasta, clave, etiqueta } = ctx.rango;
  // «proxima»: cuándo el servidor volverá a leer (todas las personas ven lo mismo hasta entonces).
  return { minuto: minuto || Date.now(), proxima: proxima || (Math.floor(Date.now() / periodo) + 1) * periodo, rango: { desde, hasta, clave, etiqueta }, widgets: salida };
}

// Prueba de una consulta desde el editor, con el rango y las variables que se están viendo (aunque no estén guardadas).
export async function probarConsulta(origenId, consulta, ajustes, pedido, limite = 100) {
  const ctx = await resolverContexto(limpiarAjustes(ajustes), pedido, { validar: false });
  return ejecutarConsulta(origenId, resolver(String(consulta ?? ''), (await conexion(origenId)).tipo, ctx), { limite: Math.min(Math.max(Math.floor(Number(limite)) || 100, 100), 1000), cache: false });
}
