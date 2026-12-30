import { useEffect, useId, useMemo, useState } from 'react';
import { authFetch } from '../../utils/authFetch';

/**
 * Lugar de un partido: una sede cargada (con su cancha) o, si no está, el lugar escrito a mano.
 * Idéntico en Organizaciones y DT.
 */

type Ref = { _id: string } | string | null;
type SedeOpcion = {
  _id: string;
  nombre: string;
  canchas?: string[];
  organizacion?: Ref;
  equipo?: Ref;
  compartidaCon?: { equipo?: Ref; organizacion?: Ref }[];
};

/** `sede` vacía con texto en `ubicacion` es un lugar escrito a mano. */
export type Lugar = { sede: string; cancha: string; ubicacion: string };
export const LUGAR_VACIO: Lugar = { sede: '', cancha: '', ubicacion: '' };

const idDe = (r?: Ref) => (typeof r === 'string' ? r : r?._id ?? '');

type ConLugar = { sede?: Ref | { _id: string; nombre?: string }; cancha?: string | null; ubicacion?: string };
export const lugarDe = (p: ConLugar): Lugar => ({ sede: idDe(p.sede as Ref), cancha: p.cancha ?? '', ubicacion: p.ubicacion ?? '' });

/** Lo que se manda al guardar. Con sede, el servidor pone el nombre como texto. */
export const lugarParaGuardar = (l: Lugar) =>
  l.sede ? { sede: l.sede, cancha: l.cancha.trim() || null } : { sede: null, cancha: l.cancha.trim() || null, ubicacion: l.ubicacion.trim() };

/** "Club Morán · Cancha 1", o el texto escrito a mano. */
export const textoLugar = (p: ConLugar) => {
  const nombre = (typeof p.sede === 'object' && (p.sede as { nombre?: string } | null)?.nombre) || p.ubicacion;
  return [nombre, p.cancha].filter(Boolean).join(' · ') || undefined;
};

const OTRO = 'otro';
const CAMPO = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900';

type Props = {
  value: Lugar;
  onChange: (l: Lugar) => void;
  /** Organización o equipo del partido: sus sedes, propias o prestadas, van primero. */
  organizacionId?: string;
  equipoId?: string;
  /** Texto de la opción vacía. */
  textoVacio?: string;
  /** Para lo que no se juega en una cancha puntual. */
  sinCancha?: boolean;
};

const SelectorSede = ({ value, onChange, organizacionId, equipoId, textoVacio = 'A confirmar', sinCancha = false }: Props) => {
  const id = useId();
  const [sedes, setSedes] = useState<SedeOpcion[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);

  useEffect(() => {
    let vivo = true;
    authFetch<SedeOpcion[]>('/sedes')
      .then((s) => vivo && setSedes([...s].sort((a, b) => a.nombre.localeCompare(b.nombre))))
      .catch(() => vivo && setFallo(true));
    return () => {
      vivo = false;
    };
  }, []);

  const [propias, otras] = useMemo(() => {
    const esPropia = (s: SedeOpcion) =>
      [s, ...(s.compartidaCon ?? [])].some(
        (x) => (!!organizacionId && idDe(x.organizacion) === organizacionId) || (!!equipoId && idDe(x.equipo) === equipoId)
      );
    const todas = sedes ?? [];
    return [todas.filter(esPropia), todas.filter((s) => !esPropia(s))];
  }, [sedes, organizacionId, equipoId]);

  const elegida = sedes?.find((s) => s._id === value.sede);
  const aMano = !value.sede && (escribiendo || !!value.ubicacion);
  const canchas = elegida?.canchas ?? [];
  const opciones = (lista: SedeOpcion[]) => lista.map((s) => <option key={s._id} value={s._id}>{s.nombre}</option>);

  const elegir = (v: string) => {
    setEscribiendo(v === OTRO);
    onChange({ ...LUGAR_VACIO, sede: v === OTRO ? '' : v });
  };

  return (
    <div className="space-y-2">
      <div>
        <label htmlFor={`${id}-sede`} className="block text-sm font-medium text-slate-700">Sede</label>
        <select id={`${id}-sede`} value={aMano ? OTRO : value.sede} onChange={(e) => elegir(e.target.value)} className={CAMPO}>
          <option value="">{textoVacio}</option>
          {/* La sede guardada se ve aunque la lista todavía no haya llegado. */}
          {value.sede && !elegida && <option value={value.sede}>{value.ubicacion || 'Sede actual'}</option>}
          {propias.length > 0 && <optgroup label="Tus sedes">{opciones(propias)}</optgroup>}
          {otras.length > 0 && (propias.length > 0 ? <optgroup label="Otras sedes">{opciones(otras)}</optgroup> : opciones(otras))}
          <option value={OTRO}>Otro lugar (escribirlo)</option>
        </select>
      </div>
      {fallo && <p role="status" className="text-xs text-amber-800">No pudimos cargar las sedes. Podés escribir el lugar.</p>}
      {aMano && (
        <div>
          <label htmlFor={`${id}-lugar`} className="block text-sm font-medium text-slate-700">Lugar</label>
          <input
            id={`${id}-lugar`}
            aria-describedby={`${id}-aviso`}
            value={value.ubicacion}
            onChange={(e) => {
              setEscribiendo(true);
              onChange({ ...value, ubicacion: e.target.value });
            }}
            className={CAMPO}
          />
          <p id={`${id}-aviso`} className="mt-1 text-xs text-slate-500">Escrito a mano no aparece en el mapa ni en la página de una sede.</p>
        </div>
      )}
      {elegida && !sinCancha && (
        <div>
          <label htmlFor={`${id}-cancha`} className="block text-sm font-medium text-slate-700">Cancha (opcional)</label>
          {canchas.length > 0 ? (
            <select id={`${id}-cancha`} value={value.cancha} onChange={(e) => onChange({ ...value, cancha: e.target.value })} className={CAMPO}>
              <option value="">A confirmar</option>
              {value.cancha && !canchas.includes(value.cancha) && <option value={value.cancha}>{value.cancha}</option>}
              {canchas.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          ) : (
            <input id={`${id}-cancha`} value={value.cancha} onChange={(e) => onChange({ ...value, cancha: e.target.value })} className={CAMPO} />
          )}
        </div>
      )}
    </div>
  );
};

export default SelectorSede;
