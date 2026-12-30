import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from '../../../shared/components/ConfirmModal/ConfirmModal';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { avisarQueNoParticipa, listarPorEmpezar, type InscripcionPorEmpezar } from '../services/inscripcionesService';

// La fecha de inicio es un día, guardado como medianoche UTC.
const dia = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Ligas en las que inscribieron al equipo y que todavía no empezaron. Sin ninguna no ocupa lugar. */
export default function LigasPorEmpezar({ equipoId }: { equipoId: string }) {
  const { addToast } = useToast();
  const [lista, setLista] = useState<InscripcionPorEmpezar[]>([]);
  const [bajando, setBajando] = useState<InscripcionPorEmpezar | null>(null);
  const [enviando, setEnviando] = useState(false);
  const cargar = useCallback(() => {
    listarPorEmpezar(equipoId).then((r) => setLista(Array.isArray(r) ? r : [])).catch(() => setLista([]));
  }, [equipoId]);
  useEffect(() => {
    setLista([]);
    cargar();
  }, [cargar]);

  const confirmar = async () => {
    const i = bajando;
    setBajando(null);
    if (!i) return;
    setEnviando(true);
    try {
      await avisarQueNoParticipa(i._id);
      addToast({ type: 'success', title: 'Listo, no participan', message: 'Le avisamos a la organización.' });
    } catch (e: any) {
      addToast({ type: 'error', title: 'No se pudo', message: e?.message || 'Probá de nuevo.' });
    } finally {
      setEnviando(false);
      cargar();
    }
  };

  if (!lista.length) return null;
  return (
    <section aria-labelledby="titulo-por-empezar" className="rounded-2xl border border-slate-200 bg-white">
      <h2 id="titulo-por-empezar" className="px-4 pt-3 text-base font-semibold text-slate-900">Ligas por empezar</h2>
      <p className="px-4 text-xs text-slate-600">Tu equipo ya está inscripto. Si no van a jugar, avisá antes de que empiece.</p>
      <ul className="mt-2 divide-y divide-slate-100 border-t border-slate-100">
        {lista.map((i) => (
          <li key={i._id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
            <div className="min-w-0 flex-1 basis-40">
              <p className="break-words text-sm font-semibold text-slate-900">{i.competencia.nombre ?? 'Liga'} {i.temporada}</p>
              <p className="text-xs text-slate-600">{[i.organizacion, `Empieza el ${dia(i.fechaInicio)}`].filter(Boolean).join(' · ')}</p>
            </div>
            <button
              type="button"
              disabled={enviando}
              onClick={() => setBajando(i)}
              aria-label={`No participamos de ${i.competencia.nombre ?? 'la liga'} ${i.temporada}`}
              className="min-h-11 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              No participamos
            </button>
          </li>
        ))}
      </ul>
      <ConfirmModal
        isOpen={!!bajando}
        title="¿No van a participar?"
        message={<>Tu equipo sale de <strong>{bajando?.competencia.nombre} {bajando?.temporada}</strong> y se cancelan sus partidos ya armados. Para volver, la organización los tiene que invitar.</>}
        confirmLabel="No participamos"
        variant="danger"
        onConfirm={() => void confirmar()}
        onCancel={() => setBajando(null)}
      />
    </section>
  );
}
