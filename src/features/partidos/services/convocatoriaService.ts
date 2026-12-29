import { authFetch } from '../../../shared/utils/authFetch';
import type {
  ConvocatoriaEstado,
  NotasRivalEstilo,
} from '../../../shared/types/modelos.generado';
import type { Etiqueta, Nivel } from '../../entrenamientos/services/seguimientoService';

export type Respuesta = 'sin_respuesta' | 'voy' | 'no_voy';

export type JugadorConvocable = {
  jugadorId: string;
  jugador: string;
  tieneCuenta: boolean;
  estadoFisico: { nivel: Nivel; nota: string } | null;
  etiquetas: Etiqueta[];
  /** 0 a 1, últimos 60 días; `null` sin entrenamientos computables. */
  asistencia: number | null;
};

export type FilaConvocatoria = {
  jugadorId: string;
  lugar: 'convocado' | 'espera';
  respuesta: Respuesta;
  motivo: string;
  porStaff: boolean;
  respuestaPrevia: 'voy' | 'no_voy' | null;
};

export type Convocatoria = {
  _id: string;
  estado: ConvocatoriaEstado;
  indicaciones: string;
  compartirRival: boolean;
  enviadaEn: string | null;
  jugadores: FilaConvocatoria[];
};

export type PartidoVisto = {
  partidoId: string;
  fecha: string;
  contra: string;
  aFavor: number;
  enContra: number;
  resultado: 'ganado' | 'perdido' | 'empate';
};

export type NotasDelRival = {
  jugadorPeligroso: string;
  openingRush: string;
  estilo: NonNullable<NotasRivalEstilo> | null;
  notas: string;
};

export type DatosConvocatoria = {
  partido: {
    _id: string;
    fecha: string;
    fechaConfirmada: boolean;
    estado: string;
    lugar: string;
    esCompetencia: boolean;
    rival: string | null;
  };
  convocatoria: Convocatoria | null;
  plantel: JugadorConvocable[];
  rival: {
    rivalId: string;
    forma: PartidoVisto[];
    historial: PartidoVisto[];
    destacados: Array<{ jugadorId: string; jugador: string; throws: number; hits: number; efectividad: number; partidos: number }>;
    notas: NotasDelRival;
  } | null;
};

const BASE = '/convocatorias';
type Clave = { equipo: string; partido: string };

export const getConvocatoria = ({ equipo, partido }: Clave) =>
  authFetch<DatosConvocatoria>(`${BASE}?${new URLSearchParams({ equipo, partido })}`);

export const guardarConvocatoria = (
  p: Clave & { convocados: string[]; espera: string[]; indicaciones: string; compartirRival: boolean },
) => authFetch<Convocatoria>(BASE, { method: 'PUT', body: p });

export const enviarConvocatoria = (p: Clave) => authFetch<Convocatoria>(`${BASE}/enviar`, { method: 'POST', body: p });

export const recordarConvocatoria = (p: Clave) =>
  authFetch<{ enviados: number }>(`${BASE}/recordatorio`, { method: 'POST', body: p });

export const responderPorJugador = (p: Clave & { jugador: string; respuesta: Respuesta }) =>
  authFetch<Convocatoria>(`${BASE}/respuesta-staff`, { method: 'PUT', body: p });

export const pasarAAlineacion = (p: Clave) =>
  authFetch<{ agregados: number; yaEstaban: number }>(`${BASE}/alineacion`, { method: 'POST', body: p });

export const guardarNotasRival = (p: { equipo: string; rival: string } & NotasDelRival) =>
  authFetch<{ ok: boolean }>('/estrategia/rival', { method: 'PUT', body: p });
