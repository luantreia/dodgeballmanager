import { useCallback, useEffect, useMemo, useState } from 'react';
import { authFetch } from '../../../shared/utils/authFetch';
import { crearSolicitudEdicion } from '../../../shared/features/solicitudes/services/solicitudesEdicionService';
import FormularioSede, { tieneUbicacion, type DatosSede } from '../../../shared/features/sedes/FormularioSede';
import type { ISolicitudCrearPayload } from '../../../shared/features/solicitudes/types/solicitudesEdicion';
import { useToast } from '../../../shared/components/Toast/ToastProvider';

/**
 * Sedes del equipo (pestaña de Equipo):
 * - propias: el equipo es dueño de la cancha (ej. un equipo sin club con su propia sede). Se
 *   pueden compartir con otros equipos u organizaciones (ej. prestarla a la liga para jornadas);
 * - compartidas: de un club u otro equipo que se la presta al equipo, con qué usos;
 * - reclamar una sede existente (la aprueban sus admins actuales, o Overtime si no tiene);
 * - crear la sede propia del equipo.
 */

const USOS = ['local', 'jornadas', 'eventos', 'actividades'] as const;
type Uso = (typeof USOS)[number];
const ETIQUETA_USO: Record<Uso, string> = { local: 'Partidos de local', jornadas: 'Jornadas', eventos: 'Eventos', actividades: 'Actividades' };

type Ref = { _id: string; nombre: string };
type Compartida = { tipo: 'equipo' | 'organizacion'; equipo?: Ref | string | null; organizacion?: Ref | string | null; usos: Uso[] };
type Sede = {
  _id: string;
  nombre: string;
  direccion?: string;
  coordenadas?: { lat?: number; lng?: number } | null;
  canchas?: string[];
  organizacion?: Ref | string | null;
  equipo?: Ref | string | null;
  compartidaCon?: Compartida[];
};

const idDe = (r?: Ref | string | null) => (typeof r === 'string' ? r : r?._id ?? '');
const nombreDe = (r?: Ref | string | null) => (typeof r === 'object' && r ? r.nombre : '');

