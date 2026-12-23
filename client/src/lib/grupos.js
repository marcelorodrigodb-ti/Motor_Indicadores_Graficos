// Gráficos por pestañas: los widgets que comparten el mismo «Grupo de pestañas» se muestran juntos en una sola tarjeta,
// con una pestaña por widget. Al editar siguen separados (se mueven y editan uno a uno).
// Basta un widget con grupo para que se vea con su pestaña (así se puede dejar un solo gráfico en una pestaña).
// El grupo toma el lugar y el tamaño del primero (por posición); cada pestaña usa el título de su widget.
export function agruparPestanas(widgets) {
  const grupos = new Map();
  for (const w of widgets) {
    const g = (w.config?.tarjeta_grupo || '').trim();
    if (!g) continue;
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push(w);
  }
  const orden = (a, b) => (a.pos.y - b.pos.y) || (a.pos.x - b.pos.x);
  const hechos = new Set();
  const salida = [];
  for (const w of [...widgets].sort(orden)) {
    const g = (w.config?.tarjeta_grupo || '').trim();
    const miembros = g ? grupos.get(g) : null;
    if (!miembros) { salida.push(w); continue; }
    if (hechos.has(g)) continue;
    hechos.add(g);
    const ms = [...miembros].sort(orden);
    salida.push({ ...ms[0], id: `grupo:${ms[0].id}`, tipo: 'grupo', titulo: g, config: { ...ms[0].config }, miembros: ms });
  }
  return salida;
}
