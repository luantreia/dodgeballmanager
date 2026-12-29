import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SolicitudesPendientesSection from './SolicitudesPendientesSection';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';

let mockUsuario = { id: 'dt', rol: 'usuario' };
jest.mock('../../../app/providers/AuthContext', () => ({ useAuth: () => ({ user: mockUsuario }) }));
jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

const ajena = { _id: 'x', tipo: 'jugador-equipo-crear', estado: 'pendiente', creadoPor: { _id: 'z', nombre: 'Zoe' }, datosPropuestos: { jugadorId: 'j9', equipoId: 'e9' } };
const pedido = { _id: 's1', tipo: 'jugador-equipo-crear', estado: 'pendiente', creadoPor: { _id: 'ana', nombre: 'Ana' }, datosPropuestos: { jugadorId: 'j1', equipoId: 'e1' } };

const montar = (id: string) => {
  mockUsuario = { id, rol: 'usuario' };
  (authFetch as jest.Mock).mockImplementation(async (url: string) => {
    // El pedido de este equipo está en la segunda página.
    if (url.startsWith('/solicitudes-edicion?')) return { solicitudes: url.includes('page=2') ? [pedido] : [ajena], totalPages: 2 };
    if (url.startsWith('/jugador-equipo')) return [];
    if (url === '/equipos/e1') return { _id: 'e1', creadoPor: 'dt', administradores: [{ _id: 'ayudante', nombre: 'Ayudante' }] };
    if (url === '/jugadores/j1') return { _id: 'j1', nombre: 'Ana López', creadoPor: 'ana', administradores: [] };
    return {};
  });
  render(<ToastProvider><SolicitudesPendientesSection equipoId="e1" /></ToastProvider>);
};

it.each(['dt', 'ayudante'])('%s puede aprobar el pedido de un jugador', async (id) => {
  montar(id);
  fireEvent.click(await screen.findByRole('button', { name: /Aprobar/ }));
  await waitFor(() => expect(authFetch).toHaveBeenCalledWith('/solicitudes-edicion/s1', expect.objectContaining({ method: 'PUT' })));
});

it('quien lo pidió sólo puede cancelarlo', async () => {
  montar('ana');
  expect(await screen.findByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Aprobar/ })).toBeNull();
});
