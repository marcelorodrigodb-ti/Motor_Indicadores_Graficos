import { useState } from 'react';
import { post } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';

// Pantalla que reemplaza a la aplicación mientras la contraseña sea provisional.
export default function CambioObligatorio() {
  const { usuario, salir, refrescar } = useAuth();
  const [d, setD] = useState({ usuario: usuario.usuario, actual: '', nueva: '', repetir: '' });
  const [ver, setVer] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (k) => (e) => setD({ ...d, [k]: e.target.value });
  const tipo = ver ? 'text' : 'password';

  async function guardar(e) {
    e.preventDefault();
    setError('');
    if (d.nueva !== d.repetir) { setError('Las contraseñas nuevas no coinciden.'); return; }
    setOcupado(true);
    try { await post('/auth/clave', { actual: d.actual, nueva: d.nueva, usuario: d.usuario }); await refrescar(); } catch (err) { setError(err.message); setOcupado(false); }
  }

  return (
    <div className="login-fondo tema-oscuro">
      <form className="login" onSubmit={guardar}>
        <div className="login-marca" aria-hidden="true">🔑</div>
        <h1>Configura tu acceso</h1>
        <p className="ayuda">La contraseña con la que entraste es provisional. Elige el nombre de usuario y la contraseña con los que vas a entrar desde ahora.</p>
        {error && <div className="error" role="alert">{error}</div>}
        <label>Usuario<input value={d.usuario} onChange={cambiar('usuario')} autoComplete="username" minLength={3} maxLength={40} required autoFocus />
          <span className="ayuda">3 a 40 caracteres: letras, números, punto, guion o @.</span></label>
        <label>Contraseña provisional<input type={tipo} value={d.actual} onChange={cambiar('actual')} autoComplete="current-password" required /></label>
        <label>Contraseña nueva<input type={tipo} value={d.nueva} onChange={cambiar('nueva')} autoComplete="new-password" minLength={10} required />
          <span className="ayuda">Al menos 10 caracteres.</span></label>
        <label>Repite la contraseña nueva<input type={tipo} value={d.repetir} onChange={cambiar('repetir')} autoComplete="new-password" required /></label>
        <label className="casilla"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar las contraseñas</label>
        <button className="btn btn-primario" disabled={ocupado}>Guardar y continuar</button>
        <button type="button" className="btn btn-secundario" onClick={salir}>Cerrar sesión</button>
      </form>
    </div>
  );
}
