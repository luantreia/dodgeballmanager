import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import GestionAfiliaciones from './GestionAfiliaciones';
import PedidosAfiliacion from './PedidosAfiliacion';
import { authFetch } from '../../utils/authFetch';

jest.mock('../../utils/authFetch', () => ({ authFetch: jest.fn() }));
jest.mock('../../components/Toast/ToastProvider', () => {
  const addToast = jest.fn();
  return { useToast: () => ({ addToast }) };
});

const item = (_id: string, lado: string, nombre: string, tipo: string) => ({
  _id, lado, otro: { _id: `x-${_id}`, nombre, imagen: null, tipo }, desde: '2026-12-01T12:00:00.000Z', vence: '2027-01-20T12:00:00.000Z',
});
let datos: { recibidas: object[]; enviadas: object[]; activas: object[] };
const pedidos = () => (authFetch as jest.Mock).mock.calls.filter(([, o]) => o?.method).map(([url, o]) => [url, o.body]);
let sugeridas: object[] = [];
beforeEach(() => {
  sugeridas = [];
  datos = { recibidas: [], enviadas: [], activas: [] };
  (authFetch as jest.Mock).mockReset().mockImplementation(async (url: string, o?: object) => {
    if (o) return { estado: 'pendiente' };
    if (url.startsWith('/afiliaciones/gestion')) return datos;
    if (url.startsWith('/afiliaciones/sugerencias')) return sugeridas;
    if (url === '/organizaciones') return [{ _id: 'o1', nombre: 'Asociación' }, { _id: 'o2', nombre: 'Federación' }];
    return { items: [{ _id: 'e1', nombre: 'Osos' }, { _id: 'e2', nombre: 'Águilas' }] };
  });
});

test('la organización invita a un equipo y no se ofrece a sí misma', async () => {
  const { container } = render(<GestionAfiliaciones tipo="organizacion" entidadId="o1" entidadNombre="Asociación" />);
  await screen.findByText('Todavía no hay afiliaciones.');
  fireEvent.click(screen.getByRole('button', { name: 'Invitar' }));
  await screen.findByRole('button', { name: /Osos/ });
  expect(screen.queryByRole('button', { name: /^Asociación/ })).toBeNull();
  expect((await axe(container)).violations).toEqual([]);
  fireEvent.change(screen.getByLabelText('Equipo u organización'), { target: { value: 'aguilas' } });
  expect(screen.queryByRole('button', { name: /Osos/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Águilas/ }));
  await waitFor(() => expect(pedidos()).toEqual([['/afiliaciones', { lado: 'organizacion', organizacion: 'o1', equipo: 'e2' }]]));
});

test('el equipo pide afiliarse sólo a organizaciones', async () => {
  render(<GestionAfiliaciones tipo="equipo" entidadId="e1" entidadNombre="Osos" />);
  fireEvent.click(screen.getByRole('button', { name: 'Afiliarse' }));
  fireEvent.click(await screen.findByRole('button', { name: /Federación/ }));
  await waitFor(() => expect(pedidos()).toEqual([['/afiliaciones', { lado: 'afiliado', organizacion: 'o2', equipo: 'e1' }]]));
});

