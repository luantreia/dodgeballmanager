import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import LigasPorEmpezar from './LigasPorEmpezar';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
jest.mock('../../../shared/components/Toast/ToastProvider', () => {
  const addToast = jest.fn();
  return { useToast: () => ({ addToast }) };
});

test('bajarse pide confirmación y después la liga desaparece', async () => {
  let lista: object[] = [{ _id: 'p1', temporada: '2027', fechaInicio: '2027-03-07T00:00:00.000Z', competencia: { _id: 'c1', nombre: 'Liga Foam' }, organizacion: 'Asociación' }];
  (authFetch as jest.Mock).mockImplementation(async (_url: string, o?: object) => (o ? { partidosCancelados: 0 } : lista));
  const { container } = render(<LigasPorEmpezar equipoId="e1" />);
  expect(await screen.findByText('Asociación · Empieza el 7 de marzo')).toBeTruthy();
  expect((await axe(container)).violations).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'No participamos de Liga Foam 2027' }));
  expect(authFetch).toHaveBeenCalledTimes(1);
  lista = [];
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'No participamos' }));
  await waitFor(() => expect(screen.queryByText('Ligas por empezar')).toBeNull());
  expect(authFetch).toHaveBeenCalledWith('/participacion-temporada/p1/baja', { method: 'POST', body: {} });
});
