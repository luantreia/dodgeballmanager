import { useNavigate } from 'react-router-dom';
import { BellIcon } from '@heroicons/react/24/outline';
import BarraNavegacion from '../../shared/components/BarraNavegacion';
import { useAuth } from '../providers/AuthContext';
import TeamSelector from '../../features/equipo/components/TeamSelector';
import CampanaAvisos from '../../features/notificaciones/components/CampanaAvisos';
import { usePendientesDelEquipo } from '../../shared/features/solicitudes/hooks/usePendientesDelEquipo';
import { usePermisos } from '../hooks/usePermisos';
import { destinosDe } from './navegacion';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const { principales, secundarias } = destinosDe(usePermisos().puede);
  const pendientes = usePendientesDelEquipo();

  return (
    <BarraNavegacion
      marca="DT"
      nombre="Overtime DT"
      bajada="Panel de entrenadores"
      inicio="/dashboard"
      // El equipo es el contexto de todo lo demás: visible en todos los anchos.
      contexto={
        isAuthenticated ? (
          <>
            <TeamSelector />
            <CampanaAvisos />
          </>
        ) : null
      }
      principales={principales}
      secundarias={[{ links: [{ to: '/notificaciones', label: 'Notificaciones', Icon: BellIcon, pendientes }, ...secundarias] }]}
      autenticado={isAuthenticated}
      cuenta={user?.nombre || user?.email}
      onSalir={() => {
        logout();
        navigate('/login');
      }}
    />
  );
}
