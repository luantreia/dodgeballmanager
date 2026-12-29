import { authFetch } from '../../../shared/utils/authFetch';
import type {
  ActividadRecurrenteDiaSemana,
  AsistenciaEntrenamientoEstado,
  AsistenciaEntrenamientoMotivoFalta,
  AsistenciaEntrenamientoRespuesta,
  EntrenamientoEstado,
  EntrenamientoTipo,
} from '../../../shared/types/modelos.generado';

/**
 * Los enums vienen del archivo generado a partir de los schemas de Mongoose, no escritos a
 * mano. Es exactamente la clase de tipo que se desincronizaba antes: agregar 'lesionado' a los
 * estados de asistencia y olvidarse de esta copia daría una pantalla que filtra y no encuentra
 * nada, sin ningún error.
 */
export type { AsistenciaEntrenamientoEstado, EntrenamientoEstado, EntrenamientoTipo };

export type ConteoAsistencia = {
  convocado: number;
  presente: number;
  tarde: number;
  ausente: number;
  justificado: number;
};

export type CierreEntrenamiento = { bien: string; mal: string };

export type EntrenamientoResumen = {
  _id: string;
  equipo: string;
  fecha: string;
  duracionMinutos: number;
  lugar: string;
  tipo: EntrenamientoTipo;
  estado: EntrenamientoEstado;
  titulo: string;
  notas: string;
  asistencia: ConteoAsistencia;
  /** El plan de la práctica, en orden. También sólo para el staff. */
  ejercicios?: Array<{ ejercicio: string; minutos: number }>;
  /** Balance de la práctica. Sólo llega si quien mira es del staff. */
  cierre?: CierreEntrenamiento;
  /** Horario fijo del que salió, si se repite. */
  origenRecurrente?: string | null;
  modificado?: boolean;
  /** Lo que anticiparon los jugadores desde Overtime-Manager ("voy / no voy"). */
  respuestas?: { voy: number; no_voy: number };
};

export type FilaAsistencia = {
  _id: string;
  jugadorId: string;
  jugador: string;
  estado: AsistenciaEntrenamientoEstado;
  minutosTarde: number;
  notas: string;
  motivoFalta?: AsistenciaEntrenamientoMotivoFalta | null;
  respuesta?: AsistenciaEntrenamientoRespuesta;
  respuestaMotivo?: string;
};

export type EntrenamientoDetalle = Omit<EntrenamientoResumen, 'asistencia'> & {
  asistencias: FilaAsistencia[];
};

export type ResumenJugador = {
  jugadorId: string;
  jugador: string;
  presente: number;
  tarde: number;
  ausente: number;
  justificado: number;
  convocado: number;
  /** `null` cuando el jugador no tiene ningún entrenamiento computable todavía. */
  porcentaje: number | null;
};

const BASE = '/entrenamientos';

export const listarEntrenamientos = async (equipoId: string): Promise<EntrenamientoResumen[]> => {
  const resp = await authFetch<{ entrenamientos: EntrenamientoResumen[] }>(
    `${BASE}?equipo=${encodeURIComponent(equipoId)}`,
  );
  return resp.entrenamientos ?? [];
};

export const obtenerEntrenamiento = (id: string) =>
  authFetch<EntrenamientoDetalle>(`${BASE}/${id}`);

/** El backend puede crear el entrenamiento pero fallar al convocar: eso llega como `aviso`. */
export type EntrenamientoCreado = EntrenamientoResumen & { convocados: number; aviso: string | null };

export const crearEntrenamiento = (payload: {
  equipo: string;
  fecha: string;
  duracionMinutos?: number;
  lugar?: string;
  tipo?: EntrenamientoTipo;
  titulo?: string;
  notas?: string;
}) => authFetch<EntrenamientoCreado>(BASE, { method: 'POST', body: payload });

export const editarEntrenamiento = (
  id: string,
  cambios: Partial<{
    fecha: string;
    duracionMinutos: number;
    lugar: string;
    tipo: EntrenamientoTipo;
    titulo: string;
    notas: string;
    estado: EntrenamientoEstado;
    ejercicios: Array<{ ejercicio: string; minutos: number }>;
  }>,
) => authFetch<EntrenamientoResumen>(`${BASE}/${id}`, { method: 'PUT', body: cambios });

export const eliminarEntrenamiento = (id: string) =>
  authFetch<void>(`${BASE}/${id}`, { method: 'DELETE' });

/** Avisa in-app a los convocados que todavía no respondieron. El backend limita a un envío cada 4 horas. */
export const recordarEntrenamiento = (id: string) =>
  authFetch<{ ok: boolean; enviados: number }>(`${BASE}/${id}/recordatorio`, { method: 'POST' });

/** Marca la asistencia en lote. Guardar asistencia es lo que pasa el entrenamiento a realizado. */
export const guardarAsistencias = (
  id: string,
  asistencias: Array<{
    jugadorId: string;
    estado: AsistenciaEntrenamientoEstado;
    minutosTarde?: number;
    notas?: string;
    motivoFalta?: AsistenciaEntrenamientoMotivoFalta | null;
  }>,
  cierre?: CierreEntrenamiento,
) => authFetch<{ ok: boolean; actualizadas: number }>(`${BASE}/${id}/asistencias`, {
  method: 'PUT',
  body: { asistencias, cierre },
});

export type DiaSemana = ActividadRecurrenteDiaSemana;

/** «Martes de 20 a 22»: de acá salen solos los entrenamientos de las próximas semanas. */
export type HorarioFijo = {
  _id: string;
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
  lugar: string;
  /** Puede ir gente que no es del equipo: se ve en Public con día y horario. */
  abierto?: boolean;
  tipo: EntrenamientoTipo;
  /** `YYYY-MM-DD` */
  desde: string | null;
  hasta: string | null;
  excepciones: string[];
};

export const listarHorarios = async (equipoId: string): Promise<HorarioFijo[]> =>
  (await authFetch<{ horarios: HorarioFijo[] }>(`${BASE}/horarios?equipo=${encodeURIComponent(equipoId)}`)).horarios ?? [];

export const crearHorarios = (payload: {
  equipo: string;
  dias: DiaSemana[];
  horaInicio: string;
  horaFin: string;
  lugar: string;
  tipo: EntrenamientoTipo;
  abierto?: boolean;
  desde?: string;
  hasta?: string;
}) =>
  authFetch<{ horarios: HorarioFijo[]; entrenamientos: number }>(`${BASE}/horarios`, {
    method: 'POST',
    body: { ...payload, zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone },
  });

export const editarHorario = (
  id: string,
  cambios: Partial<{ diaSemana: DiaSemana; horaInicio: string; horaFin: string; lugar: string; tipo: EntrenamientoTipo; abierto: boolean; hasta: string | null }>,
) => authFetch<HorarioFijo>(`${BASE}/horarios/${id}`, { method: 'PUT', body: cambios });

export const terminarHorario = (id: string) => authFetch<void>(`${BASE}/horarios/${id}`, { method: 'DELETE' });

export const getResumenAsistencia = (equipoId: string) =>
  authFetch<{ totalEntrenamientos: number; jugadores: ResumenJugador[] }>(
    `${BASE}/resumen?equipo=${encodeURIComponent(equipoId)}`,
  );
