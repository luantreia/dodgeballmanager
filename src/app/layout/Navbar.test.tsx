import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Navbar from './Navbar';

const mockLogout = jest.fn();
const mockNavigate = jest.fn();
let mockAutenticado = true;
let mockPendientes = 0;

jest.mock('../providers/AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: mockAutenticado, logout: mockLogout }),
}));

jest.mock('../providers/EquipoContext', () => ({
  useEquipo: () => ({ equipoSeleccionado: { id: 'e1', misPermisos: ['team.*'] } }),
}));

jest.mock('../../shared/features/solicitudes/hooks/usePendientesDelEquipo', () => ({
  usePendientesDelEquipo: () => mockPendientes,
}));

jest.mock('../../features/equipo/components/TeamSelector', () => () => null);
jest.mock('../../features/notificaciones/components/CampanaAvisos', () => () => null);

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

// Hay dos «Más»: el de escritorio y el de la barra del celular (CSS muestra uno).
const botonMas = () => screen.getAllByRole('button', { name: /Más/ })[1];

const montar = (ruta = '/dashboard') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <Navbar />
    </MemoryRouter>,
  );

beforeEach(() => {
  mockAutenticado = true;
  mockPendientes = 0;
  mockLogout.mockClear();
  mockNavigate.mockClear();
});

describe('Navbar', () => {
  it('muestra los cuatro destinos del día a día y el botón Más', () => {
    montar();
    const nav = screen.getByRole('navigation', { name: /navegación principal/i });

    expect(within(nav).getByRole('link', { name: /Inicio/ })).toHaveAttribute('href', '/dashboard');
    expect(within(nav).getByRole('link', { name: /Partidos/ })).toHaveAttribute('href', '/partidos');
    expect(within(nav).getByRole('link', { name: /Equipo/ })).toHaveAttribute('href', '/equipo');
    expect(within(nav).getByRole('link', { name: /Stats/ })).toHaveAttribute('href', '/estadisticas');
    expect(within(nav).getByRole('button', { name: /Más/ })).toBeInTheDocument();
  });

  it('marca la sección activa según la ruta', () => {
    montar('/estadisticas');
    const nav = screen.getByRole('navigation', { name: /navegación principal/i });
    // `NavLink` marca la activa con aria-current, que es lo que anuncia un lector de pantalla.
    expect(within(nav).getByRole('link', { name: /Stats/ })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: /Inicio/ })).not.toHaveAttribute('aria-current');
  });

  it('el panel Más abre el resto de las secciones y cierra al elegir una', () => {
    montar();
    const mas = botonMas();

    expect(screen.queryByRole('link', { name: /Entrenamientos/ })).not.toBeInTheDocument();

    fireEvent.click(mas);
    expect(mas).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: /Perfil/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Entrenamientos/ }));
    expect(mas).toHaveAttribute('aria-expanded', 'false');
  });

  it('avisa de pendientes sin obligar a abrir el panel', () => {
    mockPendientes = 3;
    montar();

    expect(within(botonMas()).getByText('3 pendientes')).toBeInTheDocument();
  });

  it('cerrar sesión desde el panel desloguea y manda al login', () => {
    montar();
    fireEvent.click(botonMas());
    fireEvent.click(screen.getByRole('button', { name: /Cerrar sesión/ }));

    expect(mockLogout).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  it('sin sesión no se dibuja', () => {
    mockAutenticado = false;
    montar();
    expect(screen.queryByRole('navigation', { name: /navegación principal/i })).not.toBeInTheDocument();
  });
});
