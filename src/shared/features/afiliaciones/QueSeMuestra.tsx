import { useState } from 'react';
import ModalBase from '../../components/ModalBase/ModalBase';
import type { Afiliacion, Oculta, TipoEntidad } from './afiliacionesService';

const NADA: Oculta = { actividades: false, sedes: false };
/** Un equipo sólo aporta sedes: sus entrenamientos no se comparten. */
const partesDe = (tipo: TipoEntidad, a: Afiliacion): (keyof Oculta)[] =>
  (tipo === 'equipo' || a.otro.tipo === 'equipo' ? ['sedes'] : ['actividades', 'sedes']);

/** Qué se está viendo por esta afiliación, en una frase. */
export const resumenVisible = (tipo: TipoEntidad, a: Afiliacion) => {
  const partes = partesDe(tipo, a);
  const visibles = partes.filter((p) => !a.oculta?.[p] && !a.ocultaElOtro?.[p]);
  const de = a.lado === 'organizacion' ? 'sus' : 'tus';
  return visibles.length ? `Se ven ${de} ${visibles.join(' y ')}` : `No se ven ${de} ${partes.join(' ni ')}`;
};

type Props = { tipo: TipoEntidad; afiliacion: Afiliacion; guardando: boolean; onGuardar: (o: Oculta) => void; onCerrar: () => void };

export default function QueSeMuestra({ tipo, afiliacion: a, guardando, onGuardar, onCerrar }: Props) {
  const [oculta, setOculta] = useState<Oculta>(a.oculta ?? NADA);
  const muestra = a.lado === 'organizacion';
  return (
    <ModalBase isOpen onClose={onCerrar} title="Qué se muestra" size="md" bodyClassName="p-4 sm:p-5">
      <fieldset className="space-y-3">
        <legend className="text-sm text-slate-700">
          {muestra
            ? <>Lo de <strong>{a.otro.nombre}</strong> en la página pública de tu organización, con su nombre al lado.</>
            : <>Lo tuyo en la página pública de <strong>{a.otro.nombre}</strong>, con tu nombre al lado.</>}
        </legend>
        {partesDe(tipo, a).map((p) => (
          <div key={p}>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-900 hover:bg-slate-50">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={!oculta[p]} onChange={(e) => setOculta({ ...oculta, [p]: !e.target.checked })} />
              {p === 'sedes' ? 'Sedes' : 'Actividades públicas'}
            </label>
            {a.ocultaElOtro?.[p] ? <p className="mt-1 text-xs text-slate-600">{a.otro.nombre} eligió no mostrarlas: no se ven aunque lo marques.</p> : null}
          </div>
        ))}
      </fieldset>
      <p className="mt-3 text-xs text-slate-600">También vale para lo que llega a través de {muestra ? a.otro.nombre : 'vos'}. Los entrenamientos no se muestran nunca.</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onCerrar} className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
        <button type="button" disabled={guardando} onClick={() => onGuardar(oculta)} className="min-h-[44px] rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Guardar</button>
      </div>
    </ModalBase>
  );
}
