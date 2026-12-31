import { useMemo, useState } from 'react';
import EstadoVacio from '../../shared/components/EstadoVacio/EstadoVacio';
import { useToast } from '../../shared/components/Toast/ToastProvider';
import { formatFechaPartido } from '../../shared/utils/fechaPartido';
import { elegirPersonas, lugaresLibres, type ArbitrajeDelEquipo, type DesignacionEquipo } from './arbitrajeService';

type Lugar = { clave: string; rol: string; label: string };

const lugaresDe = (d: DesignacionEquipo): Lugar[] => d.puestos.flatMap(({ rol, puesto, cantidad }) =>
  Array.from({ length: cantidad }, (_, i) => ({ clave: `${rol}-${i}`, rol, label: cantidad > 1 ? `${puesto} ${i + 1}` : puesto })));
const elegidosDe = (d: DesignacionEquipo): Record<string, string> =>
  Object.fromEntries(d.puestos.flatMap((p) => p.personas.map((x, i) => [`${p.rol}-${i}`, x.usuarioId])));

const Partido = ({ d, datos, onGuardado }: { d: DesignacionEquipo; datos: ArbitrajeDelEquipo; onGuardado: () => Promise<void> }) => {
  const { addToast } = useToast();
  const lugares = useMemo(() => lugaresDe(d), [d]);
  const guardados = useMemo(() => elegidosDe(d), [d]);
  const [elegidos, setElegidos] = useState(guardados);
  const [guardando, setGuardando] = useState(false);
  const libres = lugaresLibres(d);
  const cambio = lugares.some((l) => (elegidos[l.clave] ?? '') !== (guardados[l.clave] ?? ''));
  const titulo = `${d.partido.local ?? 'Por definir'} vs ${d.partido.visitante ?? 'Por definir'}`;

  // Quien ya va puede haber dejado el plantel: tiene que seguir apareciendo.
  const personas = useMemo(() => {
    const mapa = new Map(datos.candidatos.map((c) => [c.usuarioId, c.nombre]));
    d.puestos.forEach((p) => p.personas.forEach((x) => { if (!mapa.has(x.usuarioId)) mapa.set(x.usuarioId, x.nombre); }));
    return [...mapa];
  }, [datos.candidatos, d]);

  const guardar = async () => {
    setGuardando(true);
    try {
      const { avisos } = await elegirPersonas(d._id, lugares.filter((l) => elegidos[l.clave]).map((l) => ({ rol: l.rol, usuarioId: elegidos[l.clave] })));
      addToast({ type: 'success', title: 'Guardado', message: 'Ya les avisamos a las personas nuevas.' });
      avisos.slice(0, 3).forEach((message) => addToast({ type: 'warning', title: 'Revisá los horarios', message }));
      await onGuardado();
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo guardar', message: (e as Error)?.message || 'Probá de nuevo.' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <li className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-semibold text-slate-900">{titulo}</h3>
          <p className="text-sm text-slate-600">
            {[d.partido.fechaConfirmada ? formatFechaPartido(d.partido.fecha) : 'Fecha a confirmar', d.partido.sede, d.partido.cancha, d.partido.competencia].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${libres ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>
          {libres ? `Faltan ${libres}` : 'Completo'}
        </span>
      </div>
      {datos.puedeElegir ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lugares.map((l) => (
              <label key={l.clave} className="block text-xs font-semibold text-slate-700">
                {l.label}
                <select
                  aria-label={`${l.label}, ${titulo}`}
                  value={elegidos[l.clave] ?? ''}
                  onChange={(e) => setElegidos((prev) => ({ ...prev, [l.clave]: e.target.value }))}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
                >
                  <option value="">Sin elegir</option>
                  {personas.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
                </select>
              </label>
            ))}
          </div>
          {cambio && (
            <button type="button" onClick={() => void guardar()} disabled={guardando} className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          )}
        </>
      ) : (
        <ul className="space-y-1 text-sm text-slate-700">
          {d.puestos.map((p) => <li key={p.rol}>{p.puesto} ({p.personas.length} de {p.cantidad}){p.personas.length ? `: ${p.personas.map((x) => x.nombre).join(', ')}` : ''}</li>)}
        </ul>
      )}
    </li>
  );
};

/** Los partidos que le toca arbitrar al equipo, y quién va a cada uno. */
export default function ArbitrajeEquipo({ datos, onCambio }: { datos: ArbitrajeDelEquipo; onCambio: () => Promise<void> }) {
  if (!datos.designaciones.length) {
    return <EstadoVacio titulo="No les toca arbitrar" descripcion="Cuando la organización los designe para un partido que no juegan, lo ves acá y elegís quién va." />;
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Partidos que no juegan, pero en los que ponen árbitros. {datos.puedeElegir ? 'Elegí quién va. Tus jugadores también se pueden anotar solos desde Overtime Manager.' : 'Quién va lo elige el cuerpo técnico.'}
      </p>
      <ul className="space-y-3">
        {datos.designaciones.map((d) => (
          // La clave cambia con lo guardado: después de guardar arranca de lo que quedó en el servidor.
          <Partido key={`${d._id}:${JSON.stringify(elegidosDe(d))}`} d={d} datos={datos} onGuardado={onCambio} />
        ))}
      </ul>
      {datos.puedeElegir && datos.sinCuenta.length > 0 && (
        <p className="text-sm text-slate-600">Para poder elegirlos, todavía tienen que crear su cuenta: {datos.sinCuenta.join(', ')}.</p>
      )}
    </div>
  );
}
