import { Suspense, lazy, useCallback, useId, useState } from 'react';
import { buscarLugares, esEnlace, leerPunto, mejoraDireccion, type Lugar, type Punto } from './ubicacion';

/** Alta y edición de una sede, con su punto en el mapa. Idéntico en Organizaciones y DT. */

const MapaUbicacion = lazy(() => import('./MapaUbicacion'));

const CENTRO: Punto = { lat: -34.6037, lng: -58.3816 };
const CAMPO_BASE = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900';
const CAMPO = `mt-1 ${CAMPO_BASE}`;

export type DatosSede = { nombre: string; direccion: string; canchas: string[]; coordenadas?: Punto };

type Props = {
  inicial?: { nombre?: string; direccion?: string; canchas?: string[]; coordenadas?: { lat?: number; lng?: number } | null };
  textoGuardar: string;
  /** Guarda; si falla, tira el error y el formulario lo muestra sin perder lo escrito. */
  onGuardar: (datos: DatosSede) => Promise<void>;
  onCancelar?: () => void;
};

export const tieneUbicacion = (s: { coordenadas?: { lat?: number; lng?: number } | null }) =>
  typeof s.coordenadas?.lat === 'number' && typeof s.coordenadas?.lng === 'number';

const FormularioSede = ({ inicial, textoGuardar, onGuardar, onCancelar }: Props) => {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [direccion, setDireccion] = useState(inicial?.direccion ?? '');
  const [canchas, setCanchas] = useState((inicial?.canchas ?? []).join(', '));
  const [punto, setPunto] = useState<Punto | null>(
    inicial && tieneUbicacion(inicial) ? { lat: inicial.coordenadas!.lat!, lng: inicial.coordenadas!.lng! } : null
  );
  const [q, setQ] = useState('');
  const [lugares, setLugares] = useState<Lugar[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const idAyuda = useId();

  const marcar = useCallback((p: Punto) => {
    setPunto({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
    setLugares([]);
    setAviso('');
  }, []);

  // Sin texto propio, busca por la dirección o el nombre ya escritos.
  const aBuscar = q.trim() || (/\d/.test(direccion) ? direccion.trim() : [nombre.trim(), direccion.trim()].filter(Boolean).join(', '));

  const buscar = async () => {
    if (!aBuscar || buscando) return;
    setLugares([]);
    setAviso('');
    const pegado = leerPunto(aBuscar);
    if (pegado) {
      marcar(pegado);
      setAviso('Punto marcado. Revisalo en el mapa.');
      return;
    }
    if (esEnlace(aBuscar)) {
      setAviso('Ese enlace no trae la ubicación. Abrilo en el navegador y copiá la dirección larga que aparece arriba, o marcá el punto en el mapa.');
      return;
    }
    setBuscando(true);
    try {
      const r = await buscarLugares(aBuscar, punto ?? CENTRO);
      setLugares(r);
      if (r.length === 0) setAviso('No lo encontramos. Probá con calle, número y ciudad, pegá un enlace de Google Maps o tocá el mapa.');
    } catch {
      setAviso('No se pudo buscar. Probá de nuevo o tocá el mapa para marcar el punto.');
    } finally {
      setBuscando(false);
    }
  };

  const elegir = (l: Lugar) => {
    marcar(l);
    if (mejoraDireccion(direccion, l)) setDireccion(l.direccion);
    if (!nombre.trim()) setNombre(l.nombre);
    setAviso('Punto marcado. Revisalo en el mapa.');
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || guardando) return;
    setGuardando(true);
    setError('');
    try {
      await onGuardar({
        nombre: nombre.trim(),
        direccion: direccion.trim(),
        canchas: canchas.split(',').map((c) => c.trim()).filter(Boolean),
        ...(punto ? { coordenadas: punto } : {}),
      });
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo guardar la sede');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-3">
      <label className="block text-xs font-medium text-slate-600">
        Nombre
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} required className={CAMPO} />
      </label>
      <label className="block text-xs font-medium text-slate-600">
        Dirección
        <input value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Calle, número y ciudad" className={CAMPO} />
      </label>
      <label className="block text-xs font-medium text-slate-600">
        Canchas (separadas por coma)
        <input value={canchas} onChange={(e) => setCanchas(e.target.value)} className={CAMPO} />
      </label>

      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-600">
          Ubicación en el mapa
          <span className="mt-1 flex gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                void buscar();
              }}
              aria-describedby={idAyuda}
              placeholder="Club, dirección o enlace de Google Maps"
              className={`${CAMPO_BASE} min-w-0 flex-1`}
            />
            <button
              type="button"
              onClick={() => void buscar()}
              disabled={!aBuscar || buscando}
              className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {buscando ? 'Buscando…' : 'Buscar'}
            </button>
          </span>
        </label>
        <p role="status" className="text-sm text-slate-600 empty:hidden">{aviso}</p>
        {lugares.length > 0 && (
          <ul aria-label="Lugares encontrados" className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
            {lugares.map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => elegir(l)} className="block w-full px-3 py-2 text-left hover:bg-slate-50">
                  <span className="block text-sm font-medium text-slate-800">{l.nombre}</span>
                  <span className="block text-xs text-slate-500">{l.detalle}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {/* isolate: las capas de Leaflet no tapan la barra de navegación ni los menús. */}
        <div className="relative isolate z-0 h-64 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          <Suspense fallback={<p className="p-3 text-sm text-slate-500">Cargando mapa…</p>}>
            <MapaUbicacion punto={punto} centro={CENTRO} onChange={marcar} />
          </Suspense>
        </div>
        <p id={idAyuda} className="text-xs text-slate-500">
          {punto ? 'Arrastrá el pin o tocá el mapa para corregir el punto.' : 'Buscá el lugar o tocá el mapa para marcarlo. Podés guardar sin ubicación y sumarla después.'}
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={!nombre.trim() || guardando} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
          {guardando ? 'Guardando…' : textoGuardar}
        </button>
        {onCancelar && (
          <button type="button" onClick={onCancelar} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
};

export default FormularioSede;
