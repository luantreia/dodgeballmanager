import { useCallback } from 'react';
import { useEquipo } from '../providers/EquipoContext';

export type PermisoEquipo = 'stats.capture' | 'stats.view_private' | 'players.view_private' | 'lineup.manage' | 'trainings.manage' | 'team.*';

/** Qué puede hacer la persona en el equipo elegido. El backend valida igual: esto decide qué se muestra. */
export const usePermisos = () => {
  const { equipoSeleccionado } = useEquipo();
  const permisos = equipoSeleccionado?.misPermisos;
  const puede = useCallback(
    (permiso: PermisoEquipo) => !!permisos && (permisos.includes('team.*') || permisos.includes(permiso)),
    [permisos],
  );
  return { puede, esAdmin: puede('team.*') };
};
