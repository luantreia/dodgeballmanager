import { useCallback, useEffect, useMemo, useState } from 'react';
import { esSoloDia, fechaDePartido } from '../../../shared/utils/fechaPartido';
import { useNavigate } from 'react-router-dom';
import ConfirmModal from '../../../shared/components/ConfirmModal/ConfirmModal';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import CalendarioSemanal, { lunesDe, sumarDias, type EventoCalendario } from '../../../shared/features/calendario/CalendarioSemanal';
import { toLocalDatePart } from '../../../shared/utils/formatDate';
import type { Partido } from '../../../shared/utils/types/types';
import { getPartidos } from '../../partidos/services/partidoService';
import { DIAS, infoDia, nombreDeTipo } from '../constantes';
import { listarHorarios, terminarHorario, type EntrenamientoResumen, type HorarioFijo } from '../services/entrenamientoService';
import ModalEntrenamiento, { type EdicionEntrenamiento } from './ModalEntrenamiento';
import ModalSesion from './ModalSesion';

type Props = {
  equipoId: string;
  puedeEditar: boolean;
  entrenamientos: EntrenamientoResumen[];
  cargando: boolean;
  onCambio: () => void | Promise<void>;
  onAsistencia: (id: string) => void;
  onEliminar: (sesion: EntrenamientoResumen) => void;
};

/** Días de un horario fijo que todavía no se agendaron: se muestran para poder mirar más adelante. */
const previstos = (horarios: HorarioFijo[], semana: Date, agendadoHasta: number): EventoCalendario[] =>
  horarios.flatMap((h) => {
    const dia = sumarDias(semana, (infoDia(h.diaSemana).js + 6) % 7);
    const clave = toLocalDatePart(dia.toISOString());
    const [hora, minuto] = h.horaInicio.split(':').map(Number);
    const inicio = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora, minuto);
    if (dia.getTime() <= agendadoHasta || (h.desde && clave < h.desde) || (h.hasta && clave > h.hasta) || h.excepciones.includes(clave)) return [];
    return [{ id: `${h._id}-${clave}`, inicio, titulo: nombreDeTipo(h.tipo), detalle: h.lugar, tono: 'entrenamiento' as const, semanal: true, previsto: true }];
  });

