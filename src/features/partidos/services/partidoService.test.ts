import { authFetch } from '../../../shared/utils/authFetch';
import { actualizarPartido, crearPartidoAmistoso } from './partidoService';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const fetchFalso = authFetch as jest.Mock;
const enviado = () => fetchFalso.mock.calls[0][1].body;

// CRA limpia los mocks antes de cada test: la respuesta se arma acá.
beforeEach(() => fetchFalso.mockReset().mockImplementation(async (_u: string, o: any) => ({ _id: 'p', estado: 'programado', ...o.body })));

const iso = new Date('2026-11-21T20:30').toISOString();

it('crear un amistoso guarda la hora, y sin hora queda sólo el día', async () => {
  const base = { equipoId: 'a', rival: 'B', rivalId: 'b', fecha: '2026-11-21' } as any;
  await crearPartidoAmistoso({ ...base, hora: '20:30' });
  expect(enviado().fecha).toBe(iso);
  fetchFalso.mockClear();
  const p = await crearPartidoAmistoso({ ...base, hora: '' });
  expect(enviado().fecha).toBe('2026-11-21');
  expect([p.fecha, p.hora]).toEqual(['2026-11-21', undefined]);
});

it('editar junta día y hora, y no manda un campo que el servidor ignora', async () => {
  await actualizarPartido('p', { fecha: '2026-11-21', hora: '20:30' });
  expect(enviado()).toEqual({ fecha: iso });
});
