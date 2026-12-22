import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { post } from '../lib/api.js';
import { useTema } from '../lib/tema.js';
import { useAuth } from '../lib/AuthContext.jsx';
import CampanaAlertas from './CampanaAlertas.jsx';
import Marca from './Marca.jsx';
import { useVersion } from '../lib/version.js';
import Apariencia from './Apariencia.jsx';
import Reloj from './Reloj.jsx';

const I = (d) => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const ICONOS = {
  paneles: I(<><rect x="3" y="3" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="3" width="7.5" height="5" rx="2" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="11" width="7.5" height="10" rx="2" /></>),
  origenes: I(<><ellipse cx="12" cy="5.5" rx="8" ry="3" /><path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>),
  datos: I(<><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 9.5h18M9.5 9.5V20" /></>),
  imagenes: I(<><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.6" /><path d="M3.5 18l5.5-5.5 3.5 3.5 2.5-2.5 5.5 5.5" /></>),
  alertas: I(<><path d="M6 17V11a6 6 0 0112 0v6l1.5 2h-15z" /><path d="M10 21h4" /></>),
  presentaciones: I(<><rect x="3" y="4" width="18" height="12" rx="2.5" /><path d="M8 20h8M12 16v4" /></>),
  usuarios: I(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.8a3.5 3.5 0 010 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2" /></>),
  auditoria: I(<><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M8.8 12l2.2 2.2 4.2-4.4" /></>),
  menu: I(<path d="M4 7h16M4 12h16M4 17h16" />),
  pincel: I(<><path d="M12 3a9 9 0 100 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 004-4c0-4.4-4-7.8-9-7.8z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7" r="1" /></>),
  colapsar: I(<path d="M15 6l-6 6 6 6" />),
};

export default function Layout() {
  const { usuario, salir, puedeEditar } = useAuth();
  const [tema, alternarTema] = useTema();
  const [menu, setMenu] = useState(false);
  const [cuenta, setCuenta] = useState(false);
  const [apariencia, setApariencia] = useState(false);
  const [colapsado, setColapsado] = useState(() => localStorage.getItem('mg_lateral') === '1');
  const [abierto, setAbierto] = useState(false); // menú lateral en pantallas chicas
  const caja = useRef(null);
  const ubicacion = useLocation();
  const esAdmin = usuario.rol === 'admin';
  const enEditor = /^\/paneles\/\d+/.test(ubicacion.pathname);

  useEffect(() => { setAbierto(false); }, [ubicacion.pathname]);
  const alternarLateral = () => setColapsado((v) => { localStorage.setItem('mg_lateral', v ? '0' : '1'); return !v; });

  // El menú se cierra al hacer clic fuera o con Escape.
  useEffect(() => {
    if (!menu) return undefined;
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setMenu(false); };
    const tecla = (e) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [menu]);

  const enlace = (a, icono, texto) => (
    <NavLink to={a} end={a === '/'} title={colapsado ? texto : undefined}><span className={`nav-icono neon-${icono}`}>{ICONOS[icono]}</span><span className="nav-texto">{texto}</span></NavLink>
  );

  const version = useVersion();
  return (
    <div className={`app app-lateral${colapsado ? ' colapsado' : ''}${abierto ? ' abierto' : ''}`}>
      <aside className="lateral" aria-label="Menú principal">
        <div className="lateral-marca">
          <Marca tam={30} />
          <span className="lateral-nombre">Motor Gráfico</span>
        </div>
        <nav className="lateral-nav">
          <div className="nav-grupo">
            <span className="nav-titulo">Tableros</span>
            {enlace('/', 'paneles', 'Paneles')}
            {esAdmin && enlace('/presentaciones', 'presentaciones', 'Presentaciones')}
          </div>
          {puedeEditar && (
            <div className="nav-grupo">
              <span className="nav-titulo">Datos</span>
              {enlace('/origenes', 'origenes', 'Orígenes')}
              {enlace('/datos', 'datos', 'Fuentes de datos')}
              {enlace('/imagenes', 'imagenes', 'Imágenes')}
              {enlace('/alertas', 'alertas', 'Alertas')}
            </div>
          )}
          {esAdmin && (
            <div className="nav-grupo">
              <span className="nav-titulo">Administración</span>
              {enlace('/usuarios', 'usuarios', 'Usuarios')}
              {enlace('/auditoria', 'auditoria', 'Auditoría')}
            </div>
          )}
        </nav>
        <button className="lateral-colapsar" onClick={alternarLateral} aria-label={colapsado ? 'Ampliar el menú' : 'Reducir el menú'} title={colapsado ? 'Ampliar el menú' : 'Reducir el menú'}>
          <span className="nav-icono">{ICONOS.colapsar}</span><span className="nav-texto">Reducir menú</span>
        </button>
      </aside>
      {abierto && <div className="lateral-velo" onClick={() => setAbierto(false)} />}

      <div className="principal">
        <header className="superior">
          <button className="superior-menu icono-grande" onClick={() => setAbierto((v) => !v)} aria-label="Abrir el menú">{ICONOS.menu}</button>
          <Reloj />
          {version?.version && <span className="version-sistema" title={`${version.nombre} versión ${version.version}`}>{version.nombre} <b>v{version.version}</b></span>}
          <div className="espacio" />
          <button className="icono-grande" onClick={() => setApariencia(true)} aria-label="Apariencia" title="Apariencia: colores, fuentes y tamaños">{ICONOS.pincel}</button>
          <CampanaAlertas />
          <div className="menu-usuario" ref={caja}>
            <button className="usuario-boton" onClick={() => setMenu(!menu)} aria-haspopup="menu" aria-expanded={menu}>
              <span className="avatar" aria-hidden="true">{usuario.usuario.slice(0, 1).toUpperCase()}</span>
              <span className="usuario-nombre">{usuario.usuario} <small>({usuario.rol})</small></span>
              <span aria-hidden="true">▾</span>
            </button>
            {menu && (
              <div className="menu" role="menu">
                <button role="menuitem" onClick={() => { setMenu(false); setCuenta(true); }}>Mi cuenta</button>
                <button role="menuitem" onClick={() => { setMenu(false); setApariencia(true); }}>Apariencia…</button>
                <button role="menuitem" onClick={alternarTema}>{tema === 'claro' ? '☾ Tema oscuro' : '☀ Tema claro'}</button>
                <button role="menuitem" onClick={salir}>Cerrar sesión</button>
              </div>
            )}
          </div>
        </header>
        <main className={`contenido${enEditor ? ' contenido-ancho' : ''}`}><Outlet /></main>
      </div>
      {cuenta && <CuentaForm onCerrar={() => setCuenta(false)} />}
      {apariencia && <Apariencia onCerrar={() => setApariencia(false)} />}
    </div>
  );
}

// Cambio de la contraseña propia.
function CuentaForm({ onCerrar }) {
  const { usuario } = useAuth();
  const [d, setD] = useState({ actual: '', nueva: '', repetir: '' });
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (k) => (e) => setD({ ...d, [k]: e.target.value });

  async function guardar(e) {
    e.preventDefault();
    setError('');
    if (d.nueva !== d.repetir) { setError('Las contraseñas nuevas no coinciden.'); return; }
    setOcupado(true);
    try { await post('/auth/clave', { actual: d.actual, nueva: d.nueva }); setListo(true); } catch (err) { setError(err.message); } finally { setOcupado(false); }
  }

  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <form className="modal modal-chico" onSubmit={guardar}>
        <h2>Mi cuenta</h2>
        <p className="ayuda">Usuario <strong>{usuario.usuario}</strong> · rol {usuario.rol}</p>
        {listo ? (
          <>
            <div className="ok-caja">✓ Contraseña cambiada. Las demás sesiones de este usuario se cerraron.</div>
            <div className="modal-pie"><button type="button" className="btn btn-primario" onClick={onCerrar}>Cerrar</button></div>
          </>
        ) : (
          <>
            {error && <div className="error" role="alert">{error}</div>}
            <div className="pila">
              <label>Contraseña actual<input type="password" value={d.actual} onChange={cambiar('actual')} autoComplete="current-password" required autoFocus /></label>
              <label>Contraseña nueva<input type="password" value={d.nueva} onChange={cambiar('nueva')} autoComplete="new-password" minLength={10} required />
                <span className="ayuda">Al menos 10 caracteres.</span></label>
              <label>Repite la contraseña nueva<input type="password" value={d.repetir} onChange={cambiar('repetir')} autoComplete="new-password" required /></label>
            </div>
            <div className="modal-pie">
              <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
              <button className="btn btn-primario" disabled={ocupado}>Cambiar contraseña</button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
