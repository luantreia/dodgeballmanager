import { useEffect, useId, useState } from 'react';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';
import { toLocalDatePart } from '../../../shared/utils/formatDate';
import { DIAS, TIPOS, infoDia } from '../constantes';
import {
  crearEntrenamiento,
  crearHorarios,
  editarEntrenamiento,
  editarHorario,
  type DiaSemana,
  type EntrenamientoResumen,
  type EntrenamientoTipo,
  type HorarioFijo,
} from '../services/entrenamientoService';

export type EdicionEntrenamiento =
  | { que: 'nuevo'; dia: Date }
  | { que: 'sesion'; sesion: EntrenamientoResumen }
  | { que: 'horario'; horario: HorarioFijo };

type Props = {
  equipoId: string;
  edicion: EdicionEntrenamiento;
  /** Lugares ya usados, para no escribirlos cada vez. */
  lugares: string[];
  onClose: () => void;
  onGuardado: () => void | Promise<void>;
};

const CAMPO = 'mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500';
const ETIQUETA = 'block text-sm font-medium text-slate-700';
const opcion = (activa: boolean) =>
  `min-h-[44px] rounded-lg border px-3 text-sm font-semibold transition ${
    activa ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
  }`;

const horaDe = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
/** Si termina «antes» de empezar, cruza la medianoche. */
const duracion = (inicio: string, fin: string) => (minutos(fin) - minutos(inicio) + 1440) % 1440;

const inicial = (edicion: EdicionEntrenamiento) => {
  if (edicion.que === 'horario') {
    const { horario: h } = edicion;
    return { fecha: '', dias: [h.diaSemana], inicio: h.horaInicio, fin: h.horaFin, lugar: h.lugar, tipo: h.tipo, hasta: h.hasta ?? '' };
  }
  if (edicion.que === 'sesion') {
    const { sesion: s } = edicion;
    const d = new Date(s.fecha);
    return {
      fecha: toLocalDatePart(s.fecha), dias: [] as DiaSemana[], inicio: horaDe(d),
      fin: horaDe(new Date(d.getTime() + (s.duracionMinutos || 90) * 60000)), lugar: s.lugar ?? '', tipo: s.tipo, hasta: '',
    };
  }
  const dia = DIAS.find((d) => d.js === edicion.dia.getDay()) ?? DIAS[0];
  return { fecha: toLocalDatePart(edicion.dia.toISOString()), dias: [dia.valor], inicio: '20:00', fin: '21:30', lugar: '', tipo: 'general' as EntrenamientoTipo, hasta: '' };
};