const SeccionCalendario = ({ equipoId, puedeEditar, entrenamientos, cargando, onCambio, onAsistencia, onEliminar }: Props) => {
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [semana, setSemana] = useState(() => lunesDe(new Date()));
  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [horarios, setHorarios] = useState<HorarioFijo[]>([]);
  const [edicion, setEdicion] = useState<EdicionEntrenamiento | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [aTerminar, setATerminar] = useState<HorarioFijo | null>(null);

  const cargarHorarios = useCallback(async () => {
    try {
      setHorarios(await listarHorarios(equipoId));
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'No pudimos cargar los horarios fijos' });
    }
  }, [equipoId, addToast]);

  useEffect(() => {
    setHorarios([]);
    void cargarHorarios();
  }, [cargarHorarios]);
  useEffect(() => {
    let vigente = true;
    setPartidos([]);
    // Los partidos acompañan: si fallan, el calendario de entrenamientos sigue sirviendo.
    getPartidos({ equipoId }).then((p) => { if (vigente) setPartidos(p); }).catch(() => {});
    return () => { vigente = false; };
  }, [equipoId]);

  const refrescar = async () => { await Promise.all([onCambio(), cargarHorarios()]); };

  const eventos = useMemo<EventoCalendario[]>(() => {
    const deEntrenamientos = entrenamientos.map((e): EventoCalendario => {
      const van = e.respuestas?.voy ?? 0;
      return {
        id: e._id,
        inicio: new Date(e.fecha),
        titulo: e.titulo || nombreDeTipo(e.tipo),
        detalle: e.lugar,
        tono: 'entrenamiento',
        semanal: !!e.origenRecurrente,
        cancelado: e.estado === 'cancelado',
        marca: e.estado === 'realizado'
          ? { texto: `${e.asistencia.presente + e.asistencia.tarde} fueron`, tono: 'bien' }
          : { texto: `${van} ${van === 1 ? 'va' : 'van'}`, tono: van ? 'bien' : 'pendiente' },
        onClick: () => setAbierta(e._id),
      };
    });
    const dePartidos = partidos.flatMap((p): EventoCalendario[] => {
      const inicio = p.fechaAConfirmar ? null : fechaDePartido(p.fechaISO);
      if (!inicio) return [];
      const rival = p.equipoLocal?._id === equipoId ? p.equipoVisitante?.nombre : p.equipoLocal?.nombre;
      return [{
        id: p.id,
        inicio,
        sinHora: esSoloDia(p.fechaISO),
        titulo: `vs ${rival ?? p.rival ?? 'rival a confirmar'}`,
        detalle: p.competencia?.nombre ?? 'Partido',
        tono: 'partido',
        cancelado: p.estado === 'cancelado',
        onClick: () => navigate('/partidos'),
      }];
    });
    // El servidor agenda 4 semanas; lo que sigue se muestra como previsto.
    return [...deEntrenamientos, ...dePartidos, ...previstos(horarios, semana, sumarDias(new Date(), 28).getTime())];
  }, [entrenamientos, partidos, horarios, semana, equipoId, navigate]);

  const lugares = useMemo(() => [...new Set([...entrenamientos.map((e) => e.lugar), ...horarios.map((h) => h.lugar)].filter(Boolean))], [entrenamientos, horarios]);
  const sesion = entrenamientos.find((e) => e._id === abierta) ?? null;
  const horarioDe = (s: EntrenamientoResumen) => horarios.find((h) => h._id === s.origenRecurrente);

  const terminar = async (h: HorarioFijo) => {
    try {
      await terminarHorario(h._id);
      await refrescar();
      addToast({ type: 'success', title: 'Listo', message: 'Ya no se repite. Le avisamos al plantel.' });
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo terminar', message: e instanceof Error ? e.message : 'Probá de nuevo.' });
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-card sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Calendario semanal</h2>
          {puedeEditar && (
            <button type="button" onClick={() => setEdicion({ que: 'nuevo', dia: new Date() })} className="min-h-[44px] rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
              Nuevo entrenamiento
            </button>
          )}
        </div>
        <CalendarioSemanal
          semana={semana}
          onSemana={setSemana}
          eventos={eventos}
          cargando={cargando && entrenamientos.length === 0}
          onAgregar={puedeEditar ? (dia) => setEdicion({ que: 'nuevo', dia }) : undefined}
          vacio="Esta semana no hay entrenamientos ni partidos."
        />
      </section>

      {horarios.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <h2 className="text-base font-semibold text-slate-900">Horarios fijos</h2>
          <p className="text-xs text-slate-500">Se agendan solos, cuatro semanas para adelante.</p>
          <ul className="mt-2 divide-y divide-slate-100">
            {[...horarios].sort((a, b) => DIAS.indexOf(infoDia(a.diaSemana)) - DIAS.indexOf(infoDia(b.diaSemana))).map((h) => (
              <li key={h._id} className="flex flex-wrap items-center gap-x-3 py-2">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-sm font-medium text-slate-900">{infoDia(h.diaSemana).plural}, {h.horaInicio} a {h.horaFin}</p>
                  <p className="text-xs text-slate-500">
                    {[h.abierto && 'Abierto a gente nueva', nombreDeTipo(h.tipo), h.lugar, h.hasta && `hasta el ${h.hasta.split('-').reverse().join('/')}`].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {puedeEditar && (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setEdicion({ que: 'horario', horario: h })} className="min-h-[44px] rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">Cambiar</button>
                    <button type="button" onClick={() => setATerminar(h)} className="min-h-[44px] rounded-lg px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50">Terminar</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {sesion && (
        <ModalSesion
          sesion={sesion}
          puedeEditar={puedeEditar}
          onClose={() => setAbierta(null)}
          onCambio={refrescar}
          onAsistencia={() => { setAbierta(null); onAsistencia(sesion._id); }}
          onEditar={() => { setAbierta(null); setEdicion({ que: 'sesion', sesion }); }}
          onEditarHorario={horarioDe(sesion) && (() => { setAbierta(null); setEdicion({ que: 'horario', horario: horarioDe(sesion) as HorarioFijo }); })}
          onEliminar={() => { setAbierta(null); onEliminar(sesion); }}
        />
      )}
      {edicion && <ModalEntrenamiento equipoId={equipoId} edicion={edicion} lugares={lugares} onClose={() => setEdicion(null)} onGuardado={refrescar} />}
      <ConfirmModal
        isOpen={aTerminar !== null}
        variant="danger"
        title="Terminar el horario fijo"
        message={aTerminar ? `${infoDia(aTerminar.diaSemana).plural} a las ${aTerminar.horaInicio} no se entrena más. Se borran los que faltan; los que ya pasaron quedan con su asistencia.` : ''}
        confirmLabel="Terminar"
        cancelLabel="Cancelar"
        onCancel={() => setATerminar(null)}
        onConfirm={() => { const h = aTerminar; setATerminar(null); if (h) void terminar(h); }}
      />
    </div>
  );
};

export default SeccionCalendario;
