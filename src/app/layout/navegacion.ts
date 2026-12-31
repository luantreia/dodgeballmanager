import type { PermisoEquipo } from '../hooks/usePermisos';
import { HomeIcon, CalendarDaysIcon, ShieldCheckIcon, ChartBarIcon, BoltIcon, TrophyIcon, UserCircleIcon } from '@heroicons/react/24/outline';

/**
 * Destinos de la navegación del DT, compartidos por la barra superior (escritorio) y la inferior
 * (celular), igual que en Overtime Public: cuatro principales con ícono + «Más» con el resto.
 * El plantel es una pestaña de Equipo.
 */
type Destino = { to: string; label: string; Icon: typeof HomeIcon; permiso?: PermisoEquipo };

const PRINCIPALES: Destino[] = [
  { to: '/dashboard', label: 'Inicio', Icon: HomeIcon },
  { to: '/partidos', label: 'Partidos', Icon: CalendarDaysIcon },
  { to: '/equipo', label: 'Equipo', Icon: ShieldCheckIcon },
  { to: '/estadisticas', label: 'Stats', Icon: ChartBarIcon, permiso: 'stats.view_private' },
];

const ENTRENAMIENTOS: Destino = { to: '/entrenamientos', label: 'Entrenamientos', Icon: BoltIcon, permiso: 'trainings.manage' };
const COMPETENCIAS: Destino = { to: '/competencias', label: 'Competencias', Icon: TrophyIcon };
const PERFIL: Destino = { to: '/perfil', label: 'Perfil', Icon: UserCircleIcon };

/** Sólo lo que le toca a cada rol. Quien no captura estadísticas pero entrena los tiene a mano, no en «Más». */
export const destinosDe = (puede: (p: PermisoEquipo) => boolean) => {
  const visible = (d: Destino) => !d.permiso || puede(d.permiso);
  const entrenaSolo = puede('trainings.manage') && !puede('stats.capture');
  const principales = (entrenaSolo ? PRINCIPALES.map((d) => (d.to === '/estadisticas' ? ENTRENAMIENTOS : d)) : PRINCIPALES).filter(visible);
  const secundarias = [COMPETENCIAS, entrenaSolo ? PRINCIPALES[3] : ENTRENAMIENTOS, PERFIL].filter(visible);
  return { principales, secundarias };
};
