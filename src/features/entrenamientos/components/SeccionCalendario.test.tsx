import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SeccionCalendario from './SeccionCalendario';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';
import type { EntrenamientoResumen } from '../services/entrenamientoService';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const pedir = authFetch as jest.Mock;

const horario = { _id: 'h1', diaSemana: 'martes', horaInicio: '20:00', horaFin: '21:30', lugar: 'Club', tipo: 'general', desde: '2020-01-01', hasta: null, excepciones: [] };
const enUnRato = new Date(Date.now() + 60 * 60 * 1000);
const sesion = {
  _id: 's1', equipo: 'e1', fecha: enUnRato.toISOString(), duracionMinutos: 90, lugar: 'Club', tipo: 'general', estado: 'programado', titulo: '', notas: '',
  origenRecurrente: 'h1', asistencia: { convocado: 10, presente: 0, tarde: 0, ausente: 0, justificado: 0 }, respuestas: { voy: 6, no_voy: 1 },
} as EntrenamientoResumen;

const montar = async (puedeEditar = true, entrenamientos: EntrenamientoResumen[] = []) => {
  pedir.mockReset();
  pedir.mockImplementation(async (ruta: string, init?: { method?: string }) => {
    if (init?.method) return { horarios: [], entrenamientos: 8 };
    return ruta.includes('/horarios') ? { horarios: [horario] } : [];
  });
  render(
    <ToastProvider><MemoryRouter>
      <SeccionCalendario equipoId="e1" puedeEditar={puedeEditar} entrenamientos={entrenamientos} cargando={false} onCambio={jest.fn()} onAsistencia={jest.fn()} onEliminar={jest.fn()} />
    </MemoryRouter></ToastProvider>,
  );
  await screen.findByText('Los martes, 20:00 a 21:30');
};
const envios = () => pedir.mock.calls.filter(([, init]) => init?.method);

describe('calendario de entrenamientos', () => {
  it('crea un horario que se repite varios días', async () => {
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo entrenamiento' }));
    const modal = within(await screen.findByRole('dialog'));
    fireEvent.click(modal.getByRole('button', { name: 'Todas las semanas' }));
    const elegidos = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((n) => modal.getByRole('button', { name: n }));
    elegidos.filter((b) => b.getAttribute('aria-pressed') === 'true').forEach((b) => fireEvent.click(b));
    fireEvent.click(modal.getByRole('button', { name: 'Martes' }));
    fireEvent.click(modal.getByRole('button', { name: 'Jueves' }));
    fireEvent.click(modal.getByRole('button', { name: 'Crear y avisar' }));
    await waitFor(() => expect(envios()).toHaveLength(1));
    const [ruta, init] = envios()[0];
    expect(ruta).toBe('/entrenamientos/horarios');
    expect(init.body).toMatchObject({ equipo: 'e1', dias: ['martes', 'jueves'], horaInicio: '20:00', horaFin: '21:30' });
    expect(init.body.zonaHoraria).toBeTruthy();
  });

  it('se puede abrir a gente nueva, pero hay que decir dónde', async () => {
    await montar();
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo entrenamiento' }));
    const modal = within(await screen.findByRole('dialog'));
    expect(modal.queryByLabelText('Abierto a gente nueva')).toBeNull();
    fireEvent.click(modal.getByRole('button', { name: 'Todas las semanas' }));
    const casilla = modal.getByRole('checkbox', { name: /Abierto a gente nueva/ });
    expect((casilla as HTMLInputElement).checked).toBe(false);
    fireEvent.click(casilla);
    fireEvent.click(modal.getByRole('button', { name: 'Crear y avisar' }));
    expect((await modal.findByRole('alert')).textContent).toMatch(/elegí dónde/);
    fireEvent.change(modal.getByLabelText(/^Dónde/), { target: { value: 'Club' } });
    fireEvent.click(modal.getByRole('button', { name: 'Crear y avisar' }));
    await waitFor(() => expect(envios()).toHaveLength(1));
    expect(envios()[0][1].body).toMatchObject({ abierto: true, lugar: 'Club' });
  });

  it('suspender un día avisa antes y sólo cancela ese día', async () => {
    await montar(true, [sesion]);
    fireEvent.click(screen.getByText('6 van'));
    fireEvent.click(screen.getByRole('button', { name: 'Suspender este día' }));
    expect(envios()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Sí, suspender' }));
    await waitFor(() => expect(envios()).toHaveLength(1));
    expect(envios()[0]).toEqual(['/entrenamientos/s1', { method: 'PUT', body: { estado: 'cancelado' } }]);
  });

  it('muestra como previsto lo que todavía no se agendó', async () => {
    await montar();
    const previstos = () => screen.queryAllByLabelText('Se repite todas las semanas').length;
    expect(previstos()).toBe(0);
    for (let i = 0; i < 6; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }));
    expect(previstos()).toBe(1);
  });

  it('quien no organiza entrenamientos sólo mira', async () => {
    await montar(false, [sesion]);
    expect(screen.queryByRole('button', { name: 'Nuevo entrenamiento' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cambiar' })).toBeNull();
    fireEvent.click(screen.getByText('6 van'));
    expect(screen.queryByRole('button', { name: 'Suspender este día' })).toBeNull();
  });
});
