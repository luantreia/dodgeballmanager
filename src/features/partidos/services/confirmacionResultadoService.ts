import { authFetch } from '../../../shared/utils/authFetch';

export type ResultadoPorConfirmar = {
  partido: string;
  fecha: string;
  competencia: { nombre?: string } | null;
  local: { nombre?: string; marcador: number };
  visitante: { nombre?: string; marcador: number };
  /** Hasta cuándo se puede reclamar. */
  vence: string;
  respuesta: 'pendiente' | 'reclamado';
  motivo: string;
};

export const listarResultadosPorConfirmar = (equipoId: string) =>
  authFetch<ResultadoPorConfirmar[]>(`/confirmaciones-resultado?equipo=${equipoId}`);

/** Manda el marcador que se estaba viendo: si cambió, el servidor no lo da por confirmado. */
export const responderResultado = (equipoId: string, r: ResultadoPorConfirmar, respuesta: 'confirmado' | 'reclamado', motivo = '') =>
  authFetch<{ ok: true }>(`/confirmaciones-resultado/${r.partido}/respuesta`, {
    method: 'POST',
    body: { equipo: equipoId, respuesta, motivo, marcadorLocal: r.local.marcador, marcadorVisitante: r.visitante.marcador },
  });
