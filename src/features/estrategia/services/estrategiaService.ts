import { authFetch } from '../../../shared/utils/authFetch';
import type { EjercicioObjetivo } from '../../../shared/types/modelos.generado';

export type { EjercicioObjetivo };

export const OBJETIVOS: Record<EjercicioObjetivo, string> = {
  tiro: 'Tiro',
  atrape: 'Catch',
  bloqueo: 'Bloqueo',
  esquive: 'Esquive',
  transicion: 'Transición',
  opening_rush: 'Opening rush',
  fisico: 'Físico',
  otro: 'Otro',
};

export type Ejercicio = {
  _id: string;
  nombre: string;
  objetivo: EjercicioObjetivo;
  minutos: number;
  descripcion: string;
  activo: boolean;
};
export type DatosEjercicio = Omit<Ejercicio, '_id'>;

export type Formacion = {
  _id: string;
  nombre: string;
  notas: string;
  jugadores: Array<{ jugadorId: string; jugador: string }>;
  /** Sets con los seis en cancha, según las estadísticas cargadas. */
  historial: { sets: number; ganados: number };
};
export type DatosFormacion = { nombre: string; notas: string; jugadores: string[] };

const BASE = '/estrategia';
const q = (equipoId: string) => `equipo=${encodeURIComponent(equipoId)}`;

export const listarEjercicios = async (equipoId: string) =>
  (await authFetch<{ ejercicios: Ejercicio[] }>(`${BASE}/ejercicios?${q(equipoId)}`)).ejercicios ?? [];
export const guardarEjercicio = (equipo: string, datos: Partial<DatosEjercicio>, id?: string) =>
  id
    ? authFetch<Ejercicio>(`${BASE}/ejercicios/${id}`, { method: 'PUT', body: datos })
    : authFetch<Ejercicio>(`${BASE}/ejercicios`, { method: 'POST', body: { equipo, ...datos } });

export const listarFormaciones = async (equipoId: string) =>
  (await authFetch<{ formaciones: Formacion[] }>(`${BASE}/formaciones?${q(equipoId)}`)).formaciones ?? [];
export const guardarFormacion = (equipo: string, datos: DatosFormacion, id?: string) =>
  id
    ? authFetch<{ _id: string }>(`${BASE}/formaciones/${id}`, { method: 'PUT', body: datos })
    : authFetch<{ _id: string }>(`${BASE}/formaciones`, { method: 'POST', body: { equipo, ...datos } });
export const eliminarFormacion = (id: string) => authFetch<void>(`${BASE}/formaciones/${id}`, { method: 'DELETE' });
