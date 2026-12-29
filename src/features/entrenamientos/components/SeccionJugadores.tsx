import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import {
  diaCorto,
  ETIQUETAS,
  FUNDAMENTOS,
  getSeguimiento,
  NIVELES,
  type Fundamento,
  type JugadorSeguimiento,
} from '../services/seguimientoService';
import ModalFichaJugador from './ModalFichaJugador';

type Props = { equipoId: string; puedeEditar: boolean };

const CLAVES = Object.keys(FUNDAMENTOS) as Fundamento[];

/** Último puntaje cargado de un fundamento y el anterior: una evaluación puede no tocarlos todos. */
export const ultimoYPrevio = (j: JugadorSeguimiento, f: Fundamento) => {
  const valores = j.evaluaciones.map((e) => e[f]).filter((v): v is number => v !== null);
  return { ultimo: valores.at(-1) ?? null, previo: valores.at(-2) ?? null };
};

/** Cómo está y cómo juega cada uno: semáforo, etiquetas y evaluación técnica. Sólo para el staff. */
const SeccionJugadores = ({ equipoId, puedeEditar }: Props) => {
  const { addToast } = useToast();
  const [jugadores, setJugadores] = useState<JugadorSeguimiento[] | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setJugadores(await getSeguimiento(equipoId));
    } catch (error) {
      setJugadores((previos) => previos ?? []);
      addToast({
        type: 'error',
        title: 'No pudimos cargar el seguimiento',
        message: error instanceof Error ? error.message : 'Error inesperado',
      });
    }
  }, [equipoId, addToast]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const elegido = jugadores?.find((j) => j.jugadorId === abierto);

  return (
    <section aria-label="Seguimiento de jugadores" className="space-y-3">
      <p className="text-sm text-slate-500">Sólo lo ve el staff del equipo. Los jugadores no tienen acceso.</p>
      {!jugadores ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : jugadores.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
          No hay jugadores para mostrar.
        </p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {jugadores.map((j) => (
            <li key={j.jugadorId}>
              <button
                type="button"
                onClick={() => setAbierto(j.jugadorId)}
                className="h-full w-full rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
              >
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={`h-3 w-3 shrink-0 rounded-full ${j.estadoFisico ? NIVELES[j.estadoFisico.nivel].punto : 'border border-slate-300'}`}
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-900">{j.jugador}</span>
                  <span className="shrink-0 text-xs text-slate-500">
                    {j.estadoFisico
                      ? `${NIVELES[j.estadoFisico.nivel].label} · ${diaCorto(j.estadoFisico.fecha)}`
                      : 'Sin estado cargado'}
                  </span>
                </span>
                {j.estadoFisico?.nota ? <span className="mt-1 block text-xs text-slate-600">{j.estadoFisico.nota}</span> : null}
                {j.etiquetas.length > 0 && (
                  <span className="mt-2 flex flex-wrap gap-1">
                    {j.etiquetas.map((e) => (
                      <span key={e} className="rounded-full bg-slate-100 px-2 py-0.5 text-2xs font-medium text-slate-700">{ETIQUETAS[e]}</span>
                    ))}
                  </span>
                )}
                {j.evaluaciones.length > 0 && (
                  <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                    {CLAVES.map((f) => {
                      const { ultimo, previo } = ultimoYPrevio(j, f);
                      if (ultimo === null) return null;
                      const cambio = previo === null ? 0 : ultimo - previo;
                      return (
                        <span key={f}>
                          {FUNDAMENTOS[f]} <strong className="tabular-nums text-slate-900">{ultimo}</strong>
                          {cambio !== 0 && (
                            <span className={cambio > 0 ? 'text-emerald-700' : 'text-rose-700'}>
                              {' '}<span aria-hidden>{cambio > 0 ? '▲' : '▼'}</span>
                              <span className="sr-only">{cambio > 0 ? 'subió' : 'bajó'}</span>
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {elegido && (
        <ModalFichaJugador
          equipoId={equipoId}
          jugador={elegido}
          puedeEditar={puedeEditar}
          onClose={() => setAbierto(null)}
          onGuardado={cargar}
        />
      )}
    </section>
  );
};

export default SeccionJugadores;
