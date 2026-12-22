import { lazy, Suspense } from 'react';
import LimiteErrores from './components/LimiteErrores.jsx';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { useAuth } from './lib/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Paneles from './pages/Paneles.jsx';
import CambioObligatorio from './pages/CambioObligatorio.jsx';
import Dialogos from './components/Dialogos.jsx';

// Las pantallas que dibujan gráficos se descargan al entrar a ellas (ECharts pesa bastante).
const PanelVerBase = lazy(() => import('./pages/PanelVer.jsx'));
// Con «key» cada panel arranca con su propio estado: al pasar de uno a otro no queda nada del anterior.
const PanelVer = () => <PanelVerBase key={useParams().id} />;
const Origenes = lazy(() => import('./pages/Origenes.jsx'));
const Presentaciones = lazy(() => import('./pages/Presentaciones.jsx'));
const Alertas = lazy(() => import('./pages/Alertas.jsx'));
const Auditoria = lazy(() => import('./pages/Auditoria.jsx'));
const Datos = lazy(() => import('./pages/Datos.jsx'));
const Imagenes = lazy(() => import('./pages/Imagenes.jsx'));
const Usuarios = lazy(() => import('./pages/Usuarios.jsx'));
const Publico = lazy(() => import('./pages/Publico.jsx'));
const PantallasPublicas = lazy(() => import('./pages/PantallasPublicas.jsx'));

// Páginas solo para administradores.
function SoloAdmin({ children }) {
  const { usuario } = useAuth();
  return usuario.rol === 'admin' ? children : <Navigate to="/" replace />;
}

// Páginas para quien puede editar (administrador o editor).
function SoloEdicion({ children }) {
  const { puedeEditar } = useAuth();
  return puedeEditar ? children : <Navigate to="/" replace />;
}

function Protegido({ children }) {
  const { usuario, cargando, vencida } = useAuth();
  const ubicacion = useLocation();
  if (cargando) return <div className="centrado">Cargando…</div>;
  if (!usuario) return <Navigate to="/login" replace state={{ vencida, desde: ubicacion.pathname }} />;
  if (usuario.debe_cambiar_clave) return <CambioObligatorio />;
  return children;
}

export default function App() {
  return (
    <LimiteErrores><Suspense fallback={<div className="centrado">Cargando…</div>}>
      <Dialogos />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/p" element={<PantallasPublicas />} />
        <Route path="/p/:token" element={<Publico />} />
        <Route path="/" element={<Protegido><Layout /></Protegido>}>
          <Route index element={<Paneles />} />
          <Route path="paneles/:id" element={<PanelVer />} />
          <Route path="origenes" element={<SoloEdicion><Origenes /></SoloEdicion>} />
          <Route path="datos" element={<SoloEdicion><Datos /></SoloEdicion>} />
          <Route path="imagenes" element={<SoloEdicion><Imagenes /></SoloEdicion>} />
          <Route path="alertas" element={<SoloEdicion><Alertas /></SoloEdicion>} />
          <Route path="presentaciones" element={<SoloAdmin><Presentaciones /></SoloAdmin>} />
          <Route path="auditoria" element={<SoloAdmin><Auditoria /></SoloAdmin>} />
          <Route path="usuarios" element={<SoloAdmin><Usuarios /></SoloAdmin>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense></LimiteErrores>
  );
}
