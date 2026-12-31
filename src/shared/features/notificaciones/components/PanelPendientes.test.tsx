import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PanelPendientes from './PanelPendientes';
import { ToastProvider } from '../../../components/Toast/ToastProvider';
import { authFetch } from '../../../utils/authFetch';

jest.mock('../../../utils/authFetch', () => ({ authFetch: jest.fn() }));

it('muestra todo lo que el servidor dice que se puede aprobar, sea del tipo que sea', async () => {
  (authFetch as jest.Mock).mockResolvedValue({
    totalPages: 1,
    solicitudes: [{
      _id: 's1', tipo: 'jugador-temporada-eliminar', estado: 'pendiente', creadoPor: 'nora', datosPropuestos: {}, createdAt: '2026-12-31T04:00:00Z',
      contexto: { jugador: { id: 'j', nombre: 'Alex' }, equipo: { id: 'e', nombre: 'Halcones' } },
    }],
  });
  render(<MemoryRouter><ToastProvider><PanelPendientes /></ToastProvider></MemoryRouter>);
  expect((await screen.findAllByText('Alex · Halcones')).length).toBeGreaterThan(0);
});
