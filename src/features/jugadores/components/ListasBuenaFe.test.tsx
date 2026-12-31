import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ListasBuenaFe from './ListasBuenaFe';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

const lista = { _id: 'p1', temporada: '2027', competencia: 'Liga Foam', anotados: 0, pendientes: [] as string[], rechazo: null as string | null };
const plantel = [
  { _id: 'c1', jugador: { _id: 'j1', nombre: 'Ana' }, estado: 'aceptado', elegible: true },
  { _id: 'c2', jugador: { _id: 'j2', nombre: 'Eva' }, estado: 'aceptado', elegible: true },
  { _id: 'c3', jugador: { _id: 'j3', nombre: 'Leo' }, estado: 'aceptado', elegible: false },
  { _id: 'c4', jugador: { _id: 'j4', nombre: 'Baja' }, estado: 'baja', elegible: true },
];

const montar = (cambios: Partial<typeof lista> = {}, opciones: () => Promise<unknown> = async () => plantel) => {
  (authFetch as jest.Mock).mockReset().mockImplementation(async (url: string) => {
    if (url.startsWith('/jugador-temporada/listas')) return [{ ...lista, ...cambios }];
    if (url.startsWith('/jugador-temporada/opciones')) return opciones();
    return { cantidad: 1, pendiente: true };
  });
  render(<ToastProvider><ListasBuenaFe equipoId="e1" /></ToastProvider>);
};

it('la primera vez vienen todos marcados y se mandan juntos', async () => {
  montar();
  fireEvent.click(await screen.findByRole('button', { name: /Armar la lista/ }));
  fireEvent.click(await screen.findByLabelText('Eva'));
  expect(screen.queryByText('Baja')).toBeNull();
  expect(screen.getByRole('checkbox', { name: /Leo/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Mandar 1 jugador' }));
  await waitFor(() => expect(authFetch).toHaveBeenCalledWith('/jugador-temporada/lote', { method: 'POST', body: { participacionTemporada: 'p1', jugadoresEquipo: ['c1'] } }));
  expect(await screen.findByText('Lista enviada')).toBeInTheDocument();
});

it('si ya mandó una, la cambia partiendo de esa', async () => {
  montar({ pendientes: ['c2'] });
  expect(await screen.findByText(/Mandaste 1 jugador: falta que la organización/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Cambiar la lista/ }));
  expect(await screen.findByLabelText('Eva')).toBeChecked();
  expect(screen.getByLabelText('Ana')).not.toBeChecked();
});

it('muestra el motivo del rechazo, y si el plantel no carga deja reintentar', async () => {
  let falla = true;
  montar({ rechazo: 'Falta gente' }, async () => { if (falla) throw new Error('x'); return plantel; });
  expect(await screen.findByText(/Falta gente/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Armar la lista/ }));
  const reintentar = await screen.findByRole('button', { name: 'Reintentar' });
  falla = false;
  fireEvent.click(reintentar);
  expect(await screen.findByLabelText('Ana')).toBeInTheDocument();
});
