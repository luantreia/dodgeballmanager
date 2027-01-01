import { authFetch } from '../../utils/authFetch';

/** Afiliaciones de un equipo (DT) o una organización. Carpeta idéntica en las dos apps. */
export type TipoEntidad = 'equipo' | 'organizacion';
export type Lado = 'afiliado' | 'organizacion';

/** true = no se muestra. */
export type Oculta = { actividades: boolean; sedes: boolean };

export type Afiliacion = {
  _id: string;
  /** El lugar que ocupa quien mira: la que recibe afiliados, o quien se afilia. */
  lado: Lado;
  otro: { _id: string; nombre: string; imagen: string | null; tipo: TipoEntidad };
  /** Es nueva y aceptarla la hace pasar a reconocida. */
  avala?: boolean;
  desde: string;
  vence: string;
  /** Lo que ocultó quien mira y lo que ocultó el otro: alcanza con uno para que no se vea. */
  oculta?: Oculta;
  ocultaElOtro?: Oculta;
  /** La organización administra al equipo. Sólo viene si el afiliado es un equipo. */
  gestiona?: boolean;
};
export type Afiliaciones = { recibidas: Afiliacion[]; enviadas: Afiliacion[]; activas: Afiliacion[] };

export const listarAfiliaciones = (tipo: TipoEntidad, id: string) =>
  authFetch<Afiliaciones>(`/afiliaciones/gestion?${tipo}=${id}`);

export const responderAfiliacion = (id: string, acepta: boolean) =>
  authFetch(`/afiliaciones/${id}/respuesta`, { method: 'POST', body: { acepta } });

/** Retira un pedido propio o corta una afiliación activa. */
export const terminarAfiliacion = (a: Afiliacion) =>
  authFetch(`/afiliaciones/${a._id}/fin`, { method: 'POST', body: { lado: a.lado } });

export const guardarVisibilidad = (a: Afiliacion, oculta: Oculta) =>
  authFetch(`/afiliaciones/${a._id}/visibilidad`, { method: 'PUT', body: { lado: a.lado, oculta } });

/** El equipo la prende o la apaga; la organización sólo puede apagarla. */
export const cambiarGestion = (a: Afiliacion, activa: boolean) =>
  authFetch(`/afiliaciones/${a._id}/gestion`, { method: 'PUT', body: { lado: a.lado, activa } });

export type Opcion = { _id: string; nombre: string; tipo: TipoEntidad };

/** `lado` es el de quien pide: 'afiliado' se afilia a `otro`; 'organizacion' invita a `otro`. */
export const pedirAfiliacion = (lado: Lado, yo: { tipo: TipoEntidad; id: string }, otro: Opcion) => {
  const afiliado = lado === 'afiliado' ? yo : { tipo: otro.tipo, id: otro._id };
  return authFetch<{ estado: string }>('/afiliaciones', {
    method: 'POST',
    body: {
      lado,
      organizacion: lado === 'afiliado' ? otro._id : yo.id,
      ...(afiliado.tipo === 'equipo' ? { equipo: afiliado.id } : { afiliada: afiliado.id }),
    },
  });
};

/** `relacion`: los equipos suyos que juegan la liga, o a quién pertenece el equipo. */
export type Sugerencia = Opcion & { relacion: string[] };
export const listarSugerencias = (organizacionId: string) =>
  authFetch<Sugerencia[]>(`/afiliaciones/sugerencias?organizacion=${organizacionId}`);

type Nombrado = { _id: string; nombre: string };
/** A quién se le puede pedir. Un afiliado se une sólo a organizaciones; una organización invita a las dos cosas. */
export async function opcionesPara(lado: Lado): Promise<Opcion[]> {
  const [organizaciones, equipos] = await Promise.all([
    authFetch<Nombrado[]>('/organizaciones'),
    lado === 'organizacion' ? authFetch<{ items: Nombrado[] }>('/equipos?limit=1000').then((r) => r.items ?? []) : [],
  ]);
  const como = (tipo: TipoEntidad) => ({ _id, nombre }: Nombrado): Opcion => ({ _id, nombre, tipo });
  return [...organizaciones.map(como('organizacion')), ...equipos.map(como('equipo'))]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
