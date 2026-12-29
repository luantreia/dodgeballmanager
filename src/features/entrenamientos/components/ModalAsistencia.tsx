import { useCallback, useEffect, useMemo, useState } from 'react';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { formatDateTime } from '../../../shared/utils/formatDate';
import { useAvisoNuevoListener } from '../../notificaciones/context/AvisosContext';
import { MOTIVOS_FALTA, type MotivoFalta } from '../services/seguimientoService';
import {
  guardarAsistencias,
  obtenerEntrenamiento,
  type AsistenciaEntrenamientoEstado,
  type EntrenamientoDetalle,
  type FilaAsistencia,
} from '../services/entrenamientoService';

type Props = {
  entrenamientoId: string;
  onClose: () => void;
  onGuardado: () => void | Promise<void>;
};

/**
 * Los cuatro estados que el DT marca de verdad. `convocado` es el inicial y no se ofrece como
 * opción: es el "todavía no lo marqué", no una decisión.
 */
const ESTADOS: Array<{ valor: AsistenciaEntrenamientoEstado; corto: string; clase: string }> = [
  { valor: 'presente', corto: 'P', clase: 'bg-emerald-600 text-white' },
  { valor: 'tarde', corto: 'T', clase: 'bg-amber-500 text-white' },
  { valor: 'ausente', corto: 'A', clase: 'bg-rose-600 text-white' },
  { valor: 'justificado', corto: 'J', clase: 'bg-slate-500 text-white' },
];

const ETIQUETAS: Record<AsistenciaEntrenamientoEstado, string> = {
  convocado: 'Sin marcar',
  presente: 'Presente',
  tarde: 'Tarde',
  ausente: 'Ausente',
  justificado: 'Justificado',
};

/**
 * Toma de asistencia.
 *
 * Está pensada para usarse de pie, con una mano, mientras el plantel llega: una fila por
 * jugador y cuatro botones grandes por fila, sin desplegables ni modales anidados. Los botones
 * miden 44px porque es la pantalla que más se toca de toda la sección.
 */
