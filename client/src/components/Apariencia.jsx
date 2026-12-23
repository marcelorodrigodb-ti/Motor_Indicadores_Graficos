import { useTema } from '../lib/tema.js';
import { ESTILOS, ACENTOS, FONDOS, FUENTES, ESCALAS, DENSIDADES, PALETAS_GRAFICO, useApariencia, cambiarApariencia, restablecerApariencia } from '../lib/apariencia.js';

// Colores, fuentes y tamaños de la interfaz. Se guardan en este navegador.
export default function Apariencia({ onCerrar }) {
  const a = useApariencia();
  const [tema, alternarTema] = useTema();
  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal modal-apariencia" role="dialog" aria-label="Apariencia">
        <div className="apariencia-cabecera">
          <h2>Apariencia</h2>
          <button className="icono" onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>
        <p className="ayuda">Los cambios se aplican al instante y se guardan en este navegador.</p>

        <section className="ap-seccion">
          <h3>Tema</h3>
          <div className="segmentado">
            <button type="button" className={tema === 'oscuro' ? 'activo' : ''} onClick={() => tema !== 'oscuro' && alternarTema()}>☾ Oscuro</button>
            <button type="button" className={tema === 'claro' ? 'activo' : ''} onClick={() => tema !== 'claro' && alternarTema()}>☀ Claro</button>
          </div>
        </section>

        <section className="ap-seccion">
          <h3>Estilo de las tarjetas</h3>
          <div className="segmentado">
            {ESTILOS.map((e) => <button key={e.valor} type="button" className={(a.estilo || 'moderno') === e.valor ? 'activo' : ''} onClick={() => cambiarApariencia({ estilo: e.valor })} title={e.detalle}>{e.etiqueta}</button>)}
          </div>
          <p className="ayuda">«Corporativo» se ve mejor con el tema claro, como en las pantallas de sala.</p>
        </section>

        <section className="ap-seccion">
          <h3>Fondo del tema oscuro</h3>
          <div className="ap-fondos">
            {FONDOS.map((f) => (
              <button key={f.valor} type="button" disabled={tema === 'claro'} className={`ap-fondo${a.fondo === f.valor ? ' activo' : ''}`} onClick={() => cambiarApariencia({ fondo: f.valor })} aria-pressed={a.fondo === f.valor}>
                <span className="ap-fondo-muestra" style={{ background: f.muestra[0] }} aria-hidden="true">
                  <i style={{ background: f.muestra[1] }} /><i style={{ background: f.muestra[1] }} /><i style={{ background: f.muestra[2] }} />
                </span>
                {f.etiqueta}
                <small>{f.detalle}</small>
              </button>
            ))}
          </div>
          {tema === 'claro' && <p className="ayuda">Se aplica cuando uses el tema oscuro.</p>}
        </section>

        <section className="ap-seccion">
          <h3>Color de acento</h3>
          <div className="ap-acentos">
            {ACENTOS.map((x) => (
              <button key={x.valor} type="button" className={`ap-acento${a.acento === x.valor ? ' activo' : ''}`} style={{ '--c': x.color }} onClick={() => cambiarApariencia({ acento: x.valor })} aria-label={x.etiqueta} aria-pressed={a.acento === x.valor} title={x.etiqueta} />
            ))}
          </div>
        </section>

        <section className="ap-seccion">
          <h3>Colores de los gráficos</h3>
          <div className="ap-paletas">
            {PALETAS_GRAFICO.map((p) => (
              <button key={p.valor} type="button" className={`ap-paleta${a.paleta === p.valor ? ' activo' : ''}`} onClick={() => cambiarApariencia({ paleta: p.valor })} aria-pressed={a.paleta === p.valor}>
                <span className="ap-muestras">{p[tema === 'claro' ? 'claro' : 'oscuro'].slice(0, 6).map((c) => <i key={c} style={{ background: c }} />)}</span>
                <span>{p.etiqueta}</span>
              </button>
            ))}
          </div>
          <p className="ayuda">Cada widget puede usar su propia paleta desde el editor.</p>
        </section>

        <section className="ap-seccion">
          <h3>Fuente</h3>
          <div className="ap-fuentes">
            {FUENTES.map((f) => (
              <button key={f.valor} type="button" className={`ap-fuente${a.fuente === f.valor ? ' activo' : ''}`} style={{ fontFamily: f.pila }} onClick={() => cambiarApariencia({ fuente: f.valor })} aria-pressed={a.fuente === f.valor}>
                <strong>{f.etiqueta}</strong>
                <span>Producción 1.043 kg · 72%</span>
              </button>
            ))}
          </div>
        </section>

        <div className="ap-fila">
          <section className="ap-seccion">
            <h3>Tamaño de letra</h3>
            <div className="segmentado">
              {ESCALAS.map((e) => <button key={e.valor} type="button" className={a.escala === e.valor ? 'activo' : ''} onClick={() => cambiarApariencia({ escala: e.valor })}>{e.etiqueta}</button>)}
            </div>
          </section>
          <section className="ap-seccion">
            <h3>Densidad</h3>
            <div className="segmentado">
              {DENSIDADES.map((e) => <button key={e.valor} type="button" className={a.densidad === e.valor ? 'activo' : ''} onClick={() => cambiarApariencia({ densidad: e.valor })}>{e.etiqueta}</button>)}
            </div>
          </section>
        </div>

        <div className="modal-pie">
          <button type="button" className="btn btn-secundario" onClick={restablecerApariencia}>Restablecer</button>
          <button type="button" className="btn btn-primario" onClick={onCerrar}>Listo</button>
        </div>
      </div>
    </div>
  );
}
