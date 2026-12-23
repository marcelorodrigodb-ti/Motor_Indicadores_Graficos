import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

// Diálogos propios en lugar de los del navegador (confirm, prompt, alert) y avisos propios para los campos
// obligatorios (en lugar del globo de validación del navegador). Se usan como funciones que devuelven una promesa:
//   if (!(await confirmar({ mensaje: '¿Eliminar?', peligro: true }))) return;
//   const nombre = await pedirTexto({ titulo: 'Nombre', valor: 'abc' });   // null si se cancela

let cola = [];
let contador = 0;
const escuchas = new Set();
const emitir = () => escuchas.forEach((f) => f());
const suscribir = (f) => { escuchas.add(f); return () => escuchas.delete(f); };
const foto = () => cola;

function abrir(datos) {
  return new Promise((resolver) => {
    cola = [...cola, { ...datos, resolver, id: ++contador }];
    emitir();
  });
}
const normal = (o) => (typeof o === 'string' ? { mensaje: o } : o || {});

export const confirmar = (o) => abrir({ tipo: 'confirmar', ...normal(o) });
export const pedirTexto = (o) => abrir({ tipo: 'texto', ...normal(o) });
export const avisar = (o) => abrir({ tipo: 'aviso', ...normal(o) });

function Dialogo({ d, cerrar }) {
  const [texto, setTexto] = useState(d.valor ?? '');
  const caja = useRef(null);
  const previo = useRef(document.activeElement);
  const titulo = d.titulo || (d.tipo === 'aviso' ? 'Aviso' : d.tipo === 'texto' ? 'Escribe un valor' : 'Confirma la acción');
  const okTexto = d.textoOk || (d.tipo === 'aviso' ? 'Entendido' : d.tipo === 'texto' ? 'Aceptar' : d.peligro ? 'Eliminar' : 'Continuar');

  useEffect(() => {
    const el = caja.current;
    // El foco va al campo, o al botón seguro (Cancelar) cuando la acción es destructiva.
    const objetivo = d.tipo === 'texto' ? el.querySelector('input') : (d.peligro && d.tipo === 'confirmar') ? el.querySelector('[data-cancelar]') : el.querySelector('[data-ok]');
    objetivo?.focus();
    if (d.tipo === 'texto') objetivo?.select();
    return () => { previo.current?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cancelar = () => cerrar(d.tipo === 'texto' ? null : d.tipo === 'aviso' ? undefined : false);
  const aceptar = () => cerrar(d.tipo === 'texto' ? texto : d.tipo === 'aviso' ? undefined : true);

  function tecla(e) {
    if (e.key === 'Escape') { e.stopPropagation(); cancelar(); return; }
    if (e.key !== 'Tab') return;
    const foco = [...caja.current.querySelectorAll('button, input, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled);
    if (!foco.length) return;
    const primero = foco[0];
    const ultimo = foco[foco.length - 1];
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  }

  return (
    <div className="modal-fondo dialogo-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget && d.tipo !== 'confirmar') cancelar(); }}>
      <form ref={caja} className="modal dialogo" role={d.tipo === 'confirmar' || d.tipo === 'aviso' ? 'alertdialog' : 'dialog'} aria-modal="true"
        aria-labelledby={`dlg-t-${d.id}`} aria-describedby={d.mensaje ? `dlg-m-${d.id}` : undefined} onKeyDown={tecla}
        onSubmit={(e) => { e.preventDefault(); aceptar(); }}>
        <div className={`dialogo-icono${d.peligro ? ' peligro' : ''}`} aria-hidden="true">{d.peligro ? '!' : d.tipo === 'texto' ? '✎' : d.tipo === 'aviso' ? 'i' : '?'}</div>
        <div className="dialogo-cuerpo">
          <h2 id={`dlg-t-${d.id}`}>{titulo}</h2>
          {d.mensaje && <p id={`dlg-m-${d.id}`} className="dialogo-mensaje">{d.mensaje}</p>}
          {d.tipo === 'texto' && (
            <label className="dialogo-campo">
              {d.etiqueta && <span>{d.etiqueta}</span>}
              <input value={texto} onChange={(e) => setTexto(e.target.value)} readOnly={d.soloLectura} maxLength={d.max || 200} placeholder={d.placeholder} aria-label={d.etiqueta || titulo} />
            </label>
          )}
        </div>
        <div className="modal-pie dialogo-pie">
          {d.tipo !== 'aviso' && <button type="button" data-cancelar className="btn btn-secundario" onClick={cancelar}>{d.textoCancelar || 'Cancelar'}</button>}
          <button type="submit" data-ok className={`btn ${d.peligro ? 'btn-peligro' : 'btn-primario'}`} disabled={d.tipo === 'texto' && !d.soloLectura && !d.vacioOk && !texto.trim()}>{okTexto}</button>
        </div>
      </form>
    </div>
  );
}

// Aviso propio cuando un campo obligatorio está vacío o no es válido (reemplaza el globo del navegador).
function AvisoCampo() {
  const [aviso, setAviso] = useState(null);
  useEffect(() => {
    let temporizador;
    let ultimo = 0;
    const alInvalido = (e) => {
      e.preventDefault(); // sin globo del navegador
      const el = e.target;
      const anclaje = el.classList?.contains('selector-oculto') ? el.parentElement.querySelector('button') : el;
      // Un envío puede marcar varios campos a la vez: solo se avisa del primero.
      if (Date.now() - ultimo > 100) {
        ultimo = Date.now();
        (anclaje.querySelector?.('button') || anclaje).focus?.({ preventScroll: false });
        anclaje.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
        const r = anclaje.getBoundingClientRect();
        const mensaje = el.validity?.valueMissing ? 'Completa este campo.' : el.validity?.typeMismatch ? 'El valor no tiene el formato correcto.'
          : el.validity?.tooShort ? `Escribe al menos ${el.minLength} caracteres.` : el.validity?.rangeUnderflow ? `El valor mínimo es ${el.min}.` : el.validity?.rangeOverflow ? `El valor máximo es ${el.max}.`
          : el.validity?.patternMismatch ? (el.title || 'El valor no tiene el formato pedido.') : (el.validationMessage || 'Revisa este campo.');
        setAviso({ x: Math.max(8, Math.min(r.left, window.innerWidth - 280)), y: r.bottom + 8, mensaje });
        clearTimeout(temporizador);
        temporizador = setTimeout(() => setAviso(null), 4000);
      }
    };
    const cerrar = () => setAviso(null);
    document.addEventListener('invalid', alInvalido, true);
    document.addEventListener('input', cerrar, true);
    document.addEventListener('mousedown', cerrar, true);
    return () => { document.removeEventListener('invalid', alInvalido, true); document.removeEventListener('input', cerrar, true); document.removeEventListener('mousedown', cerrar, true); clearTimeout(temporizador); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!aviso) return null;
  return <div className="aviso-campo" role="alert" style={{ left: aviso.x, top: aviso.y }}>{aviso.mensaje}</div>;
}

// Globos de ayuda propios: el texto de «title» se muestra con nuestro estilo en lugar del cuadro del navegador.
function Ayudas() {
  const [globo, setGlobo] = useState(null);
  useEffect(() => {
    let el = null;
    let espera;
    const devolver = () => { clearTimeout(espera); if (el?.dataset.ayuda !== undefined) { el.setAttribute('title', el.dataset.ayuda); delete el.dataset.ayuda; } el = null; setGlobo(null); };
    const entra = (e) => {
      const t = e.target.closest?.('[title]');
      if (!t || t === el) return;
      devolver();
      const texto = t.getAttribute('title');
      if (!texto) return;
      el = t;
      t.dataset.ayuda = texto;
      t.removeAttribute('title');
      espera = setTimeout(() => {
        const r = t.getBoundingClientRect();
        if (t.closest('.lateral')) { setGlobo({ texto, derecha: true, x: r.right + 10, y: r.top + r.height / 2 }); return; } // menú lateral: el nombre sale hacia la derecha
        setGlobo({ texto, x: Math.max(8, Math.min(r.left + r.width / 2, window.innerWidth - 8)), arriba: r.top > 70, y: r.top > 70 ? r.top - 8 : r.bottom + 8 });
      }, 400);
    };
    const sale = (e) => { if (el && !el.contains(e.relatedTarget)) devolver(); };
    document.addEventListener('mouseover', entra, true);
    document.addEventListener('mouseout', sale, true);
    document.addEventListener('mousedown', devolver, true);
    document.addEventListener('keydown', devolver, true);
    window.addEventListener('scroll', devolver, true);
    return () => { devolver(); document.removeEventListener('mouseover', entra, true); document.removeEventListener('mouseout', sale, true); document.removeEventListener('mousedown', devolver, true); document.removeEventListener('keydown', devolver, true); window.removeEventListener('scroll', devolver, true); };
  }, []);
  if (!globo) return null;
  return <div className={`globo-ayuda${globo.arriba ? ' arriba' : ''}${globo.derecha ? ' derecha' : ''}`} role="tooltip" style={{ left: globo.x, top: globo.y }}>{globo.texto}</div>;
}

export default function Dialogos() {
  const lista = useSyncExternalStore(suscribir, foto);
  const d = lista[0];
  const cerrar = (valor) => {
    cola = cola.slice(1);
    emitir();
    d.resolver(valor);
  };
  return (
    <>
      {d && <Dialogo key={d.id} d={d} cerrar={cerrar} />}
      <AvisoCampo />
      <Ayudas />
    </>
  );
}
