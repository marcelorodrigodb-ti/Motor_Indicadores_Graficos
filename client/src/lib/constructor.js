// Constructor de consultas: del modelo elegido en pantalla al SQL de cada motor.
// La consulta que se guarda y se ejecuta es siempre el SQL; el modelo solo sirve para volver a abrir el constructor.

const COMILLAS = { postgres: ['"', '"'], oracle: ['"', '"'], mysql: ['`', '`'], mariadb: ['`', '`'], sqlserver: ['[', ']'] };
export const admiteConstructor = (tipo) => tipo in COMILLAS;

export function citar(tipo, id) {
  const [a, b] = COMILLAS[tipo] || COMILLAS.postgres;
  return `${a}${String(id).split(b).join(b + b)}${b}`;
}

export const OPERADORES = [
  ['=', 'es igual a'], ['!=', 'es distinto de'], ['>', 'mayor que'], ['>=', 'mayor o igual que'], ['<', 'menor que'], ['<=', 'menor o igual que'],
  ['like', 'contiene / como'], ['in', 'está en (lista)'], ['not in', 'no está en (lista)'], ['es nulo', 'está vacío'], ['no es nulo', 'no está vacío'],
];
export const AGREGADOS = [
  ['', 'Sin cálculo'], ['count', 'Contar'], ['count distinct', 'Contar distintos'], ['sum', 'Suma'], ['avg', 'Promedio'], ['min', 'Mínimo'], ['max', 'Máximo'],
];
export const modeloNuevo = () => ({ modo: 'visual', tabla: '', columnas: [], filtros: [], agrupar: [], orden: [], limite: 1000, tiempo: '' });

const MACRO = /^(\$\{[a-z_][a-z0-9_]*\}|\$__[a-z]+)$/;

// Un valor escrito por la persona, como literal SQL. Los números en columnas numéricas van sin comillas; las macros ($__desde, ${var}) se dejan tal cual.
function literal(tipo, valor, colTipo) {
  const v = String(valor ?? '').trim();
  if (MACRO.test(v)) return v;
  if (colTipo === 'numero' && v !== '' && Number.isFinite(Number(v))) return String(Number(v));
  let t = v.replace(/'/g, "''");
  if (tipo === 'mysql' || tipo === 'mariadb') t = t.replace(/\\/g, '\\\\');
  return `${tipo === 'sqlserver' ? 'N' : ''}'${t}'`;
}

const alias = (c) => (c.alias?.trim() || (c.agg ? `${c.agg.replace(' ', '_')}_${c.col === '*' ? 'total' : c.col}` : ''));

export function generarSql(m, tipo, tabla) {
  if (!m?.tabla || !tabla?.referencia) return '';
  const q = (c) => citar(tipo, c);
  const tipoDe = (col) => tabla.columnas.find((c) => c.nombre === col)?.tipo;
  const cols = m.columnas.filter((c) => c.col);
  const hayCalculo = cols.some((c) => c.agg);
  const agrupa = hayCalculo || m.agrupar.length > 0;

  // Con cálculos, las columnas sin cálculo se agrupan solas; las elegidas en «agrupar» van siempre primero.
  const grupos = [...new Set([...m.agrupar, ...(agrupa ? cols.filter((c) => !c.agg).map((c) => c.col) : [])])];
  const lista = [];
  for (const g of m.agrupar) if (!cols.some((c) => !c.agg && c.col === g)) lista.push(q(g));
  for (const c of cols) {
    const nombre = c.col === '*' ? '*' : q(c.col);
    const a = alias(c);
    if (c.agg === 'count distinct') lista.push(`count(distinct ${nombre}) as ${q(a)}`);
    else if (c.agg) lista.push(`${c.agg}(${nombre}) as ${q(a)}`);
    else lista.push(a ? `${nombre} as ${q(a)}` : nombre);
  }
  const salida = lista.length ? lista.join(', ') : '*';

  const donde = [];
  for (const f of m.filtros) {
    if (!f.col) continue;
    const col = q(f.col);
    const ct = tipoDe(f.col);
    if (f.op === 'es nulo') { donde.push(`${col} is null`); continue; }
    if (f.op === 'no es nulo') { donde.push(`${col} is not null`); continue; }
    if (f.variable) {
      const v = `\${${f.variable}}`;
      if (f.op === '=' || f.op === 'in') donde.push(`${col} in (${v})`);
      else if (f.op === '!=' || f.op === 'not in') donde.push(`${col} not in (${v})`);
      else donde.push(`${col} ${f.op} ${v}`);
      continue;
    }
    if (String(f.valor ?? '').trim() === '') continue;
    if (f.op === 'in' || f.op === 'not in') {
      const items = String(f.valor).split(',').map((x) => x.trim()).filter(Boolean).map((x) => literal(tipo, x, ct));
      if (items.length) donde.push(`${col} ${f.op} (${items.join(', ')})`);
    } else donde.push(`${col} ${f.op === 'like' ? 'like' : f.op} ${literal(tipo, f.valor, ct)}`);
  }
  if (m.tiempo) donde.push(`${q(m.tiempo)} >= $__desde and ${q(m.tiempo)} <= $__hasta`);

  const orden = m.orden.filter((o) => o.col).map((o) => `${q(o.col)} ${o.dir === 'desc' ? 'desc' : 'asc'}`);
  const limite = Math.min(Math.max(Number(m.limite) || 1000, 1), 10000);
  const partes = [`select ${tipo === 'sqlserver' ? `top ${limite} ` : ''}${salida}`, `from ${tabla.referencia}`];
  if (donde.length) partes.push(`where ${donde.join('\n  and ')}`);
  if (agrupa && grupos.length) partes.push(`group by ${grupos.map(q).join(', ')}`);
  if (orden.length) partes.push(`order by ${orden.join(', ')}`);
  if (tipo === 'oracle') partes.push(`fetch first ${limite} rows only`);
  else if (tipo !== 'sqlserver') partes.push(`limit ${limite}`);
  return partes.join('\n');
}

// Opciones de un filtro del tablero a partir de un campo de tabla: sus valores distintos.
export function sqlOpciones(tipo, referencia, col) {
  const c = citar(tipo, col);
  if (tipo === 'sqlserver') return `select distinct top 500 ${c}\nfrom ${referencia}\nwhere ${c} is not null\norder by 1`;
  if (tipo === 'oracle') return `select distinct ${c}\nfrom ${referencia}\nwhere ${c} is not null\norder by 1\nfetch first 500 rows only`;
  return `select distinct ${c}\nfrom ${referencia}\nwhere ${c} is not null\norder by 1\nlimit 500`;
}

// Nombre de variable válido (minúsculas, números y «_») a partir del nombre de un campo.
export function nombreVariable(col, usados = []) {
  let base = String(col).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 26) || 'filtro';
  if (!/^[a-z_]/.test(base)) base = `v_${base}`;
  let n = base; let i = 2;
  while (usados.includes(n)) { n = `${base}_${i}`; i += 1; }
  return n;
}
