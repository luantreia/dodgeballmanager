import { Link } from 'react-router-dom';
import { lugaresLibres } from './arbitrajeService';
import { useArbitrajeEquipo } from './useArbitrajeEquipo';

/** En el inicio: falta elegir quién arbitra. Si está todo cubierto no ocupa lugar. */
export default function AvisoArbitraje({ equipoId }: { equipoId: string }) {
  const { datos } = useArbitrajeEquipo(equipoId);
  const faltan = (datos?.designaciones ?? []).filter((d) => lugaresLibres(d) > 0).length;
  if (!faltan) return null;
  return (
    <section aria-label="Arbitraje" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p><span className="font-semibold">A tu equipo le toca arbitrar.</span> Falta elegir gente en {faltan} {faltan === 1 ? 'partido' : 'partidos'}.</p>
      <Link to="/competencias?ver=arbitraje" className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700">Elegir quién va</Link>
    </section>
  );
}
