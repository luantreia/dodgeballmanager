import { HomeIcon, ClipboardDocumentListIcon, ShieldCheckIcon, ChartBarIcon, BoltIcon, UserCircleIcon } from '@heroicons/react/24/outline';

/**
 * Destinos de la navegación del DT, compartidos por la barra superior (escritorio) y la inferior
 * (celular), igual que en Overtime Public: cuatro principales con ícono + «Más» con el resto.
 * El plantel es una pestaña de Equipo y las competencias una pestaña de Partidos.
 */
export const PRINCIPALES = [
  { to: '/dashboard', label: 'Inicio', Icon: HomeIcon },
  { to: '/partidos', label: 'Partidos', Icon: ClipboardDocumentListIcon },
  { to: '/equipo', label: 'Equipo', Icon: ShieldCheckIcon },
  { to: '/estadisticas', label: 'Stats', Icon: ChartBarIcon },
];

export const SECUNDARIAS = [
  { to: '/entrenamientos', label: 'Entrenamientos', Icon: BoltIcon },
  { to: '/perfil', label: 'Perfil', Icon: UserCircleIcon },
];
