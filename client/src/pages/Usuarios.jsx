import { useCallback, useEffect, useState } from 'react';
import { get, post, patch, del } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import Selector from '../components/Selector.jsx';
import { confirmar } from '../components/Dialogos.jsx';

const ROLES = [['admin', 'Administrador'], ['editor', 'Editor'], ['lector', 'Solo lectura']];

// Contraseña al azar de 16 caracteres, sin símbolos que se confundan al leerlos.
function generar() {
  const letras = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => letras[b % letras.length]).join('');
}

const fecha = (t) => (t ? new Date(`${t.replace(' ', 'T')}Z`).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Nunca');

export default function Usuarios() {
  const { usuario: yo } = useAuth();
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // { tipo: 'nuevo' } | { tipo: 'clave', usuario }

  const cargar = useCallback(() => { get('/usuarios').then((r) => setLista(r.usuarios)).catch((e) => setError(e.message)); }, []);
  useEffect(() => { cargar(); }, [cargar]);

  async function cambiar(u, cambios) {
    setError('');
    try { await patch(`/usuarios/${u.id}`, cambios); cargar(); } catch (e) { setError(e.message); cargar(); }
  }
  async function eliminar(u) {
    if (!(await confirmar({ titulo: 'Eliminar usuario', mensaje: `¿Eliminar al usuario «${u.usuario}»? No se puede deshacer.`, peligro: true }))) return;
    setError('');
    try { await del(`/usuarios/${u.id}`); cargar(); } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <div className="encabezado">
        <div><h1>Usuarios</h1><p className="ayuda">Quién puede entrar y qué puede hacer. Los lectores solo miran; los editores crean paneles y orígenes; los administradores gestionan además usuarios y presentaciones públicas.</p></div>
        <button className="btn btn-primario" onClick={() => setForm({ tipo: 'nuevo' })}>+ Nuevo usuario</button>
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="tabla-caja">
        <table className="tabla">
          <thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Último acceso</th><th>Sesiones</th><th></th></tr></thead>
          <tbody>
            {lista?.map((u) => (
              <tr key={u.id} className={u.activo ? '' : 'fila-apagada'}>
                <td><strong>{u.usuario}</strong>{u.id === yo.id && <small> (tú)</small>}</td>
                <td>
                  <Selector className="select-chico" value={u.rol} onChange={(e) => cambiar(u, { rol: e.target.value })} aria-label={`Rol de ${u.usuario}`}>
                    {ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </Selector>
                </td>
                <td><span className={`etiqueta ${u.activo ? 'etiqueta-ok' : 'etiqueta-gris'}`}>{u.activo ? 'Activo' : 'Desactivado'}</span>{u.debe_cambiar_clave ? <span className="etiqueta etiqueta-aviso" title="Aún no ha elegido su propia contraseña"> Clave provisional</span> : null}</td>
                <td>{fecha(u.ultimo_acceso)}</td>
                <td>{u.sesiones}</td>
                <td className="acciones-fila">
                  <button className="btn btn-secundario btn-chico" onClick={() => setForm({ tipo: 'clave', usuario: u })}>Contraseña</button>
                  {u.id !== yo.id && (
                    <button className="btn btn-secundario btn-chico" onClick={() => cambiar(u, { activo: !u.activo })}>{u.activo ? 'Desactivar' : 'Activar'}</button>
                  )}
                  {u.id !== yo.id && <button className="btn btn-peligro btn-chico" onClick={() => eliminar(u)}>Eliminar</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {form && <UsuarioForm {...form} onCerrar={() => setForm(null)} onGuardado={() => { setForm(null); cargar(); }} />}
    </div>
  );
}

function UsuarioForm({ tipo, usuario, onCerrar, onGuardado }) {
  const nuevo = tipo === 'nuevo';
  const [d, setD] = useState({ usuario: '', rol: 'editor', clave: '' });
  const [ver, setVer] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setOcupado(true);
    try {
      if (nuevo) await post('/usuarios', d); else await patch(`/usuarios/${usuario.id}`, { clave: d.clave });
      onGuardado();
    } catch (err) { setError(err.message); setOcupado(false); }
  }
  const copiar = () => navigator.clipboard?.writeText(d.clave).catch(() => {});

  return (
    <div className="modal-fondo">
      <form className="modal modal-chico" onSubmit={guardar}>
        <h2>{nuevo ? 'Nuevo usuario' : `Nueva contraseña para ${usuario.usuario}`}</h2>
        <p className="ayuda">{nuevo ? 'Será una contraseña provisional: la persona deberá elegir la suya al entrar por primera vez.' : 'Se cerrarán todas sus sesiones abiertas y tendrá que elegir una contraseña propia al volver a entrar.'}</p>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="pila">
          {nuevo && <label>Usuario<input value={d.usuario} onChange={(e) => setD({ ...d, usuario: e.target.value })} maxLength={40} autoComplete="off" autoCapitalize="none" required autoFocus /></label>}
          {nuevo && (
            <label>Rol
              <Selector value={d.rol} onChange={(e) => setD({ ...d, rol: e.target.value })}>{ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
            </label>
          )}
          <label>Contraseña
            <input type={ver ? 'text' : 'password'} value={d.clave} onChange={(e) => setD({ ...d, clave: e.target.value })} autoComplete="new-password" minLength={10} required autoFocus={!nuevo} />
            <span className="ayuda">Al menos 10 caracteres. Entrégasela a la persona por un canal seguro.</span>
          </label>
          <div className="fila fila-acciones">
            <button type="button" className="btn btn-secundario btn-chico" onClick={() => { setD({ ...d, clave: generar() }); setVer(true); }}>Generar una</button>
            <button type="button" className="btn btn-secundario btn-chico" onClick={() => setVer(!ver)}>{ver ? 'Ocultar' : 'Mostrar'}</button>
            <button type="button" className="btn btn-secundario btn-chico" disabled={!d.clave} onClick={copiar}>Copiar</button>
          </div>
        </div>
        <div className="modal-pie">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" disabled={ocupado}>{nuevo ? 'Crear usuario' : 'Cambiar contraseña'}</button>
        </div>
      </form>
    </div>
  );
}
