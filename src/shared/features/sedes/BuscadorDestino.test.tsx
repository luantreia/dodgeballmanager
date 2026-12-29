import { fireEvent, render, screen } from '@testing-library/react';
import BuscadorDestino from './BuscadorDestino';
import { authFetch } from '../../utils/authFetch';

jest.mock('../../utils/authFetch', () => ({ authFetch: jest.fn() }));
const mock = authFetch as jest.Mock;

const responder = (equipos: unknown) =>
  mock.mockImplementation((url: string) =>
    url.startsWith('/equipos') ? Promise.resolve(equipos) : Promise.resolve([{ _id: 'o1', nombre: 'Club Morán' }, { _id: 'o2', nombre: 'Otra' }]),
  );
const buscar = (texto: string) => fireEvent.change(screen.getByLabelText('Agregar equipo u organización'), { target: { value: texto } });

it('ofrece equipos (respuesta paginada) y organizaciones, y avisa cuál se eligió', async () => {
  responder({ items: [{ _id: 'e1', nombre: 'MORAN' }], total: 1 });
  const onElegir = jest.fn();
  render(<BuscadorDestino excluir={[]} onElegir={onElegir} />);
  buscar('moran');
  fireEvent.click(await screen.findByRole('button', { name: /MORAN/ }));
  expect(mock).toHaveBeenCalledWith('/equipos?search=moran&limit=20');
  expect(onElegir).toHaveBeenCalledWith({ tipo: 'equipo', id: 'e1', nombre: 'MORAN' });
});

it('encuentra organizaciones sin importar los acentos y no ofrece las excluidas', async () => {
  responder({ items: [{ _id: 'e1', nombre: 'MORAN' }], total: 1 });
  render(<BuscadorDestino excluir={[{ tipo: 'equipo', id: 'e1' }]} onElegir={jest.fn()} />);
  buscar('moran');
  expect(await screen.findByRole('button', { name: /Club Morán/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /MORAN/ })).not.toBeInTheDocument();
});

it('dice cuando no hay resultados', async () => {
  responder({ items: [], total: 0 });
  render(<BuscadorDestino excluir={[]} onElegir={jest.fn()} />);
  buscar('zzz');
  expect(await screen.findByText(/No encontramos otro equipo/)).toBeInTheDocument();
});
