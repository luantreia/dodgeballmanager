import { useEffect, useMemo, useState } from 'react';
import { authFetch } from '../../utils/authFetch';

/**
 * Buscador de con quién compartir una sede: equipos y organizaciones por nombre.
 * Archivo idéntico en Organizaciones y DT.
 */

export type Destino = { tipo: 'equipo' | 'organizacion'; id: string; nombre: string };
type Ref = { _id: string; nombre: string };

const clave = (d: Pick<Destino, 'tipo' | 'id'>) => `${d.tipo}:${d.id}`;
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const MINIMO = 2;

type Props = {
  /** Los que no se ofrecen: ya agregados y el propio dueño de la sede. */
  excluir: Pick<Destino, 'tipo' | 'id'>[];
  onElegir: (d: Destino) => void;
};

const BuscadorDestino = ({ excluir, onElegir }: Props) => {
  const [q, setQ] = useState('');
  const [organizaciones, setOrganizaciones] = useState<Ref[]>([]);
  /** Resultado de la última búsqueda, con el texto que lo pidió para no mostrar uno viejo. */
  const [equipos, setEquipos] = useState<{ texto: string; items: Ref[]; error: boolean } | null>(null);
  const texto = q.trim();

  useEffect(() => {
    authFetch<Ref[]>('/organizaciones').then(setOrganizaciones).catch(() => undefined);
  }, []);

  // Los equipos vienen paginados: se buscan en el servidor, no sobre una lista descargada.
  useEffect(() => {
    if (texto.length < MINIMO) return;
    let cancelado = false;
    const espera = setTimeout(() => {
      authFetch<{ items: Ref[] }>(`/equipos?search=${encodeURIComponent(texto)}&limit=20`)
        .then((r) => !cancelado && setEquipos({ texto, items: r.items ?? [], error: false }))
        .catch(() => !cancelado && setEquipos({ texto, items: [], error: true }));
    }, 250);
    return () => {
      cancelado = true;
      clearTimeout(espera);
    };
  }, [texto]);

  const activo = texto.length >= MINIMO;
  const listo = equipos?.texto === texto;
  const sugerencias = useMemo<Destino[]>(() => {
    if (!activo) return [];
    const fuera = new Set(excluir.map(clave));
    return [
      ...(listo ? equipos.items : []).map((e) => ({ tipo: 'equipo' as const, id: e._id, nombre: e.nombre })),
      ...organizaciones
        .filter((o) => simple(o.nombre).includes(simple(texto)))
        .map((o) => ({ tipo: 'organizacion' as const, id: o._id, nombre: o.nombre })),
    ]
      .filter((d) => !fuera.has(clave(d)))
      .slice(0, 8);
  }, [activo, listo, equipos, organizaciones, texto, excluir]);

  let aviso = '';
  if (activo && !listo) aviso = 'Buscando…';
  else if (activo && equipos?.error) aviso = 'No pudimos buscar equipos. Probá de nuevo en un momento.';
  else if (activo && sugerencias.length === 0) aviso = `No encontramos otro equipo u organización con «${texto}».`;

  return (
    <div>
      <label className="block text-xs font-medium text-slate-600">
        Agregar equipo u organización
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscá por nombre…"
          autoComplete="off"
          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
        />
      </label>
      {sugerencias.length > 0 && (
        <ul aria-label="Resultados" className="mt-1 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          {sugerencias.map((d) => (
            <li key={clave(d)}>
              <button
                type="button"
                onClick={() => {
                  onElegir(d);
                  setQ('');
                }}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
              >
                <span className="min-w-0 truncate">{d.nombre}</span>
                <span className="shrink-0 text-xs text-slate-500">{d.tipo === 'equipo' ? 'Equipo' : 'Organización'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="mt-1 text-xs text-slate-500">{aviso}</p>
    </div>
  );
};

export default BuscadorDestino;
