import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../components/Toast/ToastProvider';
import { listarAfiliaciones, responderAfiliacion, type Afiliacion, type TipoEntidad } from './afiliacionesService';

const BTN = 'min-h-[44px] rounded-lg px-4 text-sm font-semibold disabled:opacity-50';

/** Los pedidos que esperan respuesta. Se usa en la lista de afiliaciones y suelto en Inicio. */
export function FilasPedidos({ pedidos, onRespondido }: { pedidos: Afiliacion[]; onRespondido: () => void }) {
  const { addToast } = useToast();
  const [enviando, setEnviando] = useState(false);

  const responder = async (a: Afiliacion, acepta: boolean) => {
    setEnviando(true);
    try {
      await responderAfiliacion(a._id, acepta);
      addToast({ type: 'success', title: acepta ? `Afiliación con ${a.otro.nombre} lista` : 'Pedido rechazado' });
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: (e as Error)?.message || 'Probá de nuevo.' });
    } finally {
      setEnviando(false);
      onRespondido();
    }
  };

  return (
    <ul className="divide-y divide-slate-100">
      {pedidos.map((a) => (
        <li key={a._id} className="space-y-2 py-3">
          <p className="break-words text-sm text-slate-800">
            {a.lado === 'organizacion'
              ? <><strong>{a.otro.nombre}</strong> quiere afiliarse.{a.otro.tipo === 'equipo' ? ' Si lo aceptás, entra directo a tus próximas ligas cuando lo elijas.' : ''}{a.avala ? ' Es una organización nueva: si la aceptás, pasa a figurar como reconocida. Aceptala sólo si la conocés.' : ''}</>
              : <><strong>{a.otro.nombre}</strong> te invita a afiliarte. Cuando te sume a una liga entrás directo, y podés bajarte hasta que empiece.</>}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={enviando} onClick={() => void responder(a, true)} aria-label={`Aceptar a ${a.otro.nombre}`} className={`${BTN} bg-brand-600 text-white hover:bg-brand-700`}>Aceptar</button>
            <button type="button" disabled={enviando} onClick={() => void responder(a, false)} aria-label={`Rechazar a ${a.otro.nombre}`} className={`${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>Rechazar</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Para Inicio: sin pedidos no ocupa lugar. */
export default function PedidosAfiliacion({ tipo, entidadId }: { tipo: TipoEntidad; entidadId: string }) {
  const [pedidos, setPedidos] = useState<Afiliacion[]>([]);
  const cargar = useCallback(() => {
    listarAfiliaciones(tipo, entidadId).then((r) => setPedidos(r?.recibidas ?? [])).catch(() => setPedidos([]));
  }, [tipo, entidadId]);
  useEffect(() => {
    setPedidos([]);
    cargar();
  }, [cargar]);

  if (!pedidos.length) return null;
  return (
    <section aria-labelledby="titulo-pedidos-afiliacion" className="rounded-2xl border border-brand-200 bg-white">
      <h2 id="titulo-pedidos-afiliacion" className="rounded-t-2xl bg-brand-50 px-4 py-3 text-base font-semibold text-brand-800">
        {pedidos.length === 1 ? 'Un pedido de afiliación' : `${pedidos.length} pedidos de afiliación`}
      </h2>
      <div className="px-4"><FilasPedidos pedidos={pedidos} onRespondido={cargar} /></div>
    </section>
  );
}