/** Un solo formulario para crear, cambiar un día suelto o cambiar el horario fijo. */
const ModalEntrenamiento = ({ equipoId, edicion, lugares, onClose, onGuardado }: Props) => {
  const { addToast } = useToast();
  const id = useId();
  const [v, setV] = useState(() => ({ ...inicial(edicion) }));
  const [repite, setRepite] = useState(edicion.que === 'horario');
  const [abierto, setAbierto] = useState(edicion.que === 'horario' && !!edicion.horario.abierto);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const poner = (cambio: Partial<typeof v>) => setV((prev) => ({ ...prev, ...cambio }));
  const esNuevo = edicion.que === 'nuevo';

  // Con el nombre de una sede, Public puede avisar que ahí hay actividad. Sin la lista se escribe igual.
  const [sedes, setSedes] = useState<string[]>([]);
  useEffect(() => {
    authFetch<{ nombre: string }[]>('/sedes').then((s) => setSedes(s.map((x) => x.nombre))).catch(() => {});
  }, []);
  const opcionesDeLugar = [...new Set([...lugares, ...sedes])];

  const elegirDia = (dia: DiaSemana) => {
    if (!esNuevo) return poner({ dias: [dia] });
    return poner({ dias: v.dias.includes(dia) ? v.dias.filter((d) => d !== dia) : [...v.dias, dia] });
  };

  const guardar = async () => {
    const dura = duracion(v.inicio, v.fin);
    if (!v.inicio || !v.fin || !dura) return setError('Revisá la hora de inicio y de fin.');
    if (repite && !v.dias.length) return setError('Elegí al menos un día.');
    const cuando = new Date(`${v.fecha}T${v.inicio}`);
    if (repite && abierto && !v.lugar.trim()) return setError('Para abrirlo a gente nueva, elegí dónde.');
    if (!repite && Number.isNaN(cuando.getTime())) return setError('Elegí la fecha.');

    setGuardando(true);
    setError('');
    const comun = { lugar: v.lugar.trim(), tipo: v.tipo };
    try {
      let aviso = 'Le avisamos al plantel.';
      if (edicion.que === 'horario') {
        await editarHorario(edicion.horario._id, { ...comun, diaSemana: v.dias[0], horaInicio: v.inicio, horaFin: v.fin, hasta: v.hasta || null, abierto });
        aviso = 'Los próximos entrenamientos ya siguen este horario.';
      } else if (edicion.que === 'sesion') {
        await editarEntrenamiento(edicion.sesion._id, { ...comun, fecha: cuando.toISOString(), duracionMinutos: dura });
        aviso = 'Cambió sólo este día.';
      } else if (repite) {
        await crearHorarios({ ...comun, equipo: equipoId, dias: v.dias, horaInicio: v.inicio, horaFin: v.fin, hasta: v.hasta || undefined, abierto });
      } else {
        const creado = await crearEntrenamiento({ ...comun, equipo: equipoId, fecha: cuando.toISOString(), duracionMinutos: dura });
        aviso = creado.aviso ?? `Citamos a ${creado.convocados} jugador${creado.convocados === 1 ? '' : 'es'} con contrato vigente.`;
      }
      await onGuardado();
      addToast({ type: 'success', title: 'Listo', message: aviso });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar. Probá de nuevo.');
      setGuardando(false);
    }
  };

  const titulo = esNuevo
    ? 'Nuevo entrenamiento'
    : edicion.que === 'sesion' ? 'Cambiar sólo este día' : `Cambiar el horario de ${infoDia(edicion.horario.diaSemana).plural.toLowerCase()}`;

  return (
    <ModalBase
      isOpen
      onClose={onClose}
      title={titulo}
      size="md"
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button type="submit" form={`${id}-form`} disabled={guardando} className="min-h-[44px] rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {guardando ? 'Guardando…' : esNuevo ? 'Crear y avisar' : 'Guardar'}
          </button>
        </div>
      }
    >
      <form id={`${id}-form`} className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
        {esNuevo && (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="¿Se repite?">
            <button type="button" aria-pressed={!repite} onClick={() => setRepite(false)} className={opcion(!repite)}>Una vez</button>
            <button type="button" aria-pressed={repite} onClick={() => setRepite(true)} className={opcion(repite)}>Todas las semanas</button>
          </div>
        )}

        {repite ? (
          <div role="group" aria-labelledby={`${id}-dias`}>
            <p id={`${id}-dias`} className={ETIQUETA}>{esNuevo ? 'Qué días' : 'Qué día'}</p>
            <div className="mt-1 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
              {DIAS.map((d) => (
                <button key={d.valor} type="button" aria-label={d.label} aria-pressed={v.dias.includes(d.valor)} onClick={() => elegirDia(d.valor)} className={`${opcion(v.dias.includes(d.valor))} px-1`}>
                  {d.corto}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <label className={ETIQUETA}>
            Fecha
            <input type="date" required value={v.fecha} onChange={(e) => poner({ fecha: e.target.value })} className={CAMPO} />
          </label>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className={ETIQUETA}>
            Empieza
            <input type="time" required value={v.inicio} onChange={(e) => poner({ inicio: e.target.value })} className={CAMPO} />
          </label>
          <label className={ETIQUETA}>
            Termina
            <input type="time" required value={v.fin} onChange={(e) => poner({ fin: e.target.value })} className={CAMPO} />
          </label>
        </div>

        <label className={ETIQUETA}>
          Dónde (opcional)
          <input type="text" list={`${id}-lugares`} value={v.lugar} onChange={(e) => poner({ lugar: e.target.value })} placeholder="Gimnasio, club…" className={CAMPO} />
          <datalist id={`${id}-lugares`}>{opcionesDeLugar.map((l) => <option key={l} value={l} />)}</datalist>
        </label>
        {repite && (
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input type="checkbox" checked={abierto} onChange={(e) => setAbierto(e.target.checked)} aria-describedby={`${id}-abierto`} className="mt-0.5 h-5 w-5 rounded border-slate-300 text-brand-600" />
            <span>
              <span className="block text-sm font-medium text-slate-900">Abierto a gente nueva</span>
              <span id={`${id}-abierto`} className="block text-xs text-slate-600">
                {abierto
                  ? 'Cualquiera ve en Public el equipo, la sede, el día y el horario. Elegí una sede de la lista.'
                  : 'En Public no se ve ni el equipo ni el horario: la sede sólo figura con «actividad de equipo, cerrada».'}
              </span>
            </span>
          </label>
        )}

        <label className={ETIQUETA}>
          Tipo
          <select value={v.tipo} onChange={(e) => poner({ tipo: e.target.value as EntrenamientoTipo })} className={CAMPO}>
            {TIPOS.map((t) => <option key={t.valor} value={t.valor}>{t.label}</option>)}
          </select>
        </label>

        {repite && (
          <label className={ETIQUETA}>
            Hasta cuándo (opcional)
            <input type="date" value={v.hasta} onChange={(e) => poner({ hasta: e.target.value })} className={CAMPO} />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              {esNuevo ? 'Sin fecha, sigue todas las semanas hasta que lo termines.' : 'Los días que cambiaste sueltos quedan como están.'}
            </span>
          </label>
        )}

        {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
        <p className="text-xs text-slate-500">{repite && abierto ? 'Las respuestas y la asistencia las ven sólo los jugadores y el staff.' : 'Lo ven sólo los jugadores y el staff del equipo.'}</p>
      </form>
    </ModalBase>
  );
};

export default ModalEntrenamiento;
