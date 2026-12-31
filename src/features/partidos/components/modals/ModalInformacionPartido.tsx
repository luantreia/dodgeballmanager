import { useCallback, useEffect, useMemo, useState } from 'react';
import ModalBase from '../../../../shared/components/ModalBase/ModalBase';
import {
  getPartidoDetallado,
  recalcularMarcadorPartido,
  editarPartido,
  extractEquipoId,
  type PartidoDetallado,
} from '../../services/partidoService';
import type { Competencia } from '../../../../shared/utils/types/types';
import { getParticipaciones as getCompetencias } from '../../../competencias/services/equipoCompetenciaService';
import { useEquipo } from '../../../../app/providers/EquipoContext';
import { useToast } from '../../../../shared/components/Toast/ToastProvider';
import { esSoloDia, fechaDesdeInput, formatFechaPartido, valorInputPartido } from '../../../../shared/utils/fechaPartido';
import SelectorSede, { lugarDe, lugarParaGuardar, textoLugar, type Lugar } from '../../../../shared/features/sedes/SelectorSede';
import { extraerYoutubeId } from '../../../../shared/utils/youtube';
import ModalSolicitudVideoPartido from './ModalSolicitudVideoPartido';

interface ModalInformacionPartidoProps {
  partidoId: string | null;
  isOpen: boolean;
  onClose: () => void;
  modoSoloLectura?: boolean;
}

