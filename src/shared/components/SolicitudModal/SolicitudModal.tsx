import React, { useEffect, useState } from 'react';
import { useSolicitudes } from '../../../app/providers/SolicitudesContext';
import { useToast } from '../Toast/ToastProvider';
import {
  ISolicitudContexto,
  ISolicitudCrearPayload,
  SolicitudEdicionTipo,
} from '../../utils/types/solicitudesEdicion';
import ModalBase from '../ModalBase/ModalBase';
import { getSolicitudAprobadores } from '../../features/solicitudes/services/solicitudesEdicionService';

interface SolicitudModalProps {
  isOpen: boolean;
  contexto?: ISolicitudContexto;
  onClose: () => void;
  onSuccess?: () => void;
  prefillTipo?: SolicitudEdicionTipo;
  prefillDatos?: Record<string, any>;
}

/**
 * Modal para crear solicitudes de edición
 * Carga dinámicamente las opciones según el contexto
 */
export const SolicitudModal: React.FC<SolicitudModalProps> = ({
  isOpen,
  contexto,
  onClose,
  onSuccess,
  prefillTipo,
  prefillDatos,
}) => {
  const {
    solicitudActual,
    cargarOpciones,
    crearSolicitud,
    creandoSolicitud,
    error,
    limpiarError,
  } = useSolicitudes();

  const { addToast } = useToast();

  const [tipoSeleccionado, setTipoSeleccionado] = useState<SolicitudEdicionTipo | ''>(prefillTipo ?? '');
  const [datosPropuestos, setDatosPropuestos] = useState<Record<string, any>>(prefillDatos ?? {});

  // Cargar opciones cuando se abre el modal
  useEffect(() => {
    if (isOpen && contexto) {
      cargarOpciones(contexto);
    }
  }, [isOpen, contexto, cargarOpciones]);

  // Limpiar errores cuando se cierra
  useEffect(() => {
    if (!isOpen) {
      limpiarError();
      setTipoSeleccionado(prefillTipo ?? '');
      setDatosPropuestos(prefillDatos ?? {});
    }
  }, [isOpen, limpiarError, prefillTipo, prefillDatos]);

  // If prefill props change while open, update local state
  useEffect(() => {
    if (isOpen) {
      if (prefillTipo) setTipoSeleccionado(prefillTipo);
      if (prefillDatos) setDatosPropuestos((prev) => ({ ...prev, ...prefillDatos }));
    }
  }, [prefillTipo, prefillDatos, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!tipoSeleccionado) {
      addToast({
        type: 'error',
        title: 'Validación',
        message: 'Debe seleccionar un tipo de solicitud',
      });
      return;
    }

    try {
      const payload: ISolicitudCrearPayload = {
        tipo: tipoSeleccionado as SolicitudEdicionTipo,
        entidad: contexto?.entidadId || undefined,
        datosPropuestos,
      };

      const creada = await crearSolicitud(payload);

      // Decir quién lo aprueba y dónde seguirlo: antes era "Solicitud creada exitosamente" y el
      // DT no sabía que esperaba a otra persona. Si el motivo no llega, el aviso sale igual.
      let quienAprueba = '';
      try {
        if (creada?._id) quienAprueba = (await getSolicitudAprobadores(creada._id)).motivo || '';
      } catch {
        /* sin motivo: alcanza con el resto del aviso */
      }
      addToast({
        type: 'success',
        title: 'Pedido enviado',
        message: `${quienAprueba ? quienAprueba + ' ' : 'Queda pendiente de aprobación. '}Lo seguís en Notificaciones.`,
      });

      setTimeout(() => {
        onClose();
        onSuccess?.();
      }, 1500);
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Error',
        message: err.message || 'Error al crear solicitud',
      });
    }
  };

  const opciones = solicitudActual.opciones || [];
  const tipoSeleccionadoMeta = opciones.find(o => o.tipo === tipoSeleccionado)?.meta;

  return (
    <>
      <ModalBase isOpen={isOpen} onClose={onClose} title="Nuevo pedido">
        <div className="space-y-6">
          {/* Selector de tipo de solicitud. Si el modal fue abierto con prefillTipo, mostrarlo fijo y no permitir cambiarlo */}
          {prefillTipo ? (
            <div>
              <p className="block text-sm font-medium text-slate-700 mb-2">Tipo de Solicitud</p>
              <div className="w-full px-3 py-2 border border-slate-200 rounded-md bg-slate-50 text-sm text-slate-700">
                {formatearTipo(prefillTipo)}
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="solicitudmodal-campo-127" className="block text-sm font-medium text-slate-700 mb-2">
                Tipo de Solicitud
              </label>
              <select id="solicitudmodal-campo-127"
                value={tipoSeleccionado}
                onChange={(e) => {
                  setTipoSeleccionado(e.target.value as SolicitudEdicionTipo);
                  setDatosPropuestos({});
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500"
              >
                <option value="">Selecciona una opción...</option>
                {opciones.map((opcion) => (
                  <option key={opcion.tipo} value={opcion.tipo}>
                    {formatearTipo(opcion.tipo)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Información de campos críticos */}
          {tipoSeleccionadoMeta && tipoSeleccionadoMeta.camposCriticos.length > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
              <p className="text-sm text-yellow-700">
                <strong>Campos críticos:</strong> {tipoSeleccionadoMeta.camposCriticos.join(', ')}
              </p>
              {tipoSeleccionadoMeta.requiereDobleConfirmacion && (
                <p className="text-sm text-yellow-700 mt-1">
                  ⚠️ Esta solicitud requiere doble confirmación
                </p>
              )}
            </div>
          )}

          {/* Formulario dinámico según tipo */}
          {tipoSeleccionado && (
            <FormularioSolicitudDinamico
              tipo={tipoSeleccionado}
              valores={datosPropuestos}
              onChange={setDatosPropuestos}
            />
          )}

          {/* Error global */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Botones */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              onClick={onClose}
              disabled={creandoSolicitud}
              className="px-4 py-2 text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleSubmit}
              disabled={creandoSolicitud || !tipoSeleccionado}
              className="px-4 py-2 text-white bg-brand-600 rounded-md hover:bg-brand-700 disabled:opacity-50"
            >
              {creandoSolicitud ? 'Creando...' : 'Crear Solicitud'}
            </button>
          </div>
        </div>
      </ModalBase>
    </>
  );
};

/**
 * Componente dinámico para renderizar formularios según tipo de solicitud
 */
interface FormularioSolicitudDinamicoProps {
  tipo: SolicitudEdicionTipo;
  valores: Record<string, any>;
  onChange: (valores: Record<string, any>) => void;
}

const FormularioSolicitudDinamico: React.FC<FormularioSolicitudDinamicoProps> = ({
  tipo,
  valores,
  onChange,
}) => {
  const handleChange = (field: string, value: any) => {
    onChange({ ...valores, [field]: value });
  };

  // Renderizar campos según el tipo de solicitud
  switch (tipo) {
    case 'jugador-equipo-crear':
      return (
        <div className="space-y-4">
          {/* If jugadorId/equipoId were prefilled (from InvitarJugadorSection), show them as read-only to avoid accidental edits */}
          {/* Jugador: mostrar nombre/alias si vienen en prefill, sino mostrar ID o input editable */}
          {valores.jugadorNombre ? (
            <div>
              <p className="block text-sm font-medium text-slate-700 mb-1">Jugador</p>
              <div className="w-full px-3 py-2 border border-slate-200 rounded-md bg-slate-50 text-sm text-slate-700">
                <div className="font-medium">{valores.jugadorNombre}</div>
                {valores.jugadorAlias ? <div className="text-xs text-slate-500">Alias: {valores.jugadorAlias}</div> : null}
              </div>
            </div>
          ) : valores.jugadorId ? (
            <div>
              <p className="block text-sm font-medium text-slate-700 mb-1">Jugador</p>
              <div className="w-full px-3 py-2 border border-slate-200 rounded-md bg-slate-50 text-sm text-slate-700">{valores.jugadorId}</div>
            </div>
          ) : (
            <InputField
              label="ID del Jugador"
              value={valores.jugadorId || ''}
              onChange={(v) => handleChange('jugadorId', v)}
              required
            />
          )}

          {/* Equipo: mostrar nombre si viene en prefill, sino mostrar ID o input editable */}
          {valores.equipoNombre ? (
            <div>
              <p className="block text-sm font-medium text-slate-700 mb-1">Equipo</p>
              <div className="w-full px-3 py-2 border border-slate-200 rounded-md bg-slate-50 text-sm text-slate-700">
            <div className="font-medium">{valores.equipoNombre}</div>
              </div>
            </div>
          ) : valores.equipoId ? (
            <div>
              <p className="block text-sm font-medium text-slate-700 mb-1">Equipo</p>
              <div className="w-full px-3 py-2 border border-slate-200 rounded-md bg-slate-50 text-sm text-slate-700">{valores.equipoId}</div>
            </div>
          ) : (
            <InputField
              label="ID del Equipo"
              value={valores.equipoId || ''}
              onChange={(v) => handleChange('equipoId', v)}
              required
            />
          )}
          <SelectField
            label="Rol"
            value={valores.rol || 'jugador'}
            options={[
              { value: 'jugador', label: 'Jugador' },
              { value: 'entrenador', label: 'Entrenador' },
            ]}
            onChange={(v) => handleChange('rol', v)}
            required
          />
          <InputField
            label="Fecha de Inicio (opcional)"
            type="date"
            value={valores.fechaInicio || ''}
            onChange={(v) => handleChange('fechaInicio', v)}
          />
          <InputField
            label="Fecha de Fin (opcional)"
            type="date"
            value={valores.fechaFin || ''}
            onChange={(v) => handleChange('fechaFin', v)}
          />
        </div>
      );

    case 'jugador-equipo-eliminar':
      return (
        <div className="space-y-4">
          <InputField
            label="ID del Contrato"
            value={valores.contratoId || ''}
            onChange={(v) => handleChange('contratoId', v)}
            required
            placeholder="ID de JugadorEquipo"
          />
        </div>
      );

    case 'participacion-temporada-crear':
      return (
        <div className="space-y-4">
          <InputField
            label="ID del Equipo"
            value={valores.equipoId || ''}
            onChange={(v) => handleChange('equipoId', v)}
            required
          />
          <InputField
            label="ID de la Temporada"
            value={valores.temporadaId || ''}
            onChange={(v) => handleChange('temporadaId', v)}
            required
          />
          <SelectField
            label="Estado"
            value={valores.estado || 'activo'}
            options={[
              { value: 'activo', label: 'Activo' },
              { value: 'inactivo', label: 'Inactivo' },
              { value: 'suspendido', label: 'Suspendido' },
            ]}
            onChange={(v) => handleChange('estado', v)}
          />
          <TextAreaField
            label="Observaciones (opcional)"
            value={valores.observaciones || ''}
            onChange={(v) => handleChange('observaciones', v)}
          />
        </div>
      );

    case 'usuario-crear-equipo':
      return (
        <div className="space-y-4">
          <InputField
            label="Nombre del Equipo"
            value={valores.nombre || ''}
            onChange={(v) => handleChange('nombre', v)}
            required
          />
          <InputField
            label="Tipo (opcional)"
            value={valores.tipo || ''}
            onChange={(v) => handleChange('tipo', v)}
            placeholder="ej: profesional, amateur"
          />
          <InputField
            label="País (opcional)"
            value={valores.pais || ''}
            onChange={(v) => handleChange('pais', v)}
          />
          <InputField
            label="Descripción (opcional)"
            value={valores.descripcion || ''}
            onChange={(v) => handleChange('descripcion', v)}
          />
          <InputField
            label="Sitio Web (opcional)"
            type="url"
            value={valores.sitioWeb || ''}
            onChange={(v) => handleChange('sitioWeb', v)}
          />
        </div>
      );

    // No existía: el formulario salía vacío ('Formulario no disponible') y la solicitud se
    // mandaba con datosPropuestos {}, que el aprobador veía como 'Sin datos adicionales'.
    case 'usuario-crear-organizacion':
      return (
        <div className="space-y-4">
          <InputField
            label="Nombre de la organización"
            value={valores.nombre || ''}
            onChange={(v) => handleChange('nombre', v)}
            required
          />
          <TextAreaField
            label="Descripción (opcional)"
            value={valores.descripcion || ''}
            onChange={(v) => handleChange('descripcion', v)}
          />
          <InputField
            label="Sitio web (opcional)"
            type="url"
            value={valores.sitioWeb || ''}
            onChange={(v) => handleChange('sitioWeb', v)}
          />
        </div>
      );

    case 'usuario-crear-jugador':
      return (
        <div className="space-y-4">
          <InputField
            label="Nombre"
            value={valores.nombre || ''}
            onChange={(v) => handleChange('nombre', v)}
            required
          />
          <InputField
            label="Alias (opcional)"
            value={valores.alias || ''}
            onChange={(v) => handleChange('alias', v)}
          />
          <InputField
            label="Fecha de Nacimiento"
            type="date"
            value={valores.fechaNacimiento || ''}
            onChange={(v) => handleChange('fechaNacimiento', v)}
            required
          />
          <SelectField
            label="Género (opcional)"
            value={valores.genero || ''}
            options={[
              { value: '', label: 'No especificado' },
              { value: 'masculino', label: 'Masculino' },
              { value: 'femenino', label: 'Femenino' },
              { value: 'otro', label: 'Otro' },
            ]}
            onChange={(v) => handleChange('genero', v)}
          />
          <InputField
            label="Nacionalidad (opcional)"
            value={valores.nacionalidad || ''}
            onChange={(v) => handleChange('nacionalidad', v)}
          />
        </div>
      );

    case 'jugador-equipo-editar':
      return (
        <div className="space-y-4">
          <SelectField
            label="Rol"
            value={valores.rol || 'jugador'}
            options={[
              { value: 'jugador', label: 'Jugador' },
              { value: 'entrenador', label: 'Entrenador' },
            ]}
            onChange={(v) => handleChange('rol', v)}
            required
          />
          <InputField
            label="Fecha de Inicio (opcional)"
            type="date"
            value={valores.fechaInicio || ''}
            onChange={(v) => handleChange('fechaInicio', v)}
          />
          <InputField
            label="Fecha de Fin (opcional)"
            type="date"
            value={valores.fechaFin || ''}
            onChange={(v) => handleChange('fechaFin', v)}
          />
          <SelectField
            label="Estado"
            value={valores.estado || 'activo'}
            options={[
              { value: 'activo', label: 'Activo' },
              { value: 'baja', label: 'Baja' },
            ]}
            onChange={(v) => handleChange('estado', v)}
          />
          <InputField
            label="Foto (URL)"
            value={valores.foto || ''}
            onChange={(v) => handleChange('foto', v)}
          />
        </div>
      );

    default:
      return (
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <p className="text-sm text-slate-600">
            Formulario no disponible para este tipo de solicitud
          </p>
        </div>
      );
  }
};

/**
 * Componentes de entrada reutilizables
 */
interface InputFieldProps {
  label: string;
  value: string | number;
  onChange: (value: any) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}

const InputField: React.FC<InputFieldProps> = ({
  label,
  value,
  onChange,
  type = 'text',
  required,
  placeholder,
}) => (
  <div>
    {/* El control va adentro del label: así queda asociado sin necesidad de ids. */}
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500"
      />
    </label>
  </div>
);

interface SelectFieldProps {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  required?: boolean;
}

const SelectField: React.FC<SelectFieldProps> = ({
  label,
  value,
  options,
  onChange,
  required,
}) => (
  <div>
    {/* El control va adentro del label: así queda asociado sin necesidad de ids. */}
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  </div>
);

interface TextAreaFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
}

const TextAreaField: React.FC<TextAreaFieldProps> = ({
  label,
  value,
  onChange,
  required,
  placeholder,
}) => (
  <div>
    {/* El control va adentro del label: así queda asociado sin necesidad de ids. */}
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500"
      />
    </label>
  </div>
);

/**
 * Utilidad para formatear tipos de solicitud
 */
function formatearTipo(tipo: string): string {
  const mapa: Record<string, string> = {
    'jugador-equipo-crear': 'Agregar Jugador al Equipo',
    'jugador-equipo-eliminar': 'Remover Jugador del Equipo',
    'participacion-temporada-crear': 'Inscribir Equipo en Temporada',
    'participacion-temporada-actualizar': 'Actualizar Participación en Temporada',
    'participacion-temporada-eliminar': 'Remover Equipo de Temporada',
    'jugador-temporada-crear': 'Agregar Jugador a Temporada',
    'jugador-temporada-actualizar': 'Actualizar Jugador en Temporada',
    'jugador-temporada-eliminar': 'Remover Jugador de Temporada',
    'usuario-crear-equipo': 'Crear Nuevo Equipo',
    'usuario-crear-jugador': 'Crear Nuevo Jugador',
    'usuario-crear-organizacion': 'Crear Nueva Organización',
    'usuario-solicitar-admin-equipo': 'Solicitar Administración de Equipo',
    'usuario-solicitar-admin-jugador': 'Solicitar Administración de Jugador',
    'usuario-solicitar-admin-organizacion': 'Solicitar Administración de Organización',
  };
  return mapa[tipo] || tipo;
}

export default SolicitudModal;
