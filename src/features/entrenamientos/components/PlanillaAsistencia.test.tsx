import { render, screen, within } from '@testing-library/react';
import PlanillaAsistencia, { resumenDe } from './PlanillaAsistencia';
import * as servicio from '../services/seguimientoService';

jest.mock('../services/seguimientoService', () => ({
  ...jest.requireActual('../services/seguimientoService'),
  getGrillaAsistencia: jest.fn(),
}));

const celda = (estado: 'presente' | 'tarde' | 'ausente' | 'justificado' | 'convocado', motivoFalta: 'lesion' | null = null) => ({ estado, motivoFalta });
const ana = {
  jugadorId: 'j1',
  jugador: 'Ana',
  celdas: { s1: celda('presente'), s2: celda('ausente', 'lesion'), s3: celda('justificado'), s4: celda('convocado') },
};

it('el porcentaje no cuenta justificados ni sin marcar', () => {
  expect(resumenDe(ana)).toEqual({ faltas: 1, valor: 0.5 });
  expect(resumenDe({ ...ana, celdas: { s1: celda('justificado') } })).toEqual({ faltas: 0, valor: null });
});

it('el resumen del celular muestra porcentaje, faltas y el motivo escrito', async () => {
  (servicio.getGrillaAsistencia as jest.Mock).mockResolvedValue({
    sesiones: ['s1', 's2', 's3', 's4'].map((_id, i) => ({ _id, fecha: `2026-12-0${i + 1}T20:00:00.000Z`, tipo: 'general', titulo: '' })),
    jugadores: [ana],
  });
  render(<PlanillaAsistencia equipoId="e1" version={0} />);
  const lista = within((await screen.findAllByRole('list'))[0]);
  expect(lista.getByText('50%')).toBeInTheDocument();
  expect(lista.getByText('1 falta')).toBeInTheDocument();
  expect(lista.getByText('Lesión')).toBeInTheDocument();
});
