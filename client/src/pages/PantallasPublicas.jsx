import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get } from '../lib/api.js';
import { useTema } from '../lib/tema.js';
import Marca from '../components/Marca.jsx';
import Reloj from '../components/Reloj.jsx';

const Icono = ({ children, tam = 18 }) => <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const Flecha = () => <Icono><path d="M5 12h14M13 6l6 6-6 6" /></Icono>;
const Candado = ({ tam = 14 }) => <Icono tam={tam}><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 018 0v2.5" /></Icono>;
const Pantalla = () => <Icono tam={30}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4M10 8.5l4 2-4 2z" /></Icono>;

// Permite partir los nombres largos sin espacios (Visualizacion_linea_proceso) después de cada guion.
const conSaltos = (nombre) => nombre.split(/(?<=[_-])/).flatMap((t, i) => (i ? [<wbr key={i} />, t] : [t]));

const cadaCuanto = (s) => (s % 60 === 0 ? `${s / 60} min` : `${s} s`);

function Carta({ p, i }) {
  const n = p.n_paneles;
  return (
    <Link to={`/p/${p.token}`} className="pub-carta" style={{ '--i': i }}>
      <div className="pub-carta-vista" aria-hidden="true">
        <span className="pub-carta-icono">{p.protegida ? <Candado tam={26} /> : <Pantalla />}</span>
        <span className="pub-carta-estado"><i /> {p.protegida ? 'Protegida' : 'En vivo'}</span>
        <span className="pub-carta-marca"><Marca tam={74} /></span>
      </div>
      <div className="pub-carta-pie">
        <span className="pub-carta-nombre">{conSaltos(p.nombre)}</span>
        <span className="pub-carta-meta">
          {p.protegida
            ? <span className="pub-carta-etq"><Candado /> Con contraseña</span>
            : <>
              <span>{n} {n === 1 ? 'panel' : 'paneles'}</span>
              {n > 1 && <><span className="punto-sep" aria-hidden="true">•</span><span>cada {cadaCuanto(p.segundos)}</span></>}
            </>}
        </span>
      </div>
      <span className="pub-carta-ir"><span>Abrir</span><Flecha /></span>
    </Link>
  );
}

// Lista pública de las presentaciones que el administrador marcó como visibles. No usa sesión.
// De cada una muestra un esquema del primer panel (sin datos): las que tienen contraseña no enseñan nada de su contenido.
export default function PantallasPublicas() {
  const [tema, alternarTema] = useTema();
  const [lista, setLista] = useState(null);
  const [fallo, setFallo] = useState('');
  useEffect(() => { document.title = 'Pantallas públicas'; get('/publico').then((r) => setLista(r.presentaciones)).catch((e) => setFallo(e.message)); }, []);

  return (
    <div className="pub-lista">
      <div className="pub-lista-barra">
        <Reloj />
        <div className="pub-lista-botones">
          <button type="button" className="icono-redondo" onClick={alternarTema} title={tema === 'claro' ? 'Tema oscuro' : 'Tema claro'} aria-label="Cambiar tema">{tema === 'claro' ? '☾' : '☀'}</button>
          <Link className="icono-redondo" to="/login" title="Iniciar sesión" aria-label="Iniciar sesión">
            <Icono><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" /></Icono>
          </Link>
        </div>
      </div>
      <header>
        <Marca tam={64} animada />
        <h1>Motor Gráfico</h1>
        <p>Elige qué presentación quieres ver</p>
        {lista?.length > 0 && <span className="pub-lista-contador">{lista.length} {lista.length === 1 ? 'presentación disponible' : 'presentaciones disponibles'}</span>}
      </header>
      {fallo && <div className="error">{fallo}</div>}
      {lista && lista.length === 0 && (
        <div className="pub-lista-vacio">
          <Pantalla />
          <p>No hay pantallas públicas disponibles por ahora.</p>
          <p className="ayuda">Inicia sesión para ver tus paneles.</p>
        </div>
      )}
      <nav className="pub-lista-grid" aria-label="Presentaciones" aria-busy={!lista && !fallo}>
        {!lista && !fallo && [0, 1, 2].map((i) => (
          <div key={i} className="pub-carta esqueleto" aria-hidden="true">
            <div className="pub-carta-vista" />
            <div className="pub-carta-pie"><i /><i /></div>
          </div>
        ))}
        {lista?.map((p, i) => <Carta key={p.token} p={p} i={i} />)}
      </nav>
    </div>
  );
}
