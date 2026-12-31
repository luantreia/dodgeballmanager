import { useSearchParams } from 'react-router-dom';
import { Tabs } from 'overtime-kit';
import { useEquipo } from '../../../app/providers/EquipoContext';
import ArbitrajeEquipo from '../../arbitraje/ArbitrajeEquipo';
import { lugaresLibres } from '../../arbitraje/arbitrajeService';
import { useArbitrajeEquipo } from '../../arbitraje/useArbitrajeEquipo';
import SeccionCompetencias from '../components/SeccionCompetencias';

type Pestana = 'competencias' | 'arbitraje';

/** Las competencias del equipo y los partidos que les toca arbitrar en ellas. */
const CompetenciasPage = () => {
  const { equipoSeleccionado } = useEquipo();
  const [params, setParams] = useSearchParams();
  const pestana: Pestana = params.get('ver') === 'arbitraje' ? 'arbitraje' : 'competencias';
  const { datos, error, recargar } = useArbitrajeEquipo(equipoSeleccionado?.id);
  const faltan = (datos?.designaciones ?? []).filter((d) => lugaresLibres(d) > 0).length;

  if (!equipoSeleccionado) return null;
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Competencias</h1>
        <p className="text-sm text-slate-600">Las ligas y torneos de {equipoSeleccionado.nombre}.</p>
      </header>
      <Tabs
        aria-label="Secciones de competencias"
        variante="segmentado"
        fullWidth
        items={[{ id: 'competencias' as const, label: 'Competencias' }, { id: 'arbitraje' as const, label: faltan ? `Arbitrar (${faltan})` : 'Arbitrar' }]}
        value={pestana}
        onChange={(p: Pestana) => setParams(p === 'arbitraje' ? { ver: p } : {}, { replace: true })}
        className="[&>button]:min-h-[44px]"
      />
      {pestana === 'competencias' && <SeccionCompetencias key={equipoSeleccionado.id} />}
      {pestana === 'arbitraje' && (
        error ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            No pudimos cargar lo que les toca arbitrar. <button type="button" onClick={() => void recargar()} className="font-semibold underline">Reintentar</button>
          </p>
        ) : datos ? <ArbitrajeEquipo datos={datos} onCambio={recargar} /> : <p role="status" className="text-sm text-slate-600">Cargando…</p>
      )}
    </div>
  );
};

export default CompetenciasPage;
