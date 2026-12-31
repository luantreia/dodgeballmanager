import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CompetenciasPage from './CompetenciasPage';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../app/providers/EquipoContext', () => ({ useEquipo: () => ({ equipoSeleccionado: { id: 'e1', nombre: 'Equipo A', misPermisos: ['team.*'] } }) }));
jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
jest.mock('../components/SeccionCompetencias', () => () => <p>Lista de competencias</p>);

const datos = (elegidos: string[]) => ({
  puedeElegir: true, sinCuenta: ['Leo'], candidatos: [{ usuarioId: 'u1', nombre: 'Ana' }, { usuarioId: 'u2', nombre: 'Beto' }],
  designaciones: [{
    _id: 'd1', partido: { _id: 'p1', fecha: '2027-03-06T18:00:00Z', fechaConfirmada: true, estado: 'programado', local: 'C', visitante: 'D', competencia: 'Liga', sede: null, cancha: null },
    puestos: [
      { rol: 'arbitro_linea', puesto: 'Juez de línea', cantidad: 2, personas: elegidos.map((usuarioId) => ({ usuarioId, nombre: 'Ana' })) },
      { rol: 'cronometrista', puesto: 'Cronometrista', cantidad: 1, personas: [] },
    ],
  }],
});
const montar = (ruta: string) => render(<MemoryRouter initialEntries={[ruta]}><ToastProvider><CompetenciasPage /></ToastProvider></MemoryRouter>);

it('abre en las competencias y avisa cuántos partidos falta cubrir', async () => {
  (authFetch as jest.Mock).mockResolvedValue(datos([]));
  montar('/competencias');
  expect(screen.getByText('Lista de competencias')).toBeInTheDocument();
  expect(await screen.findByRole('tab', { name: 'Arbitrar (1)' })).toBeInTheDocument();
});

it('elige quién va a cada puesto', async () => {
  const guardado: unknown[] = [];
  let elegidos = ['u1'];
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op?.method === 'PUT') { guardado.push([url, op.body]); elegidos = ['u1', 'u2']; return { avisos: ['Beto tiene dos partidos a la misma hora'] }; }
    return datos(elegidos);
  });
  montar('/competencias?ver=arbitraje');
  expect(await screen.findByText('Faltan 2')).toBeInTheDocument();
  expect(screen.getByLabelText('Juez de línea 1, C vs D')).toHaveValue('u1');
  expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Juez de línea 2, C vs D'), { target: { value: 'u2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByText(/dos partidos a la misma hora/)).toBeInTheDocument();
  expect(await screen.findByText('Faltan 1')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull());
  expect(guardado).toEqual([['/arbitros/designaciones/d1/personas', { personas: [{ rol: 'arbitro_linea', usuarioId: 'u1' }, { rol: 'arbitro_linea', usuarioId: 'u2' }] }]]);
  expect(screen.getByText(/crear su cuenta: Leo/)).toBeInTheDocument();
});
