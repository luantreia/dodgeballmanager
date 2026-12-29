import { useState } from 'react';
import { useToast } from '../../../../shared/components/Toast/ToastProvider';
import { guardarNotasRival, type DatosConvocatoria, type NotasDelRival, type PartidoVisto } from '../../services/convocatoriaService';

type Props = { equipoId: string; rival: DatosConvocatoria['rival']; puedeEditar: boolean };

const campo = 'mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal';
const RESULTADO = { ganado: 'Ganó', perdido: 'Perdió', empate: 'Empató' };

const Lista = ({ titulo, partidos }: { titulo: string; partidos: PartidoVisto[] }) => (
  <section>
    <h3 className="mb-1 text-sm font-semibold text-slate-900">{titulo}</h3>
    <ul className="space-y-1 text-sm text-slate-700">
      {partidos.map((p) => (
        <li key={p.partidoId} className="flex justify-between gap-2">
          <span className="min-w-0 truncate">
            {new Date(p.fecha).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' })} · vs {p.contra}
          </span>
          <span className="shrink-0 tabular-nums">{RESULTADO[p.resultado]} {p.aFavor}–{p.enContra}</span>
        </li>
      ))}
    </ul>
  </section>
);

/** Lo que se sabe del rival. Cada bloque aparece sólo si hay datos. */
const PanelRival = ({ equipoId, rival, puedeEditar }: Props) => {
  const { addToast } = useToast();
  const [notas, setNotas] = useState<NotasDelRival | null>(rival?.notas ?? null);
  const [guardando, setGuardando] = useState(false);
  if (!rival || !notas) return <p className="py-6 text-center text-sm text-slate-500">El partido todavía no tiene rival definido.</p>;

  const cambiar = (cambio: Partial<NotasDelRival>) => setNotas((prev) => (prev ? { ...prev, ...cambio } : prev));
  const guardar = async () => {
    setGuardando(true);
    try {
      await guardarNotasRival({ equipo: equipoId, rival: rival.rivalId, ...notas });
      addToast({ type: 'success', title: 'Notas guardadas', message: 'Las vas a ver cada vez que juegues contra este equipo.' });
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo guardar', message: e instanceof Error ? e.message : 'Error inesperado' });
    } finally {
      setGuardando(false);
    }
  };
  const sinDatos = !rival.forma.length && !rival.historial.length && !rival.destacados.length;

  return (
    <div className="space-y-5">
      {sinDatos && <p className="text-sm text-slate-500">No hay partidos cargados de este rival en la misma modalidad y categoría.</p>}
      {rival.forma.length > 0 && <Lista titulo="Cómo viene el rival" partidos={rival.forma} />}
      {rival.historial.length > 0 && <Lista titulo="Nosotros contra ellos" partidos={rival.historial} />}
      {rival.destacados.length > 0 && (
        <section>
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Jugadores a seguir</h3>
          <ul className="space-y-1 text-sm text-slate-700">
            {rival.destacados.map((d) => (
              <li key={d.jugadorId}>
                <strong>{d.jugador}</strong>: {Math.round(d.efectividad * 100)}% de efectividad ({d.hits} hits en {d.throws} tiros, {d.partidos} partido{d.partidos === 1 ? '' : 's'})
              </li>
            ))}
          </ul>
        </section>
      )}

      <fieldset disabled={!puedeEditar || guardando} className="space-y-3 border-t border-slate-100 pt-4">
        <legend className="text-sm font-semibold text-slate-900">Notas del staff</legend>
        <p className="text-xs text-slate-500">Nunca se comparten con los jugadores.</p>
        <label className="block text-xs font-medium text-slate-600">
          Jugador más peligroso
          <input maxLength={500} value={notas.jugadorPeligroso} onChange={(e) => cambiar({ jugadorPeligroso: e.target.value })} className={campo} />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Opening rush
          <input maxLength={500} placeholder="Ej.: cargan por la izquierda" value={notas.openingRush} onChange={(e) => cambiar({ openingRush: e.target.value })} className={campo} />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Estilo
          <select value={notas.estilo ?? ''} onChange={(e) => cambiar({ estilo: (e.target.value || null) as NotasDelRival['estilo'] })} className={campo}>
            <option value="">Sin definir</option>
            <option value="contraataque">Contraataque</option>
            <option value="posesion">Posesión</option>
            <option value="mixto">Mixto</option>
          </select>
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Otras notas
          <textarea rows={3} maxLength={2000} value={notas.notas} onChange={(e) => cambiar({ notas: e.target.value })} className={campo} />
        </label>
        {puedeEditar && (
          <button type="button" onClick={() => void guardar()} className="min-h-[44px] rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            Guardar notas
          </button>
        )}
      </fieldset>
    </div>
  );
};

export default PanelRival;