test('cortar pide confirmación y manda el lado propio', async () => {
  datos.activas = [item('a1', 'afiliado', 'Federación', 'organizacion'), item('a2', 'organizacion', 'Osos', 'equipo')];
  render(<GestionAfiliaciones tipo="organizacion" entidadId="o1" entidadNombre="Asociación" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Cortar: Osos' }));
  expect(pedidos()).toEqual([]);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cortar' }));
  await waitFor(() => expect(pedidos()).toEqual([['/afiliaciones/a2/fin', { lado: 'organizacion' }]]));
});

test('en Inicio aparece sólo si hay pedidos, y se acepta ahí mismo', async () => {
  datos.recibidas = [item('a1', 'organizacion', 'Osos', 'equipo')];
  render(<PedidosAfiliacion tipo="organizacion" entidadId="o1" />);
  const aceptar = await screen.findByRole('button', { name: 'Aceptar a Osos' });
  datos.recibidas = [];
  fireEvent.click(aceptar);
  await waitFor(() => expect(screen.queryByText('Un pedido de afiliación')).toBeNull());
  expect(pedidos()).toEqual([['/afiliaciones/a1/respuesta', { acepta: true }]]);
});

test('elige qué se muestra, y avisa si el otro lado lo ocultó', async () => {
  const no = { actividades: false, sedes: false };
  datos.activas = [
    { ...item('a1', 'organizacion', 'Club', 'organizacion'), oculta: no, ocultaElOtro: { ...no, sedes: true } },
    { ...item('a2', 'organizacion', 'Osos', 'equipo'), oculta: no, ocultaElOtro: no },
  ];
  const { container } = render(<GestionAfiliaciones tipo="organizacion" entidadId="o1" entidadNombre="Asociación" />);
  // Un equipo sólo aporta sedes.
  expect((await screen.findByRole('button', { name: /muestra con Osos/ })).textContent).toContain('Se ven sus sedes.');
  const boton = screen.getByRole('button', { name: /muestra con Club/ });
  expect(boton.textContent).toContain('Se ven sus actividades.');
  fireEvent.click(boton);
  expect(screen.getByText(/Club eligió no mostrarlas/)).toBeTruthy();
  expect((await axe(container)).violations).toEqual([]);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Actividades públicas' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(pedidos()).toEqual([['/afiliaciones/a1/visibilidad', { lado: 'organizacion', oculta: { actividades: true, sedes: false } }]]));
});

test('el equipo le da permiso a la organización para administrarlo, y se lo saca', async () => {
  datos.activas = [{ ...item('a1', 'afiliado', 'Asociación', 'organizacion'), gestiona: false }];
  const { container, unmount } = render(<GestionAfiliaciones tipo="equipo" entidadId="e1" entidadNombre="Osos" />);
  fireEvent.click(await screen.findByRole('button', { name: /No administra tu equipo/ }));
  expect(screen.getByText(/no puede borrar el equipo/)).toBeTruthy();
  expect((await axe(container)).violations).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Dar permiso' }));
  await waitFor(() => expect(pedidos()).toEqual([['/afiliaciones/a1/gestion', { lado: 'afiliado', activa: true }]]));
  unmount();

  datos.activas = [{ ...item('a1', 'afiliado', 'Asociación', 'organizacion'), gestiona: true }];
  render(<GestionAfiliaciones tipo="equipo" entidadId="e1" entidadNombre="Osos" />);
  fireEvent.click(await screen.findByRole('button', { name: /Puede administrar tu equipo/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Sacar permiso' }));
  await waitFor(() => expect(pedidos()[1]).toEqual(['/afiliaciones/a1/gestion', { lado: 'afiliado', activa: false }]));
});

test('la organización ve cuáles administra y sólo puede dejar de hacerlo', async () => {
  datos.activas = [
    { ...item('a1', 'organizacion', 'Osos', 'equipo'), gestiona: true },
    { ...item('a2', 'organizacion', 'Águilas', 'equipo'), gestiona: false },
  ];
  render(<GestionAfiliaciones tipo="organizacion" entidadId="o1" entidadNombre="Asociación" />);
  const botones = await screen.findAllByRole('button', { name: /Administrás este equipo/ });
  expect(botones).toHaveLength(1);
  fireEvent.click(botones[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Dejar de administrar' }));
  await waitFor(() => expect(pedidos()).toEqual([['/afiliaciones/a1/gestion', { lado: 'organizacion', activa: false }]]));
});

test('sugiere las organizaciones y los equipos de la liga; al buscar muestra a todos', async () => {
  sugeridas = [
    { _id: 'o9', nombre: 'Club Morán', tipo: 'organizacion', relacion: ['Aurinegro', 'Morán'] },
    { _id: 'e9', nombre: 'Morán', tipo: 'equipo', relacion: ['Club Morán'] },
  ];
  const { container } = render(<GestionAfiliaciones tipo="organizacion" entidadId="o1" entidadNombre="Asociación" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Invitar' }));
  const club = await screen.findByRole('button', { name: /Con Aurinegro, Morán/ });
  expect(screen.getByRole('button', { name: /Pertenece a Club Morán/ })).toBeTruthy();
  expect((await axe(container)).violations).toEqual([]);
  fireEvent.change(screen.getByLabelText('Equipo u organización'), { target: { value: 'osos' } });
  expect(screen.queryByText('Equipos de tus ligas')).toBeNull();
  expect(await screen.findByRole('button', { name: /Osos/ })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Equipo u organización'), { target: { value: '' } });
  expect(club).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Con Aurinegro, Morán/ }));
  await waitFor(() => expect(pedidos()).toEqual([['/afiliaciones', { lado: 'organizacion', organizacion: 'o1', afiliada: 'o9' }]]));
});
