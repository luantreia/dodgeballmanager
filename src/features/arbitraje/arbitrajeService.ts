import { authFetch } from '../../shared/utils/authFetch';

export type PersonaElegida = { rol: string; usuarioId: string };

/** Un partido que no juega el equipo, pero en el que tiene que poner gente para arbitrar. */
export type DesignacionEquipo = {
  _id: string;
  partido: {
    _id: string;
    fecha: string;
    fechaConfirmada: boolean;
    estado: 'programado' | 'en_juego';
    local: string | null;
    visitante: string | null;
    competencia: string | null;
    sede: string | null;
    cancha: string | null;
  };
  puestos: { rol: string; puesto: string; cantidad: number; personas: { usuarioId: string; nombre: string }[] }[];
};

export type ArbitrajeDelEquipo = {
  puedeElegir: boolean;
  designaciones: DesignacionEquipo[];
  /** Plantel y staff con cuenta: sólo a ellos se los puede elegir. */
  candidatos: { usuarioId: string; nombre: string }[];
  sinCuenta: string[];
};

export const getArbitrajeDelEquipo = (equipoId: string) => authFetch<ArbitrajeDelEquipo>(`/arbitros/equipo/${equipoId}`);

export const elegirPersonas = (designacionId: string, personas: PersonaElegida[]) =>
  authFetch<{ avisos: string[] }>(`/arbitros/designaciones/${designacionId}/personas`, { method: 'PUT', body: { personas } });

/** Lugares que todavía no tienen a nadie. */
export const lugaresLibres = (d: DesignacionEquipo) => d.puestos.reduce((n, p) => n + Math.max(0, p.cantidad - p.personas.length), 0);
