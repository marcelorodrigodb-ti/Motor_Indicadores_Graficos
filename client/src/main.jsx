import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './lib/AuthContext.jsx';
import App from './App.jsx';
import { aplicarTema } from './lib/tema.js';
import { aplicarApariencia } from './lib/apariencia.js';
import { iniciarFavicon } from './lib/favicon.js';
import './styles.css';
import './moderno.css';

// Un archivo de una versión anterior ya no existe: se recarga para tomar la nueva.
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); if (!sessionStorage.getItem('mg-recarga')) { sessionStorage.setItem('mg-recarga', String(Date.now())); location.reload(); } });

aplicarTema(); // antes de dibujar, para que no parpadee
aplicarApariencia();
iniciarFavicon();

createRoot(document.getElementById('raiz')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
