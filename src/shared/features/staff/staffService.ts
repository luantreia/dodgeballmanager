import { authFetch } from '../../utils/authFetch';

/** Staff de un equipo (DT) o una organización. Carpeta idéntica en las dos apps. */
export type TipoStaff = 'equipo' | 'organizacion';

export type RolStaff = { value: string; label: string; ayuda: string };

export const ROLES_STAFF: Record<TipoStaff, RolStaff[]> = {
  equipo: [
    { value: 'entrenador', label: 'Director técnico', ayuda: 'Plantel, formaciones, entrenamientos y estadísticas' },
    { value: 'video_analista', label: 'Videoanalista', ayuda: 'Videos y estadísticas' },
    { value: 'preparador_fisico', label: 'Preparador físico', ayuda: 'Entrenamientos y asistencia' },
  ],
  organizacion: [
    { value: 'organizador', label: 'Organizador', ayuda: 'Maneja sólo las competencias que le asignes' },
    { value: 'video_analista', label: 'Videoanalista', ayuda: 'Videos y estadísticas de todas las competencias' },
    { value: 'planillero', label: 'Planillero', ayuda: 'Queda cargado para asignarle partidos' },
    { value: 'arbitro', label: 'Árbitro', ayuda: 'Queda cargado para asignarle partidos' },
  ],
};

/** Roles de antes que ya no se ofrecen, pero alguien puede tener. */
const ROLES_ANTERIORES: Record<string, string> = {
  jugador: 'Jugador',
  community_manager: 'Community manager',
  sponsor_manager: 'Sponsors',
  otro: 'Otro',
  staff: 'Staff',
  presidente: 'Presidente',
  secretario: 'Secretario',
  tesorero: 'Tesorero',
  delegado: 'Delegado',
  coordinador: 'Coordinador',
};

export const nombreDeRol = (tipo: TipoStaff, rol: string) =>
  ROLES_STAFF[tipo].find((r) => r.value === rol)?.label ?? ROLES_ANTERIORES[rol] ?? rol;

export type Persona = { id: string; nombre: string; email: string };
export type Competencia = { _id: string; nombre: string };
export type Miembro = Persona & { ref: string; roles: string[]; competencias: Competencia[] };
export type Invitacion = {
  _id: string;
  admin: boolean;
  roles: string[];
  competencias: Competencia[];
  nota: string;
  expiresAt: string;
};
export type Acceso = { admin: boolean; roles: string[]; competencias: string[] };

const base = (tipo: TipoStaff, id: string) => `/${tipo === 'equipo' ? 'equipos' : 'organizaciones'}/${id}`;

type Usuario = { _id?: string; nombre?: string; email?: string };
const aPersona = (u: Usuario | string | null | undefined, id = ''): Persona => {
  if (!u || typeof u === 'string') return { id: u || id, nombre: '', email: '' };
  return { id: u._id || id, nombre: u.nombre || '', email: u.email || '' };
};

export async function listarAdmins(tipo: TipoStaff, id: string): Promise<Persona[]> {
  const r = await authFetch<Array<Usuario | string> | { administradores: Array<Usuario | string> }>(`${base(tipo, id)}/administradores`);
  return (Array.isArray(r) ? r : r.administradores || []).map((a) => aPersona(a));
}

type MiembroBackend = {
  _id: string;
  usuarioId: Usuario | string;
  usuario?: Usuario | null;
  rol: string;
  roles?: string[];
  estado: string;
  competencias?: Competencia[];
};

export async function listarMiembros(tipo: TipoStaff, id: string): Promise<Miembro[]> {
  const r = await authFetch<MiembroBackend[] | { miembros: MiembroBackend[] }>(`${base(tipo, id)}/miembros`);
  return (Array.isArray(r) ? r : r.miembros || [])
    .filter((m) => m.estado === 'activo')
    .map((m) => {
      const persona = m.usuario ? aPersona(m.usuario) : aPersona(m.usuarioId);
      return {
        ...persona,
        // El equipo identifica al miembro por la cuenta; la organización, por el registro.
        ref: tipo === 'equipo' ? persona.id : m._id,
        roles: m.roles?.length ? m.roles : [m.rol],
        competencias: m.competencias || [],
      };
    });
}

export const guardarRoles = (tipo: TipoStaff, id: string, miembro: Miembro, acceso: Acceso) =>
  authFetch(`${base(tipo, id)}/miembros/${miembro.ref}`, {
    method: 'PUT',
    body: tipo === 'equipo' ? { roles: acceso.roles } : { roles: acceso.roles, competencias: acceso.competencias },
  });

export const quitarMiembro = (tipo: TipoStaff, id: string, ref: string) =>
  authFetch(`${base(tipo, id)}/miembros/${ref}`, { method: 'DELETE' });

/** Como admin ya puede todo: deja de figurar con roles. */
export async function hacerAdmin(tipo: TipoStaff, id: string, miembro: Miembro) {
  await authFetch(`${base(tipo, id)}/administradores`, { method: 'POST', body: { adminUid: miembro.id } });
  await quitarMiembro(tipo, id, miembro.ref);
}

export const quitarAdmin = (tipo: TipoStaff, id: string, uid: string) =>
  authFetch(`${base(tipo, id)}/administradores/${uid}`, { method: 'DELETE' });

export const listarInvitaciones = (tipo: TipoStaff, entidad: string) =>
  authFetch<Invitacion[]>(`/invitaciones-staff?tipo=${tipo}&entidad=${entidad}`);

export const crearInvitacion = (tipo: TipoStaff, entidad: string, acceso: Acceso, nota: string) =>
  authFetch<{ _id: string; token: string; expiresAt: string }>('/invitaciones-staff', {
    method: 'POST',
    body: { tipo, entidad, nota, ...acceso },
  });

export const anularInvitacion = (id: string) => authFetch(`/invitaciones-staff/${id}`, { method: 'DELETE' });

export type VistaInvitacion = {
  tipo: TipoStaff;
  entidad: { _id: string; nombre: string };
  admin: boolean;
  roles: string[];
  competencias: string[];
};
export const verInvitacion = (token: string) => authFetch<VistaInvitacion>(`/invitaciones-staff/link/${encodeURIComponent(token)}`);
export const aceptarInvitacion = (token: string) =>
  authFetch<VistaInvitacion>(`/invitaciones-staff/link/${encodeURIComponent(token)}/aceptar`, { method: 'POST', body: {} });

/** La invitación que se abrió sin sesión, para retomarla después de crear la cuenta o entrar. */
const PENDIENTE = 'overtime_invitacion_staff';
export const recordarInvitacion = (token: string | null) => {
  if (token) localStorage.setItem(PENDIENTE, token);
  else localStorage.removeItem(PENDIENTE);
};
export const invitacionRecordada = () => localStorage.getItem(PENDIENTE);