const SeccionSedes = ({ equipoId, equipoNombre }: { equipoId: string; equipoNombre: string }) => {
  const { addToast } = useToast();
  const [usables, setUsables] = useState<Sede[]>([]);
  const [todas, setTodas] = useState<Sede[]>([]);
  const [cargando, setCargando] = useState(false);
  const [q, setQ] = useState('');
  const [creadas, setCreadas] = useState(0);
  const [abierta, setAbierta] = useState<{ id: string; modo: 'editar' | 'compartir' } | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [u, t] = await Promise.all([
        authFetch<Sede[]>(`/sedes?usablePor=${equipoId}`),
        authFetch<Sede[]>('/sedes').catch(() => [] as Sede[]),
      ]);
      setUsables(u);
      setTodas(t);
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'No pudimos cargar las sedes.' });
    } finally {
      setCargando(false);
    }
  }, [equipoId, addToast]);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  const propias = usables.filter((s) => idDe(s.equipo) === equipoId);
  const compartidas = usables.filter((s) => idDe(s.equipo) !== equipoId);
  const usosDe = (s: Sede) => s.compartidaCon?.find((c) => c.tipo === 'equipo' && idDe(c.equipo) === equipoId)?.usos ?? [];

  const reclamables = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return todas.filter((s) => idDe(s.equipo) !== equipoId && s.nombre.toLowerCase().includes(t)).slice(0, 8);
  }, [q, todas, equipoId]);

  const reclamar = async (s: Sede) => {
    try {
      await crearSolicitudEdicion({
        // TODO: sacar el cast cuando se regeneren los tipos (`npm run tipos` en overtime/).
        tipo: 'sede-reclamar' as unknown as ISolicitudCrearPayload['tipo'],
        entidad: s._id,
        datosPropuestos: { reclamaPara: 'equipo', equipoId },
      });
      addToast({ type: 'success', title: 'Reclamo enviado', message: `Pediste que "${s.nombre}" sea de ${equipoNombre}. Te avisamos cuando lo aprueben.` });
      setQ('');
    } catch (e: any) {
      addToast({ type: 'error', title: 'No se pudo reclamar', message: e?.message ?? 'Probá de nuevo.' });
    }
  };

  const crear = async (datos: DatosSede) => {
    await authFetch('/sedes', { method: 'POST', body: { ...datos, equipo: equipoId } });
    addToast({ type: 'success', title: 'Sede creada', message: 'La sede quedó a nombre del equipo.' });
    setCreadas((n) => n + 1);
    await cargar();
  };

  const editar = async (s: Sede, datos: DatosSede) => {
    await authFetch(`/sedes/${s._id}`, { method: 'PUT', body: datos });
    addToast({ type: 'success', title: 'Guardado', message: `Se actualizó "${datos.nombre}".` });
    setAbierta(null);
    await cargar();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="text-lg font-semibold text-slate-900">Sedes del equipo</h2>
        <p className="mt-1 text-sm text-slate-500">Dónde juega {equipoNombre}: canchas propias y las que te prestan.</p>
        {cargando && <p className="mt-3 text-sm text-slate-500">Cargando…</p>}

        <h3 className="mt-5 text-sm font-semibold text-slate-700">Propias</h3>
        {propias.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">El equipo no es dueño de ninguna sede.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {propias.map((s) => (
              <li key={s._id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{s.nombre}</p>
                    {s.direccion && <p className="text-sm text-slate-500">{s.direccion}</p>}
                    {!tieneUbicacion(s) && <p className="mt-1 text-xs font-medium text-amber-800">Falta marcarla en el mapa</p>}
                    <p className="mt-1 text-xs text-slate-500">
                      {(s.compartidaCon?.length ?? 0) === 0
                        ? 'Sin compartir'
                        : `Compartida con: ${s.compartidaCon!.map((c) => nombreDe(c.tipo === 'equipo' ? c.equipo : c.organizacion)).filter(Boolean).join(', ')}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                {(['editar', 'compartir'] as const).map((modo) => {
                  const activo = abierta?.id === s._id && abierta.modo === modo;
                  return (
                    <button
                      key={modo}
                      type="button"
                      onClick={() => setAbierta(activo ? null : { id: s._id, modo })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      aria-expanded={activo}
                    >
                      {activo ? 'Cerrar' : modo === 'editar' ? 'Editar' : 'Compartir'}
                    </button>
                  );
                })}
              </div>
                </div>
                {abierta?.id === s._id && abierta.modo === 'editar' && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <FormularioSede inicial={s} textoGuardar="Guardar cambios" onGuardar={(d) => editar(s, d)} onCancelar={() => setAbierta(null)} />
                  </div>
                )}
                {abierta?.id === s._id && abierta.modo === 'compartir' && (
                  <EditorCompartir
                    sede={s}
                    onGuardada={() => {
                      setAbierta(null);
                      void cargar();
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}

        <h3 className="mt-5 text-sm font-semibold text-slate-700">Compartidas con el equipo</h3>
        {compartidas.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">Ningún club te comparte su sede todavía.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {compartidas.map((s) => (
              <li key={s._id} className="rounded-xl border border-slate-200 p-3">
                <p className="font-semibold text-slate-900">{s.nombre}</p>
                <p className="text-xs text-slate-500">
                  De {nombreDe(s.organizacion) || nombreDe(s.equipo) || 'otro dueño'} · {usosDe(s).map((u) => ETIQUETA_USO[u]).join(', ') || 'sin usos'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="font-semibold text-slate-900">Reclamar una sede</h2>
          <p className="mb-2 text-sm text-slate-500">Si tu cancha ya figura, pedí que quede a nombre del equipo.</p>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscá la sede por nombre…" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <ul className="mt-2 divide-y divide-slate-100">
            {reclamables.map((s) => (
              <li key={s._id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800">{s.nombre}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {nombreDe(s.organizacion) || nombreDe(s.equipo) ? `De ${nombreDe(s.organizacion) || nombreDe(s.equipo)}` : 'Sin dueño'}
                  </span>
                </span>
                <button type="button" onClick={() => reclamar(s)} className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                  Reclamar
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="font-semibold text-slate-900">Crear la sede del equipo</h2>
          <div className="mt-2">
            <FormularioSede key={`${equipoId}-${creadas}`} textoGuardar="Crear sede" onGuardar={crear} />
          </div>
        </section>
      </div>
    </div>
  );
};

/** Editor de "compartida con" para una sede propia del equipo (igual al de Organizaciones). */
const EditorCompartir = ({ sede, onGuardada }: { sede: Sede; onGuardada: () => void }) => {
  const { addToast } = useToast();
  type Fila = { tipo: 'equipo' | 'organizacion'; id: string; nombre: string; usos: Uso[] };
  const [filas, setFilas] = useState<Fila[]>(() =>
    (sede.compartidaCon ?? []).map((c) => ({
      tipo: c.tipo,
      id: idDe(c.tipo === 'equipo' ? c.equipo : c.organizacion),
      nombre: nombreDe(c.tipo === 'equipo' ? c.equipo : c.organizacion) || '(sin nombre)',
      usos: c.usos,
    }))
  );
  const [opciones, setOpciones] = useState<{ tipo: 'equipo' | 'organizacion'; id: string; nombre: string }[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => {
    void Promise.all([authFetch<Ref[]>('/equipos').catch(() => []), authFetch<Ref[]>('/organizaciones').catch(() => [])]).then(([e, o]) =>
      setOpciones([
        ...e.filter((x) => x._id !== idDe(sede.equipo)).map((x) => ({ tipo: 'equipo' as const, id: x._id, nombre: x.nombre })),
        ...o.map((x) => ({ tipo: 'organizacion' as const, id: x._id, nombre: x.nombre })),
      ])
    );
  }, [sede.equipo]);
  const sugerencias = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const ya = new Set(filas.map((f) => `${f.tipo}:${f.id}`));
    return opciones.filter((o) => o.nombre.toLowerCase().includes(t) && !ya.has(`${o.tipo}:${o.id}`)).slice(0, 8);
  }, [q, opciones, filas]);

  const guardar = async () => {
    try {
      await authFetch(`/sedes/${sede._id}/compartir`, {
        method: 'PUT',
        body: { compartidaCon: filas.filter((f) => f.usos.length).map((f) => ({ tipo: f.tipo, [f.tipo]: f.id, usos: f.usos })) },
      });
      addToast({ type: 'success', title: 'Guardado', message: 'Se actualizó con quién compartís la sede.' });
      onGuardada();
    } catch (e: any) {
      addToast({ type: 'error', title: 'No se pudo guardar', message: e?.message ?? 'Probá de nuevo.' });
    }
  };

  return (
    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
      {filas.map((f, i) => (
        <div key={`${f.tipo}-${f.id}`} className="rounded-lg border border-slate-200 p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-slate-800">{f.nombre}</span>
            <button type="button" onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))} className="text-xs font-semibold text-rose-700 hover:underline">
              Quitar
            </button>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {USOS.map((u) => {
              const on = f.usos.includes(u);
              return (
                <label key={u} className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium ${on ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600'}`}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={on}
                    onChange={() => setFilas((fs) => fs.map((x, j) => (j !== i ? x : { ...x, usos: on ? x.usos.filter((y) => y !== u) : [...x.usos, u] })))}
                  />
                  {ETIQUETA_USO[u]}
                </label>
              );
            })}
          </div>
        </div>
      ))}
      <div className="relative">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Agregar equipo u organización…" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        {sugerencias.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
            {sugerencias.map((o) => (
              <li key={`${o.tipo}-${o.id}`}>
                <button
                  type="button"
                  onClick={() => {
                    setFilas((fs) => [...fs, { ...o, usos: o.tipo === 'equipo' ? ['local'] : ['jornadas'] }]);
                    setQ('');
                  }}
                  className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <span className="truncate">{o.nombre}</span>
                  <span className="text-xs text-slate-500">{o.tipo === 'equipo' ? 'Equipo' : 'Organización'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button type="button" onClick={guardar} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
        Guardar
      </button>
    </div>
  );
};

export default SeccionSedes;
