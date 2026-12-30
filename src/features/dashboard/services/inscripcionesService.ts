import { authFetch } from '../../../shared/utils/authFetch';

export type InscripcionPorEmpezar = {
  _id: string;
  temporada: string;
  fechaInicio: string;
  competencia: { _id: string; nombre?: string };
  organizacion: string | null;
};

/** Temporadas en las que está el equipo y de las que todavía se puede bajar. */
export const listarPorEmpezar = (equipoId: string) =>
  authFetch<InscripcionPorEmpezar[]>(`/participacion-temporada/por-empezar?equipo=${equipoId}`);

export const avisarQueNoParticipa = (id: string) =>
  authFetch<{ partidosCancelados: number }>(`/participacion-temporada/${id}/baja`, { method: 'POST', body: {} });
