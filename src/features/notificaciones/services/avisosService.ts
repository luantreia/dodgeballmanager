import { authFetch } from '../../../shared/utils/authFetch';

/** Contrato de Overtime: GET /api/notificaciones, PATCH /:id/leida y PATCH /leidas. */
export type TipoAviso =
  | 'entrenamiento-convocado'
  | 'entrenamiento-cambiado'
  | 'entrenamiento-respuesta'
  | 'solicitud-pendiente'
  | 'solicitud-resuelta';

export type Aviso = {
  _id: string;
  tipo: TipoAviso | string;
  titulo: string;
  mensaje: string;
  /** Ruta relativa de la app destino. */
  link: string;
  /** 'dt' abre esta app; 'manager' es el panel del jugador. */
  app: 'manager' | 'dt' | 'organizaciones';
  entidad: string | null;
  entidadId: string | null;
  leida: boolean;
  createdAt: string;
};

export type RespuestaAvisos = {
  items: Aviso[];
  total: number;
  /** Cantidad no leída en total, sin importar el límite pedido. */
  noLeidas: number;
  page: number;
  limit: number;
  pages: number;
};

export const listarAvisos = (limit = 10) =>
  authFetch<RespuestaAvisos>(`/notificaciones?limit=${limit}`);

export const marcarAvisoLeido = (id: string) =>
  authFetch<Aviso>(`/notificaciones/${id}/leida`, { method: 'PATCH' });

export const marcarTodosLeidos = () =>
  authFetch<{ modificadas: number }>('/notificaciones/leidas', { method: 'PATCH' });
