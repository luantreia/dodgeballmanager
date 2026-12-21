export { default as SolicitudEditModalSimple } from './SolicitudEditModalSimple';

// SolicitudModal vivía acá duplicado byte a byte (salvo las rutas de import) contra el de
// `shared/components/`. Quedó una sola versión, reexportada desde el barrel del feature.
export { SolicitudModal, default as SolicitudModalDefault } from '../../../components/SolicitudModal/SolicitudModal';
