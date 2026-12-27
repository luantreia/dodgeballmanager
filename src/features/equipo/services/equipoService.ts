import { authFetch } from '../../../shared/utils/authFetch';
import type { Equipo, RedesSociales } from '../../../shared/utils/types/types';

export type UpdateEquipoPayload = {
  nombre?: string;
  logoUrl?: string;
  descripcion?: string;
  redesSociales?: RedesSociales;
};

export type BackendEquipo = {
  _id: string;
  nombre: string;
  escudo?: string;
  descripcion?: string;
  administradores?: string[];
  creadoPor?: string;
  redesSociales?: RedesSociales;
  verificado?: boolean;
  verificacionSolicitadaEn?: string | null;
  /** Sólo en `/equipos/admin`. */
  misPermisos?: string[];
};

export interface EquipoOpcion {
 id: string;
 nombre: string;
 escudo?: string;
 tipo?: string;
 pais?: string;
}
const mapEquipo = (equipo: BackendEquipo): Equipo => ({
  id: equipo._id,
  nombre: equipo.nombre,
  logoUrl: equipo.escudo,
  descripcion: equipo.descripcion,
  redesSociales: equipo.redesSociales,
  verificado: Boolean(equipo.verificado),
  verificacionSolicitadaEn: equipo.verificacionSolicitadaEn ?? null,
  // Recién creado (o sin el dato) lo administra quien lo pide.
  misPermisos: equipo.misPermisos ?? ['team.*'],
});

export const getEquiposDelUsuario = async (): Promise<Equipo[]> => {
  const equipos = await authFetch<BackendEquipo[]>("/equipos/admin");
  const list = Array.isArray(equipos) ? equipos : [equipos];
  return list.map(mapEquipo);
};

export const getEquipo = async (equipoId: string): Promise<Equipo> => {
  const equipo = await authFetch<BackendEquipo>(`/equipos/${equipoId}`);
  return mapEquipo(equipo);
};

export type CrearEquipoPayload = {
  nombre: string;
  escudo?: string;
  tipo?: string;
  pais?: string;
};

/**
 * Crea el equipo y deja al usuario como administrador. Nace sin verificar:
 * puede gestionar plantilla, amistosos y estadisticas, pero no inscribirse a
 * competencias hasta que un Super Admin lo valide.
 */
export const crearEquipo = async (payload: CrearEquipoPayload): Promise<Equipo> => {
  const equipo = await authFetch<BackendEquipo>('/equipos', {
    method: 'POST',
    body: payload,
  });
  return mapEquipo(equipo);
};

/**
 * Pide ser administrador de un equipo que ya existe. Genera una SolicitudEdicion
 * que aprueban los administradores actuales de ese equipo (o el Super Admin si
 * el equipo no tiene ninguno). Tope de 3 administradores por equipo.
 */
export const solicitarAccesoAEquipo = async (equipoId: string, mensaje?: string) => {
  return authFetch<{ _id: string }>('/solicitudes-edicion', {
    method: 'POST',
    body: {
      tipo: 'usuario-solicitar-admin-equipo',
      entidad: equipoId,
      datosPropuestos: { equipoId, mensaje: mensaje || '' },
    },
  });
};

export interface JugadorOpcion {
  id: string;
  nombre: string;
  alias?: string;
  foto?: string;
  nacionalidad?: string;
}

export const obtenerOpcionesEquipos = async (query: string, excluirId?: string): Promise<EquipoOpcion[]> => {
  const params = new URLSearchParams();
  if (query) params.set('search', query);
  if (excluirId) params.set('excluir', excluirId);

  const data = await authFetch<
    Array<{ _id: string; nombre: string; escudo?: string; tipo?: string; pais?: string }>
    | { items?: Array<{ _id: string; nombre: string; escudo?: string; tipo?: string; pais?: string }> }
  >(
    `/equipos?${params.toString()}`
  );

  const items = Array.isArray(data) ? data : (data?.items || []);
  return items.map((item) => ({ id: item._id, nombre: item.nombre, escudo: item.escudo, tipo: item.tipo, pais: item.pais }));
};

// Nota: flujo de jugador removido en esta app; opciones para jugador no se exponen aquí.

export const obtenerOpcionesJugadoresParaEquipo = async (
  equipoId: string,
  query?: string
): Promise<JugadorOpcion[]> => {
  const params = new URLSearchParams();
  params.set('equipo', equipoId);
  if (query) params.set('q', query);

  const data = await authFetch<Array<{ _id: string; nombre: string; alias?: string; foto?: string; nacionalidad?: string }>>(
    `/jugador-equipo/opciones?${params.toString()}`
  );

  return data.map((item) => ({
    id: item._id,
    nombre: item.nombre,
    alias: item.alias,
    foto: item.foto,
    nacionalidad: item.nacionalidad,
  }));
};

export const getEquipoAdministradoresIds = async (equipoId: string): Promise<string[]> => {
  const eq = await authFetch<BackendEquipo>(`/equipos/${equipoId}`);
  const ids = new Set<string>();
  if (eq.creadoPor) ids.add(String(eq.creadoPor));
  (eq.administradores || []).forEach((id) => ids.add(String(id)));
  return Array.from(ids);
};

export const actualizarEquipo = async (
  equipoId: string,
  payload: UpdateEquipoPayload
): Promise<Equipo> => {
  const body: Record<string, unknown> = {
    nombre: payload.nombre,
    descripcion: payload.descripcion,
  };

  if (payload.logoUrl !== undefined) {
    body.escudo = payload.logoUrl;
  }

  if (payload.redesSociales !== undefined) {
    body.redesSociales = payload.redesSociales;
  }

  const equipo = await authFetch<BackendEquipo>(`/equipos/${equipoId}`, {
    method: 'PUT',
    body,
  });

  return mapEquipo(equipo);
};

export const getMisPermisosEquipo = async (equipoId: string): Promise<{
  equipoId: string;
  canCaptureStats: boolean;
  canEditStats: boolean;
}> => {
  return authFetch(`/equipos/${equipoId}/mis-permisos`);
};

export type ContactoVerificacion = {
  email?: string;
  whatsapp?: string;
  instagram?: string;
  otro?: string;
};

/** Pide que Overtime verifique el equipo. El contacto sólo lo ve el Super Admin. */
export const solicitarVerificacionEquipo = (equipoId: string, contacto: ContactoVerificacion) =>
  authFetch<{ ok: boolean; verificacionSolicitadaEn: string }>(`/equipos/${equipoId}/solicitar-verificacion`, {
    method: 'POST',
    body: contacto,
  });
