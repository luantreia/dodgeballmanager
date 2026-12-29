import { useEffect, useState } from 'react';
import { getGrillaAsistencia, MOTIVOS_FALTA, type Grilla, type MotivoFalta } from '../services/seguimientoService';
import type { AsistenciaEntrenamientoEstado } from '../services/entrenamientoService';
import { claseAsistencia, porcentaje } from '../constantes';

type Props = { equipoId: string; /** Cambia cuando se guarda asistencia, para volver a pedirla. */ version: unknown };

const CELDA: Record<AsistenciaEntrenamientoEstado, { corto: string; label: string; clase: string }> = {
  presente: { corto: 'P', label: 'Presente', clase: 'bg-emerald-100 text-emerald-800' },
  tarde: { corto: 'T', label: 'Tarde', clase: 'bg-amber-100 text-amber-800' },
  ausente: { corto: 'A', label: 'Ausente', clase: 'bg-rose-100 text-rose-800' },
  justificado: { corto: 'J', label: 'Justificado', clase: 'bg-slate-200 text-slate-700' },
  convocado: { corto: '·', label: 'Sin marcar', clase: 'text-muted' },
};

/** En la tabla el motivo va escrito en la celda: un `title` no se puede ver con el dedo. */
const MOTIVO_CORTO: Record<MotivoFalta, string> = { lesion: 'Lesión', trabajo_estudio: 'Trab./est.', otro: 'Otro' };

type Fila = Grilla['jugadores'][number];

/** Mismo criterio que «Asistencia del plantel»: los justificados y los sin marcar no cuentan. */
export const resumenDe = (j: Fila) => {
  const estados = Object.values(j.celdas).map((c) => c?.estado);
  const cuantos = (e: AsistenciaEntrenamientoEstado) => estados.filter((x) => x === e).length;
  const asistio = cuantos('presente') + cuantos('tarde');
  const faltas = cuantos('ausente');
  return { faltas, valor: asistio + faltas > 0 ? asistio / (asistio + faltas) : null };
};

const dia = (fecha: string) => new Date(fecha).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });

/** En el celular, un renglón por jugador que se abre con sus fechas. En pantalla ancha, la planilla de papel: una fila por jugador, una columna por entrenamiento. */
const PlanillaAsistencia = ({ equipoId, version }: Props) => {
  const [dias, setDias] = useState(60);
  const [grilla, setGrilla] = useState<Grilla | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setError(false);
    getGrillaAsistencia(equipoId, dias)
      .then((g) => !cancelado && setGrilla(g))
      .catch(() => !cancelado && setError(true));
    return () => {
      cancelado = true;
    };
  }, [equipoId, dias, version]);

  return (
    <section aria-label="Planilla de asistencia" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Planilla</h2>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          Período
          <select
            value={dias}
            onChange={(e) => setDias(Number(e.target.value))}
            className="min-h-[44px] rounded-lg border border-slate-300 pl-3 pr-9 text-sm"
          >
            <option value={30}>Último mes</option>
            <option value={60}>Últimos 2 meses</option>
            <option value={180}>Últimos 6 meses</option>
            <option value={365}>Último año</option>
          </select>
        </label>
      </header>

      {error ? (
        <p role="alert" className="text-sm text-rose-700">No pudimos cargar la planilla. Probá de nuevo en un momento.</p>
      ) : !grilla ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : grilla.sesiones.length === 0 ? (
        <p className="text-sm text-slate-500">No hay entrenamientos con asistencia tomada en este período.</p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 md:hidden">
            {grilla.jugadores.map((j) => {
              const { faltas, valor } = resumenDe(j);
              return (
                <li key={j.jugadorId}>
                  <details className="group">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-3 rounded-lg text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 [touch-action:manipulation] [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{j.jugador}</span>
                      <span className="shrink-0 text-xs text-slate-600">{faltas === 0 ? 'Sin faltas' : `${faltas} ${faltas === 1 ? 'falta' : 'faltas'}`}</span>
                      <span className={`w-11 shrink-0 text-right font-bold tabular-nums ${claseAsistencia(valor)}`}>{porcentaje(valor)}</span>
                      <span aria-hidden className="shrink-0 text-slate-500 transition-transform group-open:rotate-90">›</span>
                    </summary>
                    <ul className="space-y-1 pb-3 text-sm">
                      {[...grilla.sesiones].reverse().map((s) => {
                        const c = j.celdas[s._id];
                        const info = CELDA[c?.estado ?? 'convocado'];
                        return (
                          <li key={s._id} className="flex items-center gap-3">
                            <span className="w-11 shrink-0 tabular-nums text-slate-500">{dia(s.fecha)}</span>
                            <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${info.clase}`}>{info.label}</span>
                            {c?.motivoFalta && <span className="min-w-0 text-slate-700">{MOTIVOS_FALTA[c.motivoFalta]}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="border-separate border-spacing-1 text-sm">
              <caption className="sr-only">Asistencia de cada jugador por fecha</caption>
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 bg-white pr-2 text-left text-xs font-medium text-slate-500">Jugador</th>
                  {grilla.sesiones.map((s) => (
                    <th key={s._id} scope="col" className="px-1 text-xs font-medium tabular-nums text-slate-500">
                      {dia(s.fecha)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grilla.jugadores.map((j) => (
                  <tr key={j.jugadorId}>
                    <th scope="row" className="sticky left-0 max-w-[9rem] truncate bg-white pr-2 text-left font-medium text-slate-800">
                      {j.jugador}
                    </th>
                    {grilla.sesiones.map((s) => {
                      const c = j.celdas[s._id];
                      const info = CELDA[c?.estado ?? 'convocado'];
                      const detalle = c?.motivoFalta ? `${info.label}: ${MOTIVOS_FALTA[c.motivoFalta]}` : info.label;
                      return (
                        <td key={s._id} className={`relative h-8 min-w-[2.25rem] px-1 rounded text-center text-xs font-bold ${info.clase}`}>
                          <span aria-hidden>
                            {info.corto}
                            {c?.motivoFalta && <span className="block text-2xs font-medium">{MOTIVO_CORTO[c.motivoFalta]}</span>}
                          </span>
                          <span className="sr-only">{detalle}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 hidden text-xs text-slate-500 md:block">P presente · T tarde · A ausente · J justificado</p>
        </>
      )}
    </section>
  );
};

export default PlanillaAsistencia;
