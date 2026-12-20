import { authFetch } from '../../../shared/utils/authFetch';

export type TemporadaOpcion = {
  _id: string;
  nombre: string;
  fechaInicio?: string;
  fechaFin?: string;
  competencia?: string;
};

export async function opcionesTemporadasParaEquipo(equipoId: string, q?: string): Promise<TemporadaOpcion[]> {
  const params = new URLSearchParams();
  params.set('equipo', equipoId);
  if (q) params.set('q', q);
  return authFetch<TemporadaOpcion[]>(`/participacion-temporada/opciones?${params.toString()}`);
}

/**
 * Las claves tienen que ser equipoId/temporadaId: es lo que leen el backend al resolver quién
 * aprueba y al aplicar la solicitud (y lo que ya manda Organizaciones). Con equipo/temporada la
 * competencia no veía el pedido y aprobarlo fallaba con "equipoId y temporadaId requeridos".
 * observaciones es el mensaje opcional del DT, que se guarda en la participación.
 */
export async function crearSolicitudParticipacionTemporada(temporadaId: string, equipoId: string, observaciones?: string) {
  return authFetch<{ _id: string }>(`/solicitudes-edicion`, {
    method: 'POST',
    body: {
      tipo: 'participacion-temporada-crear',
      entidad: null,
      datosPropuestos: {
        temporadaId,
        equipoId,
        ...(observaciones?.trim() ? { observaciones: observaciones.trim() } : {}),
      },
    },
  });
}
