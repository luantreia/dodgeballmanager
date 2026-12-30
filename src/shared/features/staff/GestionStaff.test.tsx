import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import GestionStaff from './GestionStaff';
import { authFetch } from '../../utils/authFetch';

jest.mock('../../utils/authFetch', () => ({ authFetch: jest.fn() }));
jest.mock('../../components/Toast/ToastProvider', () => {
  const addToast = jest.fn();
  return { useToast: () => ({ addToast }) };
});

let miembros: object[];
const pedidos = () => (authFetch as jest.Mock).mock.calls.filter(([, o]) => o?.method).map(([url, o]) => [o.method, url, o.body]);
beforeEach(() => {
  miembros = [];
  (authFetch as jest.Mock).mockReset().mockImplementation(async (url: string, o?: object) => {
    if (o) return {};
    if (url.endsWith('/administradores')) return [{ _id: 'jefa', nombre: 'Jefa', email: 'j@x.com' }, { _id: 'otra', nombre: 'Otra', email: 'o@x.com' }];
    return url.endsWith('/miembros') ? { miembros } : [];
  });
});
const filaDe = async (nombre: string) => within((await screen.findAllByRole('listitem')).find((li) => li.textContent?.includes(nombre))!);

test('un admin puede figurar como DT, con su fecha de inicio', async () => {
  const { container } = render(<GestionStaff tipo="equipo" entidadId="e1" entidadNombre="Osos" />);
  fireEvent.click((await filaDe('Jefa')).getByRole('button', { name: 'Qué hace' }));
  expect(screen.queryByRole('checkbox', { name: /^Admin/ })).toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: /Director técnico/ }));
  fireEvent.change(screen.getByLabelText('Desde cuándo es Director técnico'), { target: { value: '2022-03-01' } });
  expect((await axe(container)).violations).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(pedidos()).toEqual([['POST', '/equipos/e1/miembros', { usuarioId: 'jefa', roles: ['entrenador'], inicios: { entrenador: '2022-03-01' } }]]));
});

test('al quitar a un admin que además es DT se cierra su etapa, y sólo se mandan las fechas que cambiaron', async () => {
  miembros = [
    { _id: 'm1', usuarioId: 'otra', rol: 'entrenador', estado: 'activo', inicios: { entrenador: '2023-01-05T00:00:00.000Z' } },
    { _id: 'm2', usuarioId: 'ana', usuario: { _id: 'ana', nombre: 'Ana' }, rol: 'video_analista', estado: 'activo', inicios: { video_analista: '2024-02-01T10:00:00.000Z' } },
  ];
  render(<GestionStaff tipo="equipo" entidadId="e1" entidadNombre="Osos" />);
  fireEvent.click((await filaDe('Ana')).getByRole('button', { name: 'Cambiar roles' }));
  expect((screen.getByLabelText('Desde cuándo es Videoanalista') as HTMLInputElement).value).toBe('2024-02-01');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(pedidos()).toEqual([['PUT', '/equipos/e1/miembros/ana', { roles: ['video_analista'], inicios: {} }]]));

  expect((await filaDe('Otra')).getByText('Director técnico')).toBeTruthy();
  fireEvent.click((await filaDe('Otra')).getByRole('button', { name: 'Quitar' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Quitar' }));
  await waitFor(() => expect(pedidos().slice(1).map(([m, u]) => m + ' ' + u)).toEqual(['DELETE /equipos/e1/miembros/otra', 'DELETE /equipos/e1/administradores/otra']));
});

test('en una organización no se pide función ni fecha', async () => {
  render(<GestionStaff tipo="organizacion" entidadId="o1" entidadNombre="ADA" />);
  await screen.findByText('Jefa');
  expect(screen.queryByRole('button', { name: 'Qué hace' })).toBeNull();
});
