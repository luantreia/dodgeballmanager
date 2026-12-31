import { authFetch } from '../../../shared/utils/authFetch';

/** Una temporada del equipo y cómo está su lista de jugadores. */
export type ListaDeTemporada = {
  _id: string;
  temporada: string;
  competencia?: string;
  anotados: number;
  /** Contratos que ya se mandaron y esperan a la organización. */
  pendientes: string[];
  /** Motivo, si la última que se mandó fue rechazada. */
  rechazo: string | null;
};

export type JugadorParaAnotar = {
  _id: string;
  jugador: { _id: string; nombre?: string; alias?: string } | null;
  estado?: 'aceptado' | 'baja';
  elegible?: boolean;
  motivoNoElegible?: string | null;
};

export const listasDelEquipo = (equipoId: string) => authFetch<ListaDeTemporada[]>(`/jugador-temporada/listas?equipo=${equipoId}`);

/** Los del plantel que todavía no están anotados. */
export const jugadoresParaAnotar = (participacionId: string) =>
  authFetch<JugadorParaAnotar[]>(`/jugador-temporada/opciones?participacionTemporada=${participacionId}`);

export const mandarLista = (participacionId: string, contratos: string[]) =>
  authFetch<{ cantidad: number; pendiente: boolean }>('/jugador-temporada/lote', {
    method: 'POST',
    body: { participacionTemporada: participacionId, jugadoresEquipo: contratos },
  });
