import { Fragment, useLayoutEffect, useRef } from 'react';

// Markdown sencillo y seguro (sin HTML): # títulos, **negrita**, *cursiva*, `código`, [texto](https://…), listas con «-» y 1., citas con «>» y líneas «---».
function enLinea(texto, clave) {
  const partes = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let ultimo = 0; let m; let i = 0;
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index));
    const t = m[0];
    const k = `${clave}-${i++}`;
    if (t.startsWith('**')) partes.push(<strong key={k}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`')) partes.push(<code key={k}>{t.slice(1, -1)}</code>);
    else if (t.startsWith('[')) {
      const [, nombre, url] = /^\[([^\]]+)\]\((.+)\)$/.exec(t);
      partes.push(<a key={k} href={url} target="_blank" rel="noopener noreferrer">{nombre}</a>);
    } else partes.push(<em key={k}>{t.slice(1, -1)}</em>);
    ultimo = m.index + t.length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}

// Tamaño de letra como fracción del mayor tamaño que cabe en el widget (1 = llena el espacio). Sin elegir (Automático) se llena el widget.
const FRACCION = { minima: 0.22, chica: 0.32, normal: 0.45, grande: 0.6, enorme: 0.8, gigante: 1 };

export default function Texto({ contenido, tam = 'auto' }) {
  const caja = useRef(null);
  const fr = FRACCION[tam] ?? 1;
  // Busca el mayor tamaño de letra con el que todo el texto cabe en el widget y aplica la fracción elegida.
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return undefined;
    const ajustar = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      let bajo = 8; let alto = 400;
      for (let i = 0; i < 11; i++) {
        const medio = (bajo + alto) / 2;
        el.style.fontSize = `${medio}px`;
        if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) alto = medio; else bajo = medio;
      }
      el.style.fontSize = `${Math.max(9, bajo * fr)}px`;
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(el);
    return () => ro.disconnect();
  }, [contenido, fr]);
  const lineas = String(contenido || '').split('\n');
  const bloques = [];
  let lista = null;
  const cerrar = () => { if (lista) { bloques.push(lista); lista = null; } };
  lineas.forEach((l, n) => {
    const t = l.trimEnd();
    let m;
    if ((m = /^(#{1,3})\s+(.*)$/.exec(t))) { cerrar(); const H = `h${m[1].length + 1}`; bloques.push({ tipo: H, texto: m[2], n }); return; }
    if ((m = /^\s*[-*]\s+(.*)$/.exec(t))) { if (lista?.tipo !== 'ul') { cerrar(); lista = { tipo: 'ul', items: [], n }; } lista.items.push(m[1]); return; }
    if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(t))) { if (lista?.tipo !== 'ol') { cerrar(); lista = { tipo: 'ol', items: [], n }; } lista.items.push(m[1]); return; }
    cerrar();
    if (/^\s*(---|___)\s*$/.test(t)) bloques.push({ tipo: 'hr', n });
    else if ((m = /^>\s?(.*)$/.exec(t))) bloques.push({ tipo: 'blockquote', texto: m[1], n });
    else if (t.trim()) bloques.push({ tipo: 'p', texto: t, n });
  });
  cerrar();
  return (
    <div ref={caja} className="texto-widget">
      {bloques.map((b) => {
        if (b.tipo === 'hr') return <hr key={b.n} />;
        if (b.tipo === 'ul' || b.tipo === 'ol') {
          const L = b.tipo;
          return <L key={b.n}>{b.items.map((it, i) => <li key={i}>{enLinea(it, `${b.n}-${i}`)}</li>)}</L>;
        }
        const E = b.tipo;
        return <E key={b.n}>{enLinea(b.texto, b.n)}</E>;
      })}
      {!bloques.length && <Fragment><span className="ayuda">Texto vacío.</span></Fragment>}
    </div>
  );
}
