// Botón de aprobar con verificación de permisos

import React, { useEffect, useState } from 'react';
import { getSolicitudAprobadores } from '../../solicitudes/services/solicitudesEdicionService';
import { useToast } from '../../../components/Toast/ToastProvider';
import type { ISolicitudEdicion } from '../../solicitudes/types/solicitudesEdicion';
import { useHaySeleccion } from './SeleccionAprobacion';

interface AprobarButtonProps {
  solicitud: ISolicitudEdicion;
  accionando: string | null;
  onAprobar: () => void;
  disabled?: boolean;
}

export const AprobarButton: React.FC<AprobarButtonProps> = ({
  solicitud,
  accionando,
  onAprobar,
  disabled = false,
}) => {
  const { addToast } = useToast();
  const [puedeAprobar, setPodeAprobar] = useState<boolean | null>(null);
  const [loadingAprobadores, setLoadingAprobadores] = useState(false);
  // Por qué no se puede aprobar, en palabras (lo arma el backend: quién sí puede, o que ya se resolvió).
  const [motivo, setMotivo] = useState<string | null>(null);
  const haySeleccion = useHaySeleccion(solicitud._id);

  const permiso = (solicitud as { permiso?: { puedeAprobar: boolean; motivo?: string | null } }).permiso;

  // Verificar si el usuario puede aprobar esta solicitud
  useEffect(() => {
    // Si no está pendiente, no puede aprobar
    if (solicitud.estado !== 'pendiente') {
      setPodeAprobar(false);
      return;
    }

    // La lista ya lo trae resuelto; sólo se pregunta si la fila vino de otro lado.
    if (permiso) {
      setPodeAprobar(permiso.puedeAprobar);
      setMotivo(permiso.motivo ?? null);
      return;
    }

    let mounted = true;

    const cargar = async () => {
      setLoadingAprobadores(true);
      try {
        const res = await getSolicitudAprobadores(solicitud._id);
        if (mounted) {
          setPodeAprobar(res.puedeAprobar);
          setMotivo((res as { motivo?: string | null }).motivo ?? null);
        }
      } catch {
        if (mounted) setPodeAprobar(false);
      } finally {
        if (mounted) setLoadingAprobadores(false);
      }
    };

    void cargar();

    return () => { mounted = false; };
  }, [solicitud._id, solicitud.estado, permiso]);

  const handleClick = () => {
    if (puedeAprobar === false) {
      addToast({
        type: 'info',
        title: 'No autorizado',
        message: motivo ?? 'No estás habilitado para aprobar esta solicitud.'
      });
      return;
    }
    onAprobar();
  };

  const isDisabled = disabled || accionando === solicitud._id || solicitud.estado !== 'pendiente' || loadingAprobadores;

  return (
    <span className="inline-flex flex-col items-start gap-0.5">
    <button
      disabled={isDisabled}
      onClick={handleClick}
      className={`rounded px-3 py-1 text-xs font-semibold text-white transition-colors ${
        puedeAprobar === false
          ? 'bg-slate-400 cursor-not-allowed'
          : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300'
      }`}
      title={puedeAprobar === false ? motivo ?? 'No podés aprobar esta solicitud' : 'Aprobar solicitud'}
    >
      {loadingAprobadores ? '...' : haySeleccion ? 'Aprobar selección' : 'Aprobar'}
    </button>
    {puedeAprobar === false && motivo ? (
      <span className="max-w-[16rem] text-2xs leading-snug text-slate-500">{motivo}</span>
    ) : null}
    </span>
  );
};

export default AprobarButton;
