import { authFetch } from '../../../shared/utils/authFetch';
import type {
  AsistenciaEntrenamientoEstado,
  AsistenciaEntrenamientoMotivoFalta,
  EntrenamientoTipo,
  EstadoFisicoNivel,
  EtiquetasJugadorEtiquetas,
} from '../../../shared/types/modelos.generado';

export type MotivoFalta = NonNullable<AsistenciaEntrenamientoMotivoFalta>;
export type Nivel = EstadoFisicoNivel;
export type Etiqueta = EtiquetasJugadorEtiquetas;

export const MOTIVOS_FALTA: Record<MotivoFalta, string> = {
  lesion: 'Lesión',
  trabajo_estudio: 'Trabajo o estudio',
  otro: 'Otro',
};

export const NIVELES: Record<Nivel, { label: string; punto: string }> = {
  verde: { label: 'Bien', punto: 'bg-emerald-500' },
  amarillo: { label: 'Con molestias', punto: 'bg-amber-400' },
  rojo: { label: 'No está para jugar', punto: 'bg-rose-600' },
};

export const ETIQUETAS: Record<Etiqueta, string> = {
  corner: 'Corner',
  center: 'Center',
  tirador: 'Tirador',
  catcher: 'Catcher',
  bloqueador: 'Bloqueador',
  simultaneo: 'Tiro en simultáneo',
  contraataque: 'Contraataque',
  lider: 'Líder',
};

export const FUNDAMENTOS = {
  tiro: 'Tiro',
  atrape: 'Catch',
  bloqueo: 'Bloqueo',
  esquive: 'Esquive',
  lectura: 'Lectura de juego',
} as const;
export type Fundamento = keyof typeof FUNDAMENTOS;
export type Puntajes = Record<Fundamento, number | null>;

export type Evaluacion = Puntajes & { fecha: string; notas: string };

export type JugadorSeguimiento = {
  jugadorId: string;
  jugador: string;
  estadoFisico: { nivel: Nivel; nota: string; fecha: string } | null;
  etiquetas: Etiqueta[];
  /** De la más vieja a la más nueva. */
  evaluaciones: Evaluacion[];
};

export type Grilla = {
  sesiones: Array<{ _id: string; fecha: string; tipo: EntrenamientoTipo; titulo: string }>;
  jugadores: Array<{
    jugadorId: string;
    jugador: string;
    celdas: Record<string, { estado: AsistenciaEntrenamientoEstado; motivoFalta: MotivoFalta | null } | undefined>;
  }>;
};

/** El día de hoy donde está el usuario, `YYYY-MM-DD`. */
export const hoyISO = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Un día suelto como «12/05», sin pasarlo por la zona horaria. */
export const diaCorto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

const BASE = '/seguimiento';

export const getSeguimiento = async (equipoId: string) =>
  (await authFetch<{ jugadores: JugadorSeguimiento[] }>(`${BASE}?equipo=${encodeURIComponent(equipoId)}`)).jugadores ?? [];

export const getGrillaAsistencia = (equipoId: string, dias: number) => {
  const desde = new Date(Date.now() - dias * 24 * 3600 * 1000).toISOString();
  return authFetch<Grilla>(`/entrenamientos/grilla?${new URLSearchParams({ equipo: equipoId, desde })}`);
};

type Base = { equipo: string; jugador: string };
const guardar = (que: string, body: Base) => authFetch<{ ok: boolean }>(`${BASE}/${que}`, { method: 'PUT', body });

export const guardarEstadoFisico = (p: Base & { fecha: string; nivel: Nivel; nota: string }) => guardar('estado-fisico', p);
export const guardarEvaluacion = (p: Base & Puntajes & { fecha: string; notas: string }) => guardar('evaluacion', p);
export const guardarEtiquetas = (p: Base & { etiquetas: Etiqueta[] }) => guardar('etiquetas', p);
