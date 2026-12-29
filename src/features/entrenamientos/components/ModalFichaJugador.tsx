import { useState } from 'react';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import {
  diaCorto,
  ETIQUETAS,
  FUNDAMENTOS,
  guardarEstadoFisico,
  guardarEtiquetas,
  guardarEvaluacion,
  hoyISO,
  NIVELES,
  type Etiqueta,
  type Fundamento,
  type JugadorSeguimiento,
  type Nivel,
  type Puntajes,
} from '../services/seguimientoService';

type Props = {
  equipoId: string;
  jugador: JugadorSeguimiento;
  puedeEditar: boolean;
  onClose: () => void;
  onGuardado: () => Promise<void>;
};

const CLAVES = Object.keys(FUNDAMENTOS) as Fundamento[];
const SIN_PUNTAJES: Puntajes = { tiro: null, atrape: null, bloqueo: null, esquive: null, lectura: null };
const boton = 'min-h-[44px] rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50';
const campo = 'min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';

/** Cada bloque se guarda por separado: anotar una molestia no obliga a evaluar. */
const ModalFichaJugador = ({ equipoId, jugador, puedeEditar, onClose, onGuardado }: Props) => {
  const { addToast } = useToast();
  const base = { equipo: equipoId, jugador: jugador.jugadorId };
  const hoy = hoyISO();

  const [ocupado, setOcupado] = useState(false);
  const [nivel, setNivel] = useState<Nivel | null>(jugador.estadoFisico?.nivel ?? null);
  const [nota, setNota] = useState(jugador.estadoFisico?.nota ?? '');
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>(jugador.etiquetas);
  const [fecha, setFecha] = useState(hoy);
  const cargadaEl = (dia: string) => jugador.evaluaciones.find((e) => e.fecha === dia);
  const [puntajes, setPuntajes] = useState<Puntajes>(() => cargadaEl(hoy) ?? SIN_PUNTAJES);
  const [notas, setNotas] = useState(cargadaEl(hoy)?.notas ?? '');

  const elegirFecha = (dia: string) => {
    setFecha(dia);
    const previa = cargadaEl(dia);
    setPuntajes(previa ?? SIN_PUNTAJES);
    setNotas(previa?.notas ?? '');
  };

  const guardar = async (tarea: () => Promise<unknown>, titulo: string) => {
    setOcupado(true);
    try {
      await tarea();
      await onGuardado();
      addToast({ type: 'success', title: titulo, message: jugador.jugador });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'No se pudo guardar',
        message: error instanceof Error ? error.message : 'Error inesperado',
      });
    } finally {
      setOcupado(false);
    }
  };

  const soloPuntajes = () => Object.fromEntries(CLAVES.map((f) => [f, puntajes[f]])) as Puntajes;

  return (
    <ModalBase isOpen onClose={onClose} size="lg" title={jugador.jugador} subtitle="Sólo lo ve el staff">
      <div className="space-y-6">
        {puedeEditar && (
          <>
            <fieldset className="space-y-2" disabled={ocupado}>
              <legend className="text-sm font-semibold text-slate-900">¿Cómo está hoy?</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(NIVELES) as Nivel[]).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={nivel === n}
                    onClick={() => setNivel(n)}
                    className={`flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-sm font-medium ${
                      nivel === n ? 'border-slate-900 bg-slate-50 text-slate-900' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <span aria-hidden className={`h-3 w-3 rounded-full ${NIVELES[n].punto}`} />
                    {NIVELES[n].label}
                  </button>
                ))}
              </div>
              <input
                aria-label="Nota sobre el estado físico"
                placeholder="Ej.: molestia en el hombro"
                maxLength={200}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                className={campo}
              />
              <button
                type="button"
                className={boton}
                disabled={!nivel}
                onClick={() => nivel && void guardar(() => guardarEstadoFisico({ ...base, fecha: hoy, nivel, nota }), 'Estado guardado')}
              >
                Guardar estado
              </button>
            </fieldset>

            <fieldset className="space-y-2" disabled={ocupado}>
              <legend className="text-sm font-semibold text-slate-900">Rol y fortalezas</legend>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(ETIQUETAS) as Etiqueta[]).map((e) => {
                  const activa = etiquetas.includes(e);
                  return (
                    <button
                      key={e}
                      type="button"
                      aria-pressed={activa}
                      onClick={() => setEtiquetas((prev) => (activa ? prev.filter((x) => x !== e) : [...prev, e]))}
                      className={`min-h-[44px] rounded-full border px-3 text-xs font-medium ${
                        activa ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      {ETIQUETAS[e]}
                    </button>
                  );
                })}
              </div>
              <button type="button" className={boton} onClick={() => void guardar(() => guardarEtiquetas({ ...base, etiquetas }), 'Etiquetas guardadas')}>
                Guardar etiquetas
              </button>
            </fieldset>

            <fieldset className="space-y-2" disabled={ocupado}>
              <legend className="text-sm font-semibold text-slate-900">Evaluación técnica</legend>
              <p className="text-xs text-slate-500">De 1 a 5. Podés dejar sin puntuar lo que no viste.</p>
              <input
                type="date"
                aria-label="Fecha de la evaluación"
                max={hoy}
                value={fecha}
                onChange={(e) => elegirFecha(e.target.value)}
                className="min-h-[44px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {CLAVES.map((f) => (
                <div key={f} role="group" aria-label={FUNDAMENTOS[f]} className="flex flex-wrap items-center gap-1">
                  <span className="min-w-0 flex-1 text-sm text-slate-700 [@media(max-width:359px)]:basis-full">{FUNDAMENTOS[f]}</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={puntajes[f] === n}
                      aria-label={`${FUNDAMENTOS[f]}: ${n}`}
                      onClick={() => setPuntajes((prev) => ({ ...prev, [f]: prev[f] === n ? null : n }))}
                      className={`h-11 w-11 rounded-lg text-sm font-bold ${
                        puntajes[f] === n ? 'bg-brand-600 text-white' : 'border border-slate-200 text-slate-600'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              ))}
              <textarea
                aria-label="Notas de la evaluación"
                placeholder="Qué trabajar con este jugador"
                maxLength={500}
                rows={2}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className={campo}
              />
              <button
                type="button"
                className={boton}
                disabled={!fecha || CLAVES.every((f) => puntajes[f] === null)}
                onClick={() => void guardar(() => guardarEvaluacion({ ...base, ...soloPuntajes(), fecha, notas }), 'Evaluación guardada')}
              >
                Guardar evaluación
              </button>
            </fieldset>
          </>
        )}

        <section>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Evolución</h3>
          {jugador.evaluaciones.length === 0 ? (
            <p className="text-sm text-slate-500">Todavía no tiene evaluaciones.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Evaluaciones de {jugador.jugador}, de la más nueva a la más vieja</caption>
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th scope="col" className="py-1 pr-3 font-medium">Fecha</th>
                    {CLAVES.map((f) => <th key={f} scope="col" className="px-2 text-right font-medium">{FUNDAMENTOS[f]}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {[...jugador.evaluaciones].reverse().map((e) => (
                    <tr key={e.fecha} className="border-t border-slate-100">
                      <th scope="row" className="py-1.5 pr-3 text-left font-medium text-slate-700">
                        {diaCorto(e.fecha)}/{e.fecha.slice(2, 4)}
                        {e.notas ? <span className="block text-xs font-normal text-slate-500">{e.notas}</span> : null}
                      </th>
                      {CLAVES.map((f) => <td key={f} className="px-2 text-right tabular-nums">{e[f] ?? '—'}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </ModalBase>
  );
};

export default ModalFichaJugador;