const ModalInformacionPartido = ({ partidoId, isOpen, onClose, modoSoloLectura = false }: ModalInformacionPartidoProps) => {
  const { addToast } = useToast();
  const { equipoSeleccionado } = useEquipo();
  const [partido, setPartido] = useState<PartidoDetallado | null>(null);
  const [loading, setLoading] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [datosEdicion, setDatosEdicion] = useState<{
    fecha: string;
    lugar: Lugar;
    estado: string;
    nombrePartido: string;
    marcadorLocal: number;
    marcadorVisitante: number;
    marcadorModificadoManualmente: boolean;
    modalidad: string;
    categoria: string;
    competencia: string;
    videoUrl: string;
  } | null>(null);
  const [competencias, setCompetencias] = useState<Competencia[]>([]);
  const [solicitudVideoAbierta, setSolicitudVideoAbierta] = useState(false);

  const temporadaPartido = (partido as PartidoDetallado & { temporada?: string | { nombre?: string } })?.temporada;
  const fasePartido = (partido as PartidoDetallado & { fase?: string | { nombre?: string } })?.fase;

  const equipoContextoId = useMemo(() => {
    if (!partido) return undefined;
    return extractEquipoId(partido.equipoLocal) ?? extractEquipoId(partido.equipoVisitante);
  }, [partido]);

  const cargar = useCallback(async () => {
    if (!isOpen || !partidoId) {
      setPartido(null);
      setDatosEdicion(null);
      return;
    }
    try {
      setLoading(true);
      const detalle = await getPartidoDetallado(partidoId);
      setPartido(detalle);
      setDatosEdicion({
        fecha: valorInputPartido(detalle.fecha),
        lugar: lugarDe(detalle),
        estado: detalle.estado || 'programado',
        nombrePartido: detalle.nombrePartido || '',
        marcadorLocal: detalle.marcadorLocal || 0,
        marcadorVisitante: detalle.marcadorVisitante || 0,
        marcadorModificadoManualmente: detalle.marcadorModificadoManualmente || false,
        modalidad: detalle.modalidad || '',
        categoria: detalle.categoria || '',
        competencia:
          typeof detalle.competencia === 'string'
            ? detalle.competencia
            : (detalle.competencia as { _id?: string } | undefined)?._id || '',
        videoUrl: (detalle as any).videoUrl || '',
      });
    } catch (err) {
      console.error('Error al cargar información del partido:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos obtener los datos del partido.' });
    } finally {
      setLoading(false);
    }
  }, [addToast, isOpen, partidoId]);

  const cargarCompetencias = useCallback(async () => {
    try {
      if (!equipoContextoId) {
        setCompetencias([]);
        return;
      }
      const participaciones = await getCompetencias({ equipoId: equipoContextoId });
      const comps = Array.isArray(participaciones)
        ? participaciones.map((p) => p.competencia).filter((c): c is Competencia => Boolean(c?.id))
        : [];
      setCompetencias(comps);
    } catch (err) {
      console.error('Error al cargar competencias:', err);
    }
  }, [equipoContextoId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    void cargarCompetencias();
  }, [cargarCompetencias]);

  const handleGuardar = async () => {
    if (!partidoId || !datosEdicion) return;
    if (datosEdicion.videoUrl && !extraerYoutubeId(datosEdicion.videoUrl)) {
      addToast({ type: 'error', title: 'Link inválido', message: 'El link de video no parece ser un link de YouTube válido.' });
      return;
    }
    try {
      const { fecha, lugar, ...rest } = datosEdicion;
      const payload = {
        ...rest,
        ...lugarParaGuardar(lugar),
        fecha: fechaDesdeInput(fecha, partido?.fecha),
      };
      await editarPartido(partidoId, payload);
      await cargar();
      setModoEdicion(false);
      addToast({ type: 'success', title: 'Guardado', message: 'Se actualizaron los datos del partido' });
    } catch (err) {
      console.error('Error al guardar partido:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos guardar los cambios' });
    }
  };

  const handleRecalcular = async () => {
    if (!partidoId) return;
    try {
      const actualizado = await recalcularMarcadorPartido(partidoId);
      setPartido((prev) => (prev ? { ...prev, ...actualizado } : prev));
      setDatosEdicion((prev) =>
        prev
          ? {
              ...prev,
              marcadorLocal: actualizado.marcadorLocal || 0,
              marcadorVisitante: actualizado.marcadorVisitante || 0,
              marcadorModificadoManualmente: false,
            }
          : prev,
      );
      addToast({ type: 'success', title: 'Marcador actualizado', message: 'Marcador recalculado desde sets' });
    } catch (err) {
      console.error('Error al recalcular marcador:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos recalcular el marcador' });
    }
  };

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title="Detalles del partido"
      subtitle={modoSoloLectura ? 'Información de competencia (solo lectura)' : 'Información básica y edición rápida'}
      size="lg"
     
    >
      <div className="space-y-4 px-6 pb-6">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-4 animate-pulse rounded bg-slate-200" />
            ))}
          </div>
        ) : partido && datosEdicion ? (
          <div >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Información del Partido</h2>
              {!modoEdicion ? (
                <div className="flex flex-wrap gap-2">
                  {!modoSoloLectura ? (
                    <button
                      type="button"
                      onClick={() => setModoEdicion(true)}
                      className="px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700"
                    >
                      Editar
                    </button>
                  ) : (
                    <>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                        Partido de competencia: solo lectura
                      </span>
                      <button
                        type="button"
                        onClick={() => setSolicitudVideoAbierta(true)}
                        className="px-3 py-1 text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 rounded-full hover:bg-brand-100"
                      >
                        Solicitar video
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-x-2">
                  <button
                    onClick={handleGuardar}
                    className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                  >
                    Guardar
                  </button>
                  <button
                    onClick={() => setModoEdicion(false)}
                    className="px-4 py-2 bg-slate-500 text-white rounded hover:bg-slate-600"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>

            {modoEdicion ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="modalinformacionpartido-nombre-del-partido" className="block text-sm font-medium text-slate-700">Nombre del Partido</label>
                  <input id="modalinformacionpartido-nombre-del-partido"
                    type="text"
                    value={datosEdicion.nombrePartido}
                    onChange={(e) =>
                      setDatosEdicion((prev) => (prev ? { ...prev, nombrePartido: e.target.value } : prev))
                    }
                    className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="modalinformacionpartido-fecha-y-hora" className="block text-sm font-medium text-slate-700">Fecha y Hora</label>
                    <input id="modalinformacionpartido-fecha-y-hora"
                      type="datetime-local"
                      value={datosEdicion.fecha}
                      onChange={(e) =>
                        setDatosEdicion((prev) => (prev ? { ...prev, fecha: e.target.value } : prev))
                      }
                      className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                    />
                    {esSoloDia(partido?.fecha) && (
                      <p className="mt-1 text-xs text-slate-600">Todavía no tiene hora. Si dejás 00:00, se guarda sólo el día.</p>
                    )}
                  </div>
                  <SelectorSede
                    value={datosEdicion.lugar}
                    onChange={(lugar) => setDatosEdicion((prev) => (prev ? { ...prev, lugar } : prev))}
                    equipoId={equipoSeleccionado?.id}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="modalinformacionpartido-estado" className="block text-sm font-medium text-slate-700">Estado</label>
                    <select id="modalinformacionpartido-estado"
                      value={datosEdicion.estado}
                      onChange={(e) =>
                        setDatosEdicion((prev) => (prev ? { ...prev, estado: e.target.value } : prev))
                      }
                      className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                    >
                      <option value="programado">Programado</option>
                      <option value="en_juego">En Juego</option>
                      <option value="finalizado">Finalizado</option>
                      <option value="suspendido">Suspendido</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="modalinformacionpartido-modalidad" className="block text-sm font-medium text-slate-700">Modalidad</label>
                    <select id="modalinformacionpartido-modalidad"
                      value={datosEdicion.modalidad}
                      onChange={(e) =>
                        setDatosEdicion((prev) => (prev ? { ...prev, modalidad: e.target.value } : prev))
                      }
                      className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                    >
                      <option value="">Seleccionar...</option>
                      <option value="Foam">Foam</option>
                      <option value="Cloth">Cloth</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="modalinformacionpartido-categoria" className="block text-sm font-medium text-slate-700">Categoría</label>
                    <select id="modalinformacionpartido-categoria"
                      value={datosEdicion.categoria}
                      onChange={(e) =>
                        setDatosEdicion((prev) => (prev ? { ...prev, categoria: e.target.value } : prev))
                      }
                      className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                    >
                      <option value="">Seleccionar...</option>
                      <option value="Masculino">Masculino</option>
                      <option value="Femenino">Femenino</option>
                      <option value="Mixto">Mixto</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="modalinformacionpartido-competencia" className="block text-sm font-medium text-slate-700">Competencia</label>
                  <select id="modalinformacionpartido-competencia"
                    value={datosEdicion.competencia}
                    onChange={(e) =>
                      setDatosEdicion((prev) => (prev ? { ...prev, competencia: e.target.value } : prev))
                    }
                    className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                  >
                    <option value="">Sin competencia</option>
                    {competencias.map((competencia) => (
                      <option key={competencia.id} value={competencia.id}>
                        {competencia.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="modalinformacionpartido-marcador-local" className="block text-sm font-medium text-slate-700">Marcador Local</label>
                    <input id="modalinformacionpartido-marcador-local"
                      type="number"
                      value={datosEdicion.marcadorLocal}
                      onChange={(e) =>
                        setDatosEdicion((prev) =>
                          prev
                            ? {
                                ...prev,
                                marcadorLocal: Number(e.target.value),
                                marcadorModificadoManualmente: true,
                              }
                            : prev,
                        )
                      }
                      className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                      min="0"
                    />
                  </div>
                  <div>
                    <label htmlFor="modalinformacionpartido-marcador-visitante" className="block text-sm font-medium text-slate-700">Marcador Visitante</label>
                    <input id="modalinformacionpartido-marcador-visitante"
                      type="number"
                      value={datosEdicion.marcadorVisitante}
                      onChange={(e) =>
                        setDatosEdicion((prev) =>
                          prev
                            ? {
                                ...prev,
                                marcadorVisitante: Number(e.target.value),
                                marcadorModificadoManualmente: true,
                              }
                            : prev,
                        )
                      }
                      className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                      min="0"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="modalinformacionpartido-video-de-youtube-en-vivo-o-fin" className="block text-sm font-medium text-slate-700">Video de YouTube (en vivo o final)</label>
                  <input id="modalinformacionpartido-video-de-youtube-en-vivo-o-fin"
                    type="text"
                    value={datosEdicion.videoUrl}
                    onChange={(e) =>
                      setDatosEdicion((prev) => (prev ? { ...prev, videoUrl: e.target.value } : prev))
                    }
                    placeholder="https://youtube.com/watch?v=..."
                    className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-500 focus:ring-brand-500"
                  />
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleRecalcular}
                    className="text-sm text-brand-600 hover:text-brand-800"
                  >
                    Recalcular marcador
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p><strong>Nombre:</strong> {partido.nombrePartido || 'No especificado'}</p>
                <p><strong>Fecha:</strong> {partido.fechaConfirmada === false ? 'A confirmar' : partido.fecha ? formatFechaPartido(partido.fecha) : 'No especificada'}</p>
                <p><strong>Ubicación:</strong> {textoLugar(partido) || 'No especificada'}</p>
                <p><strong>Estado:</strong> {partido.estado || 'No especificado'}</p>
                <p><strong>Modalidad:</strong> {partido.modalidad || 'No especificada'}</p>
                <p><strong>Categoría:</strong> {partido.categoria || 'No especificada'}</p>
                <p>
                  <strong>Competencia:</strong>{' '}
                  {typeof partido.competencia === 'string'
                    ? partido.competencia
                    : partido.competencia?.nombre || 'No especificada'}
                </p>
                <p>
                  <strong>Temporada:</strong>{' '}
                  {typeof temporadaPartido === 'string'
                    ? temporadaPartido
                    : temporadaPartido?.nombre || 'No especificada'}
                </p>
                <p>
                  <strong>Fase:</strong>{' '}
                  {typeof fasePartido === 'string'
                    ? fasePartido
                    : fasePartido?.nombre || 'No especificada'}
                </p>
                <p>
                  <strong>Marcador:</strong> {partido.marcadorLocal} - {partido.marcadorVisitante}
                </p>
                {(partido as any).videoUrl && extraerYoutubeId((partido as any).videoUrl) && (
                  <p>
                    <strong>Video:</strong>{' '}
                    <a
                      href={(partido as any).videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-brand-600 hover:underline"
                    >
                      Ver video
                    </a>
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Seleccioná un partido para ver su información.</p>
        )}
      </div>
      {partidoId && (
        <ModalSolicitudVideoPartido
          isOpen={solicitudVideoAbierta}
          onClose={() => setSolicitudVideoAbierta(false)}
          partidoId={partidoId}
        />
      )}
    </ModalBase>
  );
};

export default ModalInformacionPartido;
