import { useState } from 'react';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import PlanSesion from '../../estrategia/components/PlanSesion';
import { nombreDeTipo } from '../constantes';
import { editarEntrenamiento, recordarEntrenamiento, type EntrenamientoResumen } from '../services/entrenamientoService';

type Props = {
  sesion: EntrenamientoResumen;
  puedeEditar: boolean;
  onClose: () => void;
  onCambio: () => void | Promise<void>;
  onAsistencia: () => void;
  onEditar: () => void;
  onEditarHorario?: () => void;
  onEliminar: () => void;
};

const BTN = 'min-h-[44px] rounded-lg px-4 text-sm font-semibold transition disabled:opacity-50';
const SEC = `${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;

/** Lo que se puede hacer con un entrenamiento tocado en el calendario. */
const ModalSesion = ({ sesion: s, puedeEditar, onClose, onCambio, onAsistencia, onEditar, onEditarHorario, onEliminar }: Props) => {
  const { addToast } = useToast();
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const inicio = new Date(s.fecha);
  const futuro = s.estado === 'programado' && inicio.getTime() > Date.now();
  const citados = Object.values(s.asistencia).reduce((a, b) => a + b, 0);
  const van = s.respuestas?.voy ?? 0;
  const noVan = s.respuestas?.no_voy ?? 0;

  const hacer = async (accion: () => Promise<string>) => {
    setOcupado(true);
    try {
      addToast({ type: 'success', title: 'Listo', message: await accion() });
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: e instanceof Error ? e.message : 'Probá de nuevo en un momento.' });
    } finally {
      setOcupado(false);
    }
  };

  const recordar = () => hacer(async () => {
    const { enviados } = await recordarEntrenamiento(s._id);
    return enviados > 0 ? `Avisamos a ${enviados} que no respondieron.` : 'No queda nadie por avisar.';
  });
  const suspender = () => hacer(async () => {
    await editarEntrenamiento(s._id, { estado: 'cancelado' });
    await onCambio();
    onClose();
    return 'Le avisamos al plantel que ese día no se entrena.';
  });

  return (
    <ModalBase isOpen onClose={onClose} title={s.titulo || 'Entrenamiento'} size="md" bodyClassName="p-4 sm:p-5">
      <div className="space-y-4">
        <div className="text-sm text-slate-700">
          <p className="text-base font-semibold text-slate-900 first-letter:uppercase">
            {inicio.toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false })}
          </p>
          <p>{[nombreDeTipo(s.tipo), `${s.duracionMinutos} min`, s.lugar].filter(Boolean).join(' · ')}</p>
          {s.origenRecurrente && <p className="text-slate-500">↻ Se repite todas las semanas{s.modificado ? ' (este día está cambiado)' : ''}</p>}
          {s.estado === 'cancelado' && <p className="mt-1 font-semibold text-rose-700">Cancelado</p>}
        </div>

        {s.estado === 'programado' && (
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[['Van', van, 'text-emerald-700'], ['No van', noVan, 'text-rose-700'], ['Sin responder', Math.max(0, citados - van - noVan), 'text-slate-700']].map(([nombre, n, color]) => (
              <div key={nombre} className="flex flex-col-reverse rounded-lg bg-slate-50 p-2">
                <dt className="text-xs text-slate-600">{nombre}</dt>
                <dd className={`text-xl font-bold tabular-nums ${color}`}>{n}</dd>
              </div>
            ))}
          </dl>
        )}

        {/* `ejercicios` sólo llega si quien mira es del staff. */}
        {s.ejercicios && s.estado !== 'cancelado' && <PlanSesion sesion={s} puedeEditar={puedeEditar} onCambio={onCambio} />}

        {puedeEditar && (confirmar ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
            <p className="text-sm text-rose-900">¿Suspender el entrenamiento de este día? Le avisamos al plantel.{s.origenRecurrente ? ' El resto de las semanas sigue igual.' : ''}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={ocupado} onClick={() => void suspender()} className={`${BTN} bg-rose-600 text-white hover:bg-rose-700`}>Sí, suspender</button>
              <button type="button" onClick={() => setConfirmar(false)} className={SEC}>Volver</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {s.estado !== 'cancelado' && (
              <button type="button" onClick={onAsistencia} className={futuro ? SEC : `${BTN} bg-brand-600 text-white hover:bg-brand-700`}>
                {futuro ? 'Ver quiénes van' : s.estado === 'realizado' ? 'Ver asistencia' : 'Tomar asistencia'}
              </button>
            )}
            {futuro && (
              <>
                <button type="button" disabled={ocupado} onClick={() => void recordar()} className={SEC}>Recordarles</button>
                <button type="button" onClick={onEditar} className={SEC}>{s.origenRecurrente ? 'Cambiar sólo este día' : 'Cambiar'}</button>
                {onEditarHorario && <button type="button" onClick={onEditarHorario} className={SEC}>Cambiar todas las semanas</button>}
                <button type="button" onClick={() => setConfirmar(true)} className={`${BTN} text-rose-700 hover:bg-rose-50`}>Suspender este día</button>
              </>
            )}
            {!futuro && <button type="button" onClick={onEliminar} className={`${BTN} text-rose-700 hover:bg-rose-50`}>Eliminar</button>}
          </div>
        ))}
      </div>
    </ModalBase>
  );
};

export default ModalSesion;
