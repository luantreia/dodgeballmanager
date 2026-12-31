import { NotificacionesPanel } from './NotificacionesPanel';

type Props = {
  title?: string;
  description?: string;
};

/**
 * En el dashboard va sin título ni bajada: el encabezado de la sección que lo contiene ya dice
 * cuántas solicitudes esperan, y repetirlo sería decir dos veces lo mismo.
 */
const PanelPendientes = ({ title = '', description = '' }: Props) => (
  <NotificacionesPanel
    title={title}
    description={description}
    entityType="none"
    scope="aprobables"
    canApprove
    showCategoriaFilter
    showEntidadFilter={false}
  />
);

export default PanelPendientes;
