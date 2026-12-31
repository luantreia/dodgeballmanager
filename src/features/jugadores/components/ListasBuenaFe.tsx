import { useCallback, useEffect, useState } from 'react';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import {
  jugadoresParaAnotar, listasDelEquipo, mandarLista, type JugadorParaAnotar, type ListaDeTemporada,
} from '../services/listaBuenaFeService';

const cuantos = (n: number) => `${n} ${n === 1 ? 'jugador' : 'jugadores'}`;
const nombreDe = (l: ListaDeTemporada) => `${l.competencia ?? 'Liga'} ${l.temporada}`;

function situacion(l: ListaDeTemporada) {
  const anotados = l.anotados ? `${cuantos(l.anotados)} en la lista` : 'Todavía no hay nadie anotado';
  if (l.pendientes.length) return `${l.anotados ? `${anotados}. ` : ''}Mandaste ${cuantos(l.pendientes.length)}: falta que la organización los apruebe`;
  return l.rechazo ? `La rechazaron. Motivo: ${l.rechazo}` : anotados;
}

/** Los jugadores de cada liga se mandan todos juntos y la organización los aprueba de una vez. */
export default function ListasBuenaFe({ equipoId }: { equipoId: string }) {
  const [listas, setListas] = useState<ListaDeTemporada[]>([]);
  const [abierta, setAbierta] = useState<ListaDeTemporada | null>(null);
  const cargar = useCallback(() => {
    listasDelEquipo(equipoId).then((r) => setListas(Array.isArray(r) ? r : [])).catch(() => setListas([]));
  }, [equipoId]);
  useEffect(() => {
    setListas([]);
    setAbierta(null);
    cargar();
  }, [cargar]);

  if (!listas.length) return null;
  return (
    <section aria-labelledby="titulo-listas" className="rounded-2xl border border-slate-200 bg-white">
      <h2 id="titulo-listas" className="px-4 pt-3 text-base font-semibold text-slate-900">Listas de buena fe</h2>
      <p className="px-4 text-xs text-slate-600">Quiénes juegan cada liga. Mandás la lista completa y la organización la aprueba.</p>
      <ul className="mt-2 divide-y divide-slate-100 border-t border-slate-100">
        {listas.map((l) => (
          <li key={l._id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
            <div className="min-w-0 flex-1 basis-48">
              <p className="break-words text-sm font-semibold text-slate-900">{nombreDe(l)}</p>
              <p className={`text-xs ${l.rechazo ? 'text-rose-700' : 'text-slate-600'}`}>{situacion(l)}</p>
            </div>
            <button
              type="button"
              onClick={() => setAbierta(l)}
              aria-label={`${l.pendientes.length ? 'Cambiar' : l.anotados ? 'Sumar jugadores a' : 'Armar'} la lista de ${nombreDe(l)}`}
              className="min-h-11 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {l.pendientes.length ? 'Cambiar' : l.anotados ? 'Sumar jugadores' : 'Armar lista'}
            </button>
          </li>
        ))}
      </ul>
      {abierta && <ModalLista lista={abierta} onCerrar={() => setAbierta(null)} onListo={() => { setAbierta(null); cargar(); }} />}
    </section>
  );
}

function ModalLista({ lista, onCerrar, onListo }: { lista: ListaDeTemporada; onCerrar: () => void; onListo: () => void }) {
  const { addToast } = useToast();
  const [opciones, setOpciones] = useState<JugadorParaAnotar[] | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [error, setError] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setError(false);
    jugadoresParaAnotar(lista._id)
      .then((r) => {
        if (!vigente) return;
        // Los dados de baja no se ofrecen: quien arma la lista piensa en los que juegan ahora.
        const plantel = r.filter((o) => o.jugador && o.estado !== 'baja');
        const pueden = plantel.filter((o) => o.elegible !== false).map((o) => o._id);
        const yaMandados = pueden.filter((id) => lista.pendientes.includes(id));
        setOpciones(plantel);
        // La primera vez van todos marcados: lo común es anotar al plantel entero.
        setMarcados(new Set(yaMandados.length ? yaMandados : lista.anotados ? [] : pueden));
      })
      .catch(() => { if (vigente) setError(true); });
    return () => { vigente = false; };
  }, [lista, intento]);

  const alternar = (id: string) => setMarcados((previos) => {
    const nuevos = new Set(previos);
    if (!nuevos.delete(id)) nuevos.add(id);
    return nuevos;
  });

  const enviar = async () => {
    setEnviando(true);
    try {
      const { cantidad, pendiente } = await mandarLista(lista._id, [...marcados]);
      addToast(pendiente
        ? { type: 'success', title: 'Lista enviada', message: `${cuantos(cantidad)}. Te avisamos cuando la organización la apruebe.` }
        : { type: 'success', title: 'Listo', message: `${cuantos(cantidad)} en la lista.` });
      onListo();
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo mandar', message: (e as Error)?.message || 'Probá de nuevo.' });
      setEnviando(false);
    }
  };

  return (
    <ModalBase
      isOpen
      onClose={onCerrar}
      title="Lista de buena fe"
      subtitle={nombreDe(lista)}
      size="md"
      footer={(
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCerrar} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button type="button" disabled={enviando || !marcados.size} onClick={() => void enviar()} className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {enviando ? 'Mandando…' : `Mandar ${cuantos(marcados.size)}`}
          </button>
        </div>
      )}
    >
      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-800">
          <p>No pudimos cargar el plantel.</p>
          <button type="button" onClick={() => setIntento((n) => n + 1)} className="mt-1 min-h-11 font-semibold underline">Reintentar</button>
        </div>
      ) : !opciones ? (
        <p className="py-4 text-sm text-slate-600">Cargando el plantel…</p>
      ) : !opciones.length ? (
        <p className="py-4 text-sm text-slate-600">{lista.anotados ? 'Todo el plantel ya está en la lista.' : 'Primero sumá jugadores al plantel con «Agregar jugador».'}</p>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            {lista.anotados ? `Ya hay ${cuantos(lista.anotados)} en la lista. Marcá a quién sumar.` : 'Sacá la marca a quien no juegue esta liga.'}
          </p>
          <ul className="mt-2 divide-y divide-slate-100">
            {opciones.map((o) => (
              <li key={o._id}>
                <label className={`flex min-h-11 items-center gap-3 py-1 ${o.elegible === false ? 'text-slate-500' : 'cursor-pointer text-slate-900'}`}>
                  <input type="checkbox" className="h-5 w-5 shrink-0" disabled={o.elegible === false} checked={marcados.has(o._id)} onChange={() => alternar(o._id)} />
                  <span className="min-w-0 flex-1 break-words text-sm">{o.jugador?.nombre || o.jugador?.alias || 'Sin nombre'}</span>
                  {o.elegible === false && <span className="text-xs">Otra categoría</span>}
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </ModalBase>
  );
}
