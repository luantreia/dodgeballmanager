import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ModalConvocatoria from './ModalConvocatoria';
import { ToastProvider } from '../../../../shared/components/Toast/ToastProvider';
import * as servicio from '../../services/convocatoriaService';

jest.mock('../../services/convocatoriaService');
const mock = servicio as jest.Mocked<typeof servicio>;

const jugador = (id: string, tieneCuenta = true): servicio.JugadorConvocable =>
  ({ jugadorId: id, jugador: id.toUpperCase(), tieneCuenta, estadoFisico: null, etiquetas: [], asistencia: null });
const fila = (jugadorId: string, over: Partial<servicio.FilaConvocatoria> = {}): servicio.FilaConvocatoria =>
  ({ jugadorId, lugar: 'convocado', respuesta: 'sin_respuesta', motivo: '', porStaff: false, respuestaPrevia: null, ...over });
const conv = (estado: 'borrador' | 'enviada', jugadores: servicio.FilaConvocatoria[]): servicio.Convocatoria =>
  ({ _id: 'c1', estado, indicaciones: '', compartirRival: false, enviadaEn: null, jugadores });
const datos = (convocatoria: servicio.Convocatoria | null, partido = {}): servicio.DatosConvocatoria => ({
  partido: { _id: 'p1', fecha: new Date(Date.now() + 9e8).toISOString(), fechaConfirmada: true, estado: 'programado', lugar: 'Club', esCompetencia: false, rival: 'Osos', ...partido },
  convocatoria,
  plantel: [jugador('ana'), jugador('bea'), jugador('caro', false)],
  rival: null,
});
const montar = (puedeEditar = true) =>
  render(<ToastProvider><ModalConvocatoria equipoId="e1" partidoId="p1" puedeEditar={puedeEditar} onClose={jest.fn()} /></ToastProvider>);

beforeEach(() => jest.resetAllMocks());

it('arma la lista, la guarda y la envía', async () => {
  mock.getConvocatoria.mockResolvedValue(datos(null));
  mock.guardarConvocatoria.mockResolvedValue(conv('borrador', [fila('ana'), fila('bea', { lugar: 'espera' })]));
  mock.enviarConvocatoria.mockResolvedValue(conv('enviada', [fila('ana'), fila('bea', { lugar: 'espera' })]));
  montar();
  fireEvent.click(await screen.findByRole('button', { name: 'Convocar a ANA' }));
  fireEvent.click(screen.getByRole('button', { name: 'Poner en espera a BEA' }));
  fireEvent.click(screen.getByRole('button', { name: 'Enviar a 1' }));
  await waitFor(() => expect(mock.enviarConvocatoria).toHaveBeenCalledWith({ equipo: 'e1', partido: 'p1' }));
  expect(mock.guardarConvocatoria).toHaveBeenCalledWith(expect.objectContaining({ convocados: ['ana'], espera: ['bea'] }));
});

it('ante una baja ofrece al primero en espera con un toque', async () => {
  mock.getConvocatoria.mockResolvedValue(datos(conv('enviada', [fila('ana', { respuesta: 'no_voy', motivo: 'Viaje' }), fila('bea', { lugar: 'espera' })])));
  mock.guardarConvocatoria.mockResolvedValue(conv('enviada', [fila('bea')]));
  montar();
  expect(await screen.findByText('Motivo: Viaje')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Convocar a BEA en su lugar' }));
  await waitFor(() => expect(mock.guardarConvocatoria).toHaveBeenCalledWith(expect.objectContaining({ convocados: ['bea'], espera: [] })));
});

it('sin fecha confirmada no deja enviar, y sin permiso sólo muestra', async () => {
  mock.getConvocatoria.mockResolvedValue(datos(conv('borrador', [fila('ana')]), { fechaConfirmada: false }));
  const { unmount } = montar();
  expect(await screen.findByRole('button', { name: 'Enviar a 1' })).toBeDisabled();
  unmount();
  montar(false);
  expect(await screen.findByText('ANA')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Enviar|Sacar|Convocar/ })).not.toBeInTheDocument();
});
