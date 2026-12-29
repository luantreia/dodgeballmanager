/**
 * Quién responde una solicitud de fichaje (`jugador-equipo-*`). Misma regla que el backend
 * (PUT y DELETE /solicitudes-edicion/:id): si la mandó el equipo responde el jugador, y al revés.
 * Carpeta idéntica en Manager y en la app del DT.
 */

/** La API manda a las personas como id suelto o como `{ _id, nombre }`, según la ruta. */
export type RefPersona = string | { _id?: string; id?: string } | null | undefined;

export const idDePersona = (persona: RefPersona): string =>
  !persona ? '' : typeof persona === 'string' ? persona : String(persona._id ?? persona.id ?? '');

/** Ids de quienes administran un equipo o una ficha: quien la creó y sus administradores. */
export const idsQueAdministran = (entidad: { creadoPor?: RefPersona; administradores?: RefPersona[] }): string[] =>
  Array.from(new Set([entidad.creadoPor, ...(entidad.administradores ?? [])].map(idDePersona).filter(Boolean)));

export interface PermisosFichaje {
  puedeCancelar: boolean;
  puedeResponder: boolean;
  /** De qué lado se espera la respuesta. */
  responde: 'equipo' | 'jugador';
}

export function permisosDeFichaje({ tipo, creadoPor, adminsEquipo, adminsJugador, usuario }: {
  tipo: string;
  creadoPor: RefPersona;
  adminsEquipo: string[];
  adminsJugador: string[];
  usuario: { id: string; rol?: string } | null | undefined;
}): PermisosFichaje {
  const creador = idDePersona(creadoPor);
  const loMandoEquipo = adminsEquipo.includes(creador);
  const loMandoJugador = adminsJugador.includes(creador);
  const responde = loMandoJugador && !loMandoEquipo ? 'equipo' : 'jugador';
  if (!usuario?.id) return { puedeCancelar: false, puedeResponder: false, responde };

  if (creador === usuario.id) return { puedeCancelar: true, puedeResponder: false, responde };
  if (usuario.rol === 'admin') return { puedeCancelar: false, puedeResponder: true, responde };

  const puedeResponder = (responde === 'equipo' ? adminsEquipo : adminsJugador).includes(usuario.id);
  // Un pedido de ingreso también lo puede retirar otra persona del lado que lo mandó.
  const puedeCancelar = !puedeResponder && tipo === 'jugador-equipo-crear'
    && ((loMandoEquipo && adminsEquipo.includes(usuario.id)) || (loMandoJugador && adminsJugador.includes(usuario.id)));
  return { puedeCancelar, puedeResponder, responde };
}
