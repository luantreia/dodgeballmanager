import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormularioSede from './FormularioSede';
import { leerPunto } from './ubicacion';

jest.mock('./MapaUbicacion', () => ({
  __esModule: true,
  default: ({ punto, onChange }: any) => (
    <button type="button" onClick={() => onChange({ lat: -34.1234567, lng: -58.7654321 })}>
      {punto ? `pin ${punto.lat},${punto.lng}` : 'sin pin'}
    </button>
  ),
}));

const LUGAR = {
  place_id: 1,
  lat: '-34.5897271',
  lon: '-58.4910269',
  name: 'Club Social y Deportivo Morán',
  display_name: 'Club Social y Deportivo Morán, 2446, Pedro Morán, Agronomía, Buenos Aires, Argentina',
  address: { road: 'Pedro Morán', house_number: '2446', suburb: 'Agronomía', city: 'Buenos Aires' },
};
const buscador = () => screen.getByPlaceholderText(/enlace de Google Maps/);
const original = global.fetch;
afterEach(() => {
  global.fetch = original;
});

describe('leerPunto', () => {
  it.each([
    ['-34.589727, -58.491027', { lat: -34.589727, lng: -58.491027 }],
    ['https://www.google.com/maps/place/Club/@-34.6,-58.5,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d-34.589727!4d-58.491027!16s', { lat: -34.589727, lng: -58.491027 }],
    ['https://www.google.com/maps/@-34.6,-58.5,17z', { lat: -34.6, lng: -58.5 }],
    ['https://maps.google.com/?q=-34.6%2C-58.5', { lat: -34.6, lng: -58.5 }],
  ])('lee %s', (texto, punto) => expect(leerPunto(texto)).toEqual(punto));

  it.each(['Pedro Morán 2446', 'https://maps.app.goo.gl/abc123', '-134.5, -58.4', ''])('no inventa un punto con "%s"', (t) =>
    expect(leerPunto(t)).toBeNull()
  );
});

describe('FormularioSede', () => {
  it('busca, marca el lugar elegido y completa la dirección vaga', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => [LUGAR] }) as any;
    const onGuardar = jest.fn().mockResolvedValue(undefined);
    render(<FormularioSede inicial={{ nombre: 'Morán', direccion: 'Buenos Aires', canchas: ['1', '2'] }} textoGuardar="Guardar" onGuardar={onGuardar} />);
    userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    userEvent.click(await screen.findByRole('button', { name: /Club Social y Deportivo Morán/ }));
    userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(onGuardar).toHaveBeenCalledWith({
        nombre: 'Morán',
        direccion: 'Pedro Morán 2446, Agronomía, Buenos Aires',
        canchas: ['1', '2'],
        coordenadas: { lat: -34.589727, lng: -58.491027 },
      })
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled());
  });

  it('marca tocando el mapa y no pisa una dirección con número', async () => {
    const onGuardar = jest.fn().mockResolvedValue(undefined);
    render(<FormularioSede inicial={{ nombre: 'Lynch', direccion: 'Victorino de la Plaza 525' }} textoGuardar="Guardar" onGuardar={onGuardar} />);
    userEvent.click(await screen.findByText('sin pin'));
    userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(onGuardar).toHaveBeenCalledWith(
        expect.objectContaining({ direccion: 'Victorino de la Plaza 525', coordenadas: { lat: -34.123457, lng: -58.765432 } })
      )
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled());
  });

  it('sin punto no manda coordenadas, y si falla conserva lo escrito', async () => {
    const onGuardar = jest.fn().mockRejectedValue(new Error('No tenés permisos'));
    render(<FormularioSede textoGuardar="Crear sede" onGuardar={onGuardar} />);
    userEvent.type(screen.getByLabelText('Nombre'), 'Club Nuevo');
    userEvent.click(screen.getByRole('button', { name: 'Crear sede' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No tenés permisos');
    expect(onGuardar).toHaveBeenCalledWith({ nombre: 'Club Nuevo', direccion: '', canchas: [] });
    expect(screen.getByLabelText('Nombre')).toHaveValue('Club Nuevo');
  });

  it('muestra más opciones sin repetir y avisa cuando no hay más', async () => {
    const otro = { ...LUGAR, place_id: 2, name: 'Otro Morán' };
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => [LUGAR] })
      .mockResolvedValueOnce({ ok: true, json: async () => [LUGAR, otro] })
      .mockResolvedValueOnce({ ok: true, json: async () => [] }) as any;
    render(<FormularioSede inicial={{ nombre: 'Morán' }} textoGuardar="Guardar" onGuardar={jest.fn()} />);
    userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    userEvent.click(await screen.findByRole('button', { name: 'Ver más opciones' }));
    await screen.findByRole('button', { name: /Otro Morán/ });
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect((global.fetch as jest.Mock).mock.calls[1][0]).toContain('exclude_place_ids=1');
    userEvent.click(screen.getByRole('button', { name: 'Ver más opciones' }));
    expect(await screen.findByText('No hay más opciones para esa búsqueda.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver más opciones' })).not.toBeInTheDocument();
  });

  it('busca cerca del pin, ordena por distancia y permite cambiar de opción', async () => {
    const nodo = (id: number, name: string, lat: number, calle: string) => ({
      type: 'node', id, lat, lon: -58.5, tags: { name, ...(calle ? { 'addr:street': calle, 'addr:housenumber': '10', 'addr:city': 'Morón' } : {}) },
    });
    global.fetch = jest.fn(async (url: string) => ({
      ok: true,
      json: async () =>
        url.includes('overpass')
          ? { elements: [nodo(1, 'Club Lejano', -34.605, 'Lejos'), nodo(2, 'Club Cercano', -34.601, '')] }
          : { address: { road: 'Cerca', house_number: '5' } },
    })) as any;
    render(<FormularioSede inicial={{ coordenadas: { lat: -34.6, lng: -58.5 } }} textoGuardar="Guardar" onGuardar={jest.fn()} />);
    userEvent.click(screen.getByRole('button', { name: 'Buscar cerca del pin' }));
    expect(await screen.findByText(/El pin está en Cerca 5/)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((x) => x.textContent)).toEqual(['Club CercanoA 110 m', 'Club LejanoA 560 m · Lejos 10, Morón']);

    userEvent.click(screen.getByRole('button', { name: /Club Cercano/ }));
    await waitFor(() => expect(screen.getByLabelText('Dirección')).toHaveValue('Cerca 5'));
    userEvent.click(screen.getByRole('button', { name: /Club Lejano/ }));
    expect(screen.getByLabelText('Dirección')).toHaveValue('Lejos 10, Morón');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Club Lejano');
    expect(await screen.findByText('pin -34.605,-58.5')).toBeInTheDocument();
  });

  it('un enlace corto no se busca y se explica qué hacer', async () => {
    global.fetch = jest.fn() as any;
    render(<FormularioSede textoGuardar="Crear sede" onGuardar={jest.fn()} />);
    await screen.findByText('sin pin');
    userEvent.type(buscador(), 'https://maps.app.goo.gl/abc{enter}');
    expect(screen.getByRole('status')).toHaveTextContent('Ese enlace no trae la ubicación');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
