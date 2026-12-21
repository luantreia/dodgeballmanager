import React from 'react';
import ReactDOM from 'react-dom/client';
import 'overtime-kit/base.css';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './app/providers/AuthContext';
import { EquipoProvider } from './app/providers/EquipoContext';
import { ToastProvider } from './shared/components/Toast/ToastProvider';
import { SolicitudesProvider } from './app/providers/SolicitudesContext';
import { AvisosProvider } from './features/notificaciones/context/AvisosContext';
import { iniciarObservabilidad } from './shared/observabilidad/sentry';

// Antes del primer render: si el SDK arranca despues, los errores de montaje se pierden.
iniciarObservabilidad();

const container = document.getElementById('root');

if (!container) {
  throw new Error('No se encontró el contenedor raíz con id="root"');
}

const root = ReactDOM.createRoot(container);
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AvisosProvider>
            <EquipoProvider>
              <SolicitudesProvider>
                <App />
              </SolicitudesProvider>
            </EquipoProvider>
          </AvisosProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
