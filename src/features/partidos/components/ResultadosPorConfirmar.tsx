import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { formatFechaPartido } from '../../../shared/utils/fechaPartido';
import { listarResultadosPorConfirmar, responderResultado, type ResultadoPorConfirmar } from '../services/confirmacionResultadoService';

const plazo = (vence: string) =>
  new Date(vence).toLocaleString('es-AR', { weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function Fila({ equipoId, r, onRespondido }: { equipoId: string; r: ResultadoPorConfirmar; onRespondido: () => void }) {
  const { addToast } = useToast();
  const [reclamando, setReclamando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (respuesta: 'confirmado' | 'reclamado') => {
    setEnviando(true);
    try {
      await responderResultado(equipoId, r, respuesta, motivo.trim());
      addToast(respuesta === 'confirmado'
        ? { type: 'success', title: 'Resultado confirmado' }
        : { type: 'success', title: 'Reclamo enviado', message: 'La organización lo revisa y te avisamos.' });
    } catch (e: any) {
      addToast({ type: 'error', title: 'No se pudo enviar', message: e?.message || 'Probá de nuevo.' });
    } finally {
      setEnviando(false);
      // También si falló: el resultado pudo haber cambiado mientras tanto.
      onRespondido();
    }
  };

  return (
    <li className="space-y-3 p-4">
      <div>
        <p className="font-semibold text-slate-900">
          {r.local.nombre ?? 'Local'} {r.local.marcador} - {r.visitante.marcador} {r.visitante.nombre ?? 'Visitante'}
        </p>
        <p className="text-xs text-slate-600">{[r.competencia?.nombre, formatFechaPartido(r.fecha)].filter(Boolean).join(' · ')}</p>
      </div>
      {r.respuesta === 'reclamado' ? (
        <>
          <p className="break-words text-sm text-slate-700">Lo reclamaste: “{r.motivo}”. Lo está revisando la organización.</p>
          <button type="button" disabled={enviando} onClick={() => void enviar('confirmado')} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            Retirar el reclamo
          </button>
        </>
      ) : reclamando ? (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void enviar('reclamado'); }}>
          <label className="block text-sm font-semibold text-slate-700">
            ¿Qué está mal?
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Ej.: el último set lo ganamos nosotros, fue 3 a 2"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={enviando || !motivo.trim()} className="min-h-11 rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">Enviar reclamo</button>
            <button type="button" onClick={() => setReclamando(false)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">Volver</button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={enviando} onClick={() => void enviar('confirmado')} className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Está bien</button>
            <button type="button" disabled={enviando} onClick={() => setReclamando(true)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Está mal</button>
          </div>
          <p className="text-xs text-slate-600">Si no respondés antes del {plazo(r.vence)}, queda confirmado.</p>
        </>
      )}
    </li>
  );
}

/** Resultados de competencia que el equipo tiene que confirmar. Sin pendientes no ocupa lugar. */
export default function ResultadosPorConfirmar({ equipoId }: { equipoId: string }) {
  const [lista, setLista] = useState<ResultadoPorConfirmar[]>([]);
  const cargar = useCallback(() => {
    listarResultadosPorConfirmar(equipoId).then((r) => setLista(Array.isArray(r) ? r : [])).catch(() => setLista([]));
  }, [equipoId]);
  useEffect(() => {
    setLista([]);
    cargar();
  }, [cargar]);

  if (!lista.length) return null;
  return (
    <section aria-labelledby="titulo-resultados" className="rounded-2xl border border-brand-200 bg-white">
      <h2 id="titulo-resultados" className="rounded-t-2xl bg-brand-50 px-4 py-3 text-base font-semibold text-brand-800">¿Está bien el resultado?</h2>
      <ul className="divide-y divide-slate-100">
        {lista.map((r) => <Fila key={`${r.partido}-${r.respuesta}-${r.local.marcador}-${r.visitante.marcador}`} equipoId={equipoId} r={r} onRespondido={cargar} />)}
      </ul>
    </section>
  );
}
