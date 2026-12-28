import { Suspense, lazy, useCallback, useId, useRef, useState } from 'react';
import { buscarCerca, buscarLugares, direccionDe, esEnlace, leerPunto, mejoraDireccion, type Lugar, type Punto } from './ubicacion';

/** Alta y edición de una sede, con su punto en el mapa. Idéntico en Organizaciones, DT y Admin. */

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
  const [elegido, setElegido] = useState('');
  /** Texto de la última búsqueda si puede traer más resultados; vacío si no hay más. */
  const [masDe, setMasDe] = useState('');
  const [dirPin, setDirPin] = useState('');
  const [buscando, setBuscando] = useState<'' | 'texto' | 'cerca' | 'mas'>('');
  // Lo que completamos nosotros se puede volver a pisar al elegir otra opción; lo que escribió la persona, no.
  const auto = useRef({ nombre: '', direccion: '' });
  const valores = useRef({ nombre, direccion });
  valores.current = { nombre, direccion };
  // Cada búsqueda o elección nueva invalida las respuestas que todavía estén en camino.
  const pedido = useRef(0);
  const [aviso, setAviso] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const idAyuda = useId();

  const limpiar = useCallback(() => {
    pedido.current += 1;
    setLugares([]);
    setElegido('');
    setMasDe('');
    setDirPin('');
    setBuscando('');
    setAviso('');
  }, []);

  const marcar = useCallback(
    (p: Punto) => {
      limpiar();
      setPunto({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
    },
    [limpiar]
  );

  // Sin texto propio, busca por la dirección o el nombre ya escritos.
  const aBuscar = q.trim() || (/\d/.test(direccion) ? direccion.trim() : [nombre.trim(), direccion.trim()].filter(Boolean).join(', '));

  const buscar = async () => {
    if (!aBuscar || buscando) return;
    limpiar();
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
    const n = pedido.current;
    setBuscando('texto');
    try {
      const r = await buscarLugares(aBuscar, punto ?? CENTRO);
      if (n !== pedido.current) return;
      setLugares(r);
      setMasDe(r.length ? aBuscar : '');
      if (r.length === 0) setAviso('No lo encontramos. Probá con calle, número y ciudad, pegá un enlace de Google Maps, o tocá el mapa y buscá cerca del pin.');
    } catch {
      if (n === pedido.current) setAviso('No se pudo buscar. Probá de nuevo o tocá el mapa para marcar el punto.');
    } finally {
      if (n === pedido.current) setBuscando('');
    }
  };

  const verMas = async () => {
    if (buscando) return;
    const n = ++pedido.current;
    setBuscando('mas');
    try {
      const vistos = new Set(lugares.map((l) => l.id));
      const r = (await buscarLugares(masDe, punto ?? CENTRO, [...vistos])).filter((l) => !vistos.has(l.id));
      if (n !== pedido.current) return;
      setLugares((ls) => [...ls, ...r]);
      setAviso('');
      if (r.length === 0) {
        setMasDe('');
        setAviso('No hay más opciones para esa búsqueda.');
      }
    } catch {
      if (n === pedido.current) setAviso('No se pudo buscar. Probá de nuevo.');
    } finally {
      if (n === pedido.current) setBuscando('');
    }
  };

  const buscarAlrededor = async () => {
    if (!punto || buscando) return;
    limpiar();
    const n = pedido.current;
    setBuscando('cerca');
    const [cerca, dir] = await Promise.all([buscarCerca(punto).catch(() => null), direccionDe(punto)]);
    if (n !== pedido.current) return;
    setBuscando('');
    setLugares(cerca ?? []);
    setDirPin(dir);
    if (!cerca) setAviso('No se pudieron buscar lugares cerca del pin. Probá de nuevo en un rato.');
    else if (cerca.length === 0) setAviso('No hay clubes ni polideportivos registrados cerca del pin.');
  };

  const completarDireccion = (d: string) => {
    auto.current.direccion = d;
    setDireccion(d);
  };

  const elegir = async (l: Lugar) => {
    const n = ++pedido.current;
    setBuscando('');
    setPunto({ lat: l.lat, lng: l.lng });
    setElegido(l.id);
    setDirPin('');
    setAviso('Punto marcado. Revisalo en el mapa.');
    const { nombre: nom } = valores.current;
    if (!nom.trim() || nom === auto.current.nombre) {
      auto.current.nombre = l.nombre;
      setNombre(l.nombre);
    }
    const conviene = (con: Lugar) => {
      const { direccion: dir } = valores.current;
      return !!con.direccion && ((!!dir && dir === auto.current.direccion) || mejoraDireccion(dir, con));
    };
    if (l.direccion) {
      if (conviene(l)) completarDireccion(l.direccion);
      return;
    }
    // Los lugares cercanos suelen venir sin dirección: se averigua por el punto.
    const d = await direccionDe(l);
    if (n === pedido.current && conviene({ ...l, direccion: d, detalle: d })) completarDireccion(d);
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
              disabled={!aBuscar || !!buscando}
              className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {buscando === 'texto' ? 'Buscando…' : 'Buscar'}
            </button>
          </span>
        </label>
        <p role="status" className="text-sm text-slate-600 empty:hidden">{aviso}</p>
        {dirPin && dirPin !== direccion && (
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
            <span>El pin está en {dirPin}.</span>
            <button
              type="button"
              onClick={() => {
                completarDireccion(dirPin);
                setDirPin('');
              }}
              className="py-1 font-semibold text-brand-700 hover:underline"
            >
              Usar esa dirección
            </button>
          </p>
        )}
        {lugares.length > 0 && (
          <ul aria-label="Lugares encontrados" className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {lugares.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => void elegir(l)}
                  aria-pressed={elegido === l.id}
                  className={`block w-full px-3 py-2 text-left ${elegido === l.id ? 'bg-brand-50' : 'hover:bg-slate-50'}`}
                >
                  <span className="block text-sm font-medium text-slate-800">{l.nombre}</span>
                  <span className="block text-xs text-slate-500">{l.detalle}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {masDe && lugares.length > 0 && (
          <button type="button" onClick={() => void verMas()} disabled={!!buscando} className="py-1 text-sm font-semibold text-brand-700 hover:underline disabled:opacity-60">
            {buscando === 'mas' ? 'Buscando…' : 'Ver más opciones'}
          </button>
        )}
        {/* isolate: las capas de Leaflet no tapan la barra de navegación ni los menús. */}
        <div className="relative isolate z-0 h-64 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          <Suspense fallback={<p className="p-3 text-sm text-slate-500">Cargando mapa…</p>}>
            <MapaUbicacion punto={punto} centro={CENTRO} onChange={marcar} />
          </Suspense>
        </div>
        {punto && (
          <button
            type="button"
            onClick={() => void buscarAlrededor()}
            disabled={!!buscando}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {buscando === 'cerca' ? 'Buscando…' : 'Buscar cerca del pin'}
          </button>
        )}
        <p id={idAyuda} className="text-xs text-slate-500">
          {punto ? 'Arrastrá el pin o tocá el mapa para corregir el punto.' : 'Buscá el lugar o tocá el mapa para marcarlo y ver qué hay cerca. Podés guardar sin ubicación y sumarla después.'}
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