const ModalAsistencia = ({ entrenamientoId, onClose, onGuardado }: Props) => {
  const { addToast } = useToast();
  const [detalle, setDetalle] = useState<EntrenamientoDetalle | null>(null);
  const [filas, setFilas] = useState<FilaAsistencia[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [sucio, setSucio] = useState(false);
  const [cierre, setCierre] = useState({ bien: '', mal: '' });

  useEffect(() => {
    let cancelado = false;
    obtenerEntrenamiento(entrenamientoId)
      .then((data) => {
        if (cancelado) return;
        setCierre({ bien: data.cierre?.bien ?? '', mal: data.cierre?.mal ?? '' });
        setDetalle(data);
        setFilas(data.asistencias);
      })
      .catch((error) => {
        if (!cancelado) {
          addToast({
            type: 'error',
            title: 'No pudimos cargar el entrenamiento',
            message: error instanceof Error ? error.message : 'Error inesperado',
          });
        }
      })
      .finally(() => !cancelado && setCargando(false));
    return () => {
      cancelado = true;
    };
  }, [entrenamientoId, addToast]);

  /**
   * Respuestas nuevas de jugadores (voy / no_voy) llegan en vivo. Si el DT tiene cambios sin
   * guardar, no recargamos para no pisarlos: sólo avisamos.
   */
  useAvisoNuevoListener((aviso) => {
    if (aviso.tipo !== 'entrenamiento-respuesta' || aviso.entidadId !== entrenamientoId) return;
    if (sucio) {
      addToast({
        type: 'info',
        title: 'Hay una respuesta nueva',
        message: 'Guardá o cerrá para ver el estado actualizado del plantel.',
      });
      return;
    }
    obtenerEntrenamiento(entrenamientoId)
      .then((data) => {
        setDetalle(data);
        setFilas(data.asistencias);
      })
      .catch(() => undefined);
  });

  const marcar = useCallback((jugadorId: string, estado: AsistenciaEntrenamientoEstado) => {
    setSucio(true);
    setFilas((prev) =>
      prev.map((f) => (f.jugadorId === jugadorId ? { ...f, estado } : f)),
    );
  }, []);

  const marcarMotivo = (jugadorId: string, motivoFalta: MotivoFalta | null) => {
    setSucio(true);
    setFilas((prev) => prev.map((f) => (f.jugadorId === jugadorId ? { ...f, motivoFalta } : f)));
  };

  /** Marcar a todos presentes y corregir las excepciones es mucho más rápido que al revés. */
  const marcarTodos = useCallback((estado: AsistenciaEntrenamientoEstado) => {
    setSucio(true);
    setFilas((prev) => prev.map((f) => ({ ...f, estado })));
  }, []);

  const conteo = useMemo(() => {
    const acc = { presente: 0, tarde: 0, ausente: 0, justificado: 0, convocado: 0 };
    for (const f of filas) acc[f.estado] += 1;
    return acc;
  }, [filas]);

  const guardar = useCallback(async () => {
    setGuardando(true);
    try {
      await guardarAsistencias(
        entrenamientoId,
        filas.map((f) => ({
          jugadorId: f.jugadorId,
          estado: f.estado,
          minutosTarde: f.minutosTarde,
          notas: f.notas,
          motivoFalta: f.estado === 'ausente' || f.estado === 'justificado' ? f.motivoFalta ?? null : null,
        })),
        cierre,
      );
      setSucio(false);
      await Promise.resolve(onGuardado());
      addToast({
        type: 'success',
        title: 'Asistencia guardada',
        message: 'El entrenamiento queda marcado como realizado.',
      });
      onClose();
    } catch (error) {
      addToast({
        type: 'error',
        title: 'No pudimos guardar la asistencia',
        message: error instanceof Error ? error.message : 'Error inesperado',
      });
    } finally {
      setGuardando(false);
    }
  }, [entrenamientoId, filas, cierre, onGuardado, onClose, addToast]);

  return (
    <ModalBase
      isOpen
      onClose={onClose}
      size="lg"
      title="Asistencia"
      subtitle={detalle ? `${formatDateTime(detalle.fecha)}${detalle.lugar ? ` · ${detalle.lugar}` : ''}` : undefined}
      hasUnsavedChanges={sucio}
      unsavedMessage="Marcaste asistencia que todavía no guardaste. ¿Cerrar y perderla?"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 tabular-nums">
            {conteo.presente + conteo.tarde} de {filas.length} presentes
            {conteo.convocado > 0 ? ` · ${conteo.convocado} sin marcar` : ''}
          </p>
          <button
            type="button"
            onClick={() => void guardar()}
            disabled={guardando || filas.length === 0}
            className="min-h-[44px] rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
          >
            {guardando ? 'Guardando…' : 'Guardar asistencia'}
          </button>
        </div>
      }
    >
      {cargando ? (
        <p className="py-8 text-center text-sm text-slate-500">Cargando plantel…</p>
      ) : filas.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Este entrenamiento no tiene jugadores convocados. Revisá que tu plantel tenga contratos
          aceptados.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Marcar a todos:</span>
            {ESTADOS.map((e) => (
              <button
                key={e.valor}
                type="button"
                onClick={() => marcarTodos(e.valor)}
                className="min-h-[44px] rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-slate-300 [touch-action:manipulation]"
              >
                {ETIQUETAS[e.valor]}
              </button>
            ))}
          </div>

          <ul className="divide-y divide-slate-100">
            {filas.map((fila) => (
              <li key={fila.jugadorId} className="flex flex-wrap items-center gap-2 py-2">
                <div className="min-w-0 flex-1 text-sm font-medium text-slate-900 [@media(max-width:359px)]:basis-full">
                  <span className="block break-words">{fila.jugador}</span>
                  {fila.respuesta === 'voy' || fila.respuesta === 'no_voy' ? (
                    <span
                      className={`inline-block rounded-full px-1.5 py-0.5 text-2xs font-semibold ${
                        fila.respuesta === 'voy' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {fila.respuesta === 'voy' ? 'Dijo que va' : 'Avisó que no va'}
                    </span>
                  ) : null}
                  {fila.respuestaMotivo ? <span className="block text-xs font-normal text-slate-600">{fila.respuestaMotivo}</span> : null}
                </div>
                <div className="flex shrink-0 gap-1" role="group" aria-label={`Asistencia de ${fila.jugador}`}>
                  {ESTADOS.map((e) => {
                    const activo = fila.estado === e.valor;
                    return (
                      <button
                        key={e.valor}
                        type="button"
                        onClick={() => marcar(fila.jugadorId, e.valor)}
                        aria-pressed={activo}
                        aria-label={`${ETIQUETAS[e.valor]}: ${fila.jugador}`}
                        title={ETIQUETAS[e.valor]}
                        className={`h-11 w-11 rounded-lg text-sm font-bold transition [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 ${
                          activo ? e.clase : 'border border-slate-200 bg-white text-muted hover:border-slate-300'
                        }`}
                      >
                        {e.corto}
                      </button>
                    );
                  })}
                </div>
                {(fila.estado === 'ausente' || fila.estado === 'justificado') && (
                  <select
                    aria-label={`Motivo de la falta de ${fila.jugador}`}
                    value={fila.motivoFalta ?? ''}
                    onChange={(e) => marcarMotivo(fila.jugadorId, (e.target.value || null) as MotivoFalta | null)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Motivo sin aclarar</option>
                    {Object.entries(MOTIVOS_FALTA).map(([valor, label]) => (
                      <option key={valor} value={valor}>{label}</option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>

          <div className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
            {([['bien', '¿Qué salió bien?'], ['mal', '¿Qué hay que mejorar?']] as const).map(([clave, label]) => (
              <label key={clave} className="text-xs font-medium text-slate-600">
                {label}
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={cierre[clave]}
                  onChange={(e) => {
                    setSucio(true);
                    setCierre((prev) => ({ ...prev, [clave]: e.target.value }));
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900"
                />
              </label>
            ))}
            <p className="text-xs text-slate-500 sm:col-span-2">Los motivos y estas notas sólo los ve el staff.</p>
          </div>
        </div>
      )}
    </ModalBase>
  );
};

export default ModalAsistencia;
