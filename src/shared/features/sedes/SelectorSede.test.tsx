import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { authFetch } from '../../utils/authFetch';
import SelectorSede, { LUGAR_VACIO, lugarDe, lugarParaGuardar, textoLugar, type Lugar } from './SelectorSede';

jest.mock('../../utils/authFetch', () => ({ authFetch: jest.fn() }));

const SEDES = [
  { _id: 's1', nombre: 'Morán', canchas: ['Cancha 1', 'Cancha 2'], organizacion: { _id: 'club' }, compartidaCon: [{ organizacion: 'liga' }] },
  { _id: 's2', nombre: 'Don Orione', canchas: [], organizacion: null },
];
let ultimo: Lugar;
const Prueba = ({ inicial = LUGAR_VACIO }: { inicial?: Lugar }) => {
  const [v, setV] = useState(inicial);
  ultimo = v;
  return <SelectorSede value={v} onChange={setV} organizacionId="liga" />;
};
beforeEach(() => (authFetch as jest.Mock).mockResolvedValue(SEDES));

it('pone primero las sedes propias o prestadas y ofrece sus canchas', async () => {
  render(<Prueba />);
  const tuyas = await screen.findByRole('group', { name: 'Tus sedes' });
  expect(within(tuyas).getByRole('option', { name: 'Morán' })).toBeInTheDocument();
  expect(within(tuyas).queryByRole('option', { name: 'Don Orione' })).not.toBeInTheDocument();
  userEvent.selectOptions(screen.getByLabelText('Sede'), 's1');
  userEvent.selectOptions(screen.getByLabelText(/Cancha/), 'Cancha 2');
  expect(lugarParaGuardar(ultimo)).toEqual({ sede: 's1', cancha: 'Cancha 2' });
  // La cancha es de la sede anterior: no se arrastra.
  userEvent.selectOptions(screen.getByLabelText('Sede'), 's2');
  expect(lugarParaGuardar(ultimo)).toEqual({ sede: 's2', cancha: null });
});

it('deja escribir un lugar que no está cargado', async () => {
  render(<Prueba />);
  await screen.findByRole('option', { name: 'Morán' });
  userEvent.selectOptions(screen.getByLabelText('Sede'), 'otro');
  userEvent.type(screen.getByLabelText(/Lugar/), 'Plaza Irlanda');
  expect(lugarParaGuardar(ultimo)).toEqual({ sede: null, cancha: null, ubicacion: 'Plaza Irlanda' });
});

it('si las sedes no cargan, la guardada no se pierde', async () => {
  (authFetch as jest.Mock).mockRejectedValue(new Error('sin red'));
  render(<Prueba inicial={{ sede: 's1', cancha: 'Cancha 1', ubicacion: 'Morán' }} />);
  await screen.findByRole('status');
  expect(screen.getByRole('option', { name: 'Morán', selected: true } as any)).toBeInTheDocument();
  expect(lugarParaGuardar(ultimo)).toEqual({ sede: 's1', cancha: 'Cancha 1' });
});

it('lee y muestra el lugar de un partido', () => {
  const p = { sede: { _id: 's1', nombre: 'Morán' }, cancha: 'Cancha 1', ubicacion: 'moran' };
  expect(lugarDe(p)).toEqual({ sede: 's1', cancha: 'Cancha 1', ubicacion: 'moran' });
  expect(textoLugar(p)).toBe('Morán · Cancha 1');
  expect(textoLugar({ sede: null, ubicacion: 'Plaza' })).toBe('Plaza');
  expect(textoLugar({})).toBeUndefined();
});
