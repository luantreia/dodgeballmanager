import { useCallback, useEffect, useRef, useState } from 'react';
import { getArbitrajeDelEquipo, type ArbitrajeDelEquipo } from './arbitrajeService';

/** Lo que le toca arbitrar al equipo. Al cambiar de equipo no deja a la vista lo del anterior. */
export function useArbitrajeEquipo(equipoId?: string) {
  const [datos, setDatos] = useState<ArbitrajeDelEquipo | null>(null);
  const [error, setError] = useState(false);
  const vigente = useRef(equipoId);
  vigente.current = equipoId;

  const recargar = useCallback(async () => {
    if (!equipoId) return;
    try {
      const nuevos = await getArbitrajeDelEquipo(equipoId);
      if (vigente.current !== equipoId) return;
      setDatos(nuevos);
      setError(false);
    } catch {
      if (vigente.current === equipoId) setError(true);
    }
  }, [equipoId]);

  useEffect(() => {
    setDatos(null);
    setError(false);
    void recargar();
  }, [recargar]);

  return { datos, error, recargar };
}
