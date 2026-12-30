import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ResultadosPorConfirmar from './ResultadosPorConfirmar';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

const base = {
  partido: 'p1', fecha: '2027-03-06', competencia: { nombre: 'Liga' }, local: { nombre: 'Osos', marcador: 3 }, visitante: { nombre: 'Marvin', marcador: 1 },
  vence: '2027-03-08T21:00:00Z', respuesta: 'pendiente', motivo: '',
};
const montar = () => {
  let lista: any[] = [base];
  const enviado = jest.fn();
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op?.method !== 'POST') return lista;
    enviado(url, op.body);
    lista = op.body.respuesta === 'reclamado' ? [{ ...base, respuesta: 'reclamado', motivo: op.body.motivo }] : [];
    return { ok: true };
  });
  render(<ToastProvider><ResultadosPorConfirmar equipoId="e1" /></ToastProvider>);
  return enviado;
};
const visto = { equipo: 'e1', marcadorLocal: 3, marcadorVisitante: 1 };

it('confirma con un toque y desaparece', async () => {
  const enviado = montar();
  fireEvent.click(await screen.findByRole('button', { name: 'Está bien' }));
  await waitFor(() => expect(screen.queryByText('¿Está bien el resultado?')).toBeNull());
  expect(enviado).toHaveBeenCalledWith('/confirmaciones-resultado/p1/respuesta', { ...visto, respuesta: 'confirmado', motivo: '' });
});

it('para reclamar pide el motivo y después muestra que está en revisión', async () => {
  const enviado = montar();
  fireEvent.click(await screen.findByRole('button', { name: 'Está mal' }));
  expect(screen.getByRole('button', { name: 'Enviar reclamo' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('¿Qué está mal?'), { target: { value: ' Fue 3 a 2 ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar reclamo' }));
  expect(await screen.findByRole('button', { name: 'Retirar el reclamo' })).toBeInTheDocument();
  expect(enviado).toHaveBeenCalledWith('/confirmaciones-resultado/p1/respuesta', { ...visto, respuesta: 'reclamado', motivo: 'Fue 3 a 2' });
});
