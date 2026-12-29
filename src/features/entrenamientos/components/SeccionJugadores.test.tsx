import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SeccionJugadores from './SeccionJugadores';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import * as servicio from '../services/seguimientoService';

jest.mock('../services/seguimientoService', () => ({
  ...jest.requireActual('../services/seguimientoService'),
  getSeguimiento: jest.fn(),
  guardarEvaluacion: jest.fn(),
}));
const mock = servicio as jest.Mocked<typeof servicio>;

const evaluacion = (fecha: string, tiro: number) => ({ fecha, tiro, atrape: null, bloqueo: null, esquive: null, lectura: null, notas: '' });
const montar = (puedeEditar = true) =>
  render(<ToastProvider><SeccionJugadores equipoId="e1" puedeEditar={puedeEditar} /></ToastProvider>);

beforeEach(() => {
  mock.guardarEvaluacion.mockResolvedValue({ ok: true });
  mock.getSeguimiento.mockResolvedValue([{
    jugadorId: 'j1',
    jugador: 'Ana',
    estadoFisico: { nivel: 'amarillo', nota: 'Hombro', fecha: '2026-12-01' },
    etiquetas: ['corner'],
    evaluaciones: [evaluacion('2026-11-01', 2), evaluacion('2026-12-01', 4)],
  }]);
});

it('muestra estado, etiquetas y si mejoró', async () => {
  montar();
  expect(await screen.findByText('Con molestias · 01/12')).toBeInTheDocument();
  expect(screen.getByText('Corner')).toBeInTheDocument();
  expect(screen.getByText('subió')).toBeInTheDocument();
});

it('guarda sólo lo puntuado', async () => {
  montar();
  fireEvent.click(await screen.findByRole('button', { name: /Ana/ }));
  expect(screen.getByRole('button', { name: 'Guardar evaluación' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Catch: 5' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }));
  await waitFor(() => expect(mock.guardarEvaluacion).toHaveBeenCalledWith(
    expect.objectContaining({ equipo: 'e1', jugador: 'j1', atrape: 5, tiro: null }),
  ));
});

it('sin permiso de edición sólo muestra la evolución', async () => {
  montar(false);
  fireEvent.click(await screen.findByRole('button', { name: /Ana/ }));
  expect(screen.getByText('Evolución')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Guardar evaluación' })).not.toBeInTheDocument();
});
