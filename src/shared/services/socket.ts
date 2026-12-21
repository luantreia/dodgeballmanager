import { io } from 'socket.io-client';

/**
 * Cliente de Socket.IO compartido, mismo patrón que Overtime-Partido
 * (src/services/socket.ts): un singleton con `autoConnect: false`. Lo abre y maneja
 * `AvisosProvider` (token en `auth`); las capturas de planilla y de set sólo se suman a salas.
 *
 * La URL sale de la misma regla que el REST (`authFetch`), para que socket y API apunten siempre
 * al mismo backend:
 * - `REACT_APP_API_URL` definida → su origen (sin el `/api` final).
 * - Sin variable en desarrollo → el backend local, que es lo que el proxy de CRA usa para `/api`.
 * - Sin variable en producción → el backend de Render, igual que el REST cuando corre en el mismo
 *   origen que su API.
 */
const resolverUrlBackend = (): string => {
  const configurada = process.env.REACT_APP_API_URL;
  if (configurada) return configurada.replace(/\/api\/?$/, '');
  if (process.env.NODE_ENV === 'development') return 'http://localhost:5000';
  return 'https://overtime-ddyl.onrender.com';
};

export const socket = io(resolverUrlBackend(), {
  autoConnect: false,
  transports: ['websocket'],
});
