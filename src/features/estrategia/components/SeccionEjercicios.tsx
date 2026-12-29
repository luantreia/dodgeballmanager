import { useCallback, useEffect, useState } from 'react';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { guardarEjercicio, listarEjercicios, OBJETIVOS, type DatosEjercicio, type Ejercicio, type EjercicioObjetivo } from '../services/estrategiaService';

type Props = { equipoId: string; puedeEditar: boolean };

const NUEVO: DatosEjercicio = { nombre: '', objetivo: 'tiro', minutos: 10, descripcion: '', activo: true };
const campo = 'mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal';
const BTN = 'min-h-[44px] rounded-lg px-4 text-sm font-semibold disabled:opacity-50';

/** Biblioteca de ejercicios del equipo. Se usan al armar el plan de una sesión. */
const SeccionEjercicios = ({ equipoId, puedeEditar }: Props) => {
  const { addToast } = useToast();
  const [ejercicios, setEjercicios] = useState<Ejercicio[] | null>(null);
  const [filtro, setFiltro] = useState<EjercicioObjetivo | ''>('');
  const [editando, setEditando] = useState<{ id?: string; datos: DatosEjercicio } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const fallo = useCallback(
    (e: unknown) => addToast({ type: 'error', title: 'No se pudo', message: e instanceof Error ? e.message : 'Error inesperado' }),
    [addToast],
  );
  const cargar = useCallback(
    () => listarEjercicios(equipoId).then(setEjercicios).catch((e) => {
      setEjercicios((prev) => prev ?? []);
      fallo(e);
    }),
    [equipoId, fallo],
  );
  useEffect(() => {
    void cargar();
  }, [cargar]);

  const guardar = async (datos: Partial<DatosEjercicio>, id?: string) => {
    setOcupado(true);
    try {
      await guardarEjercicio(equipoId, datos, id);
      setEditando(null);
      await cargar();
    } catch (e) {
      fallo(e);
    } finally {
      setOcupado(false);
    }
  };

  const visibles = (ejercicios ?? []).filter((e) => e.activo && (!filtro || e.objetivo === filtro));
  const cambiar = (cambio: Partial<DatosEjercicio>) => setEditando((prev) => prev && { ...prev, datos: { ...prev.datos, ...cambio } });

  return (
    <section aria-label="Ejercicios" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select aria-label="Filtrar por objetivo" value={filtro} onChange={(e) => setFiltro(e.target.value as EjercicioObjetivo | '')} className="min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm">
          <option value="">Todos los objetivos</option>
          {Object.entries(OBJETIVOS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {puedeEditar && (
          <button type="button" onClick={() => setEditando({ datos: NUEVO })} className={`${BTN} bg-brand-600 text-white hover:bg-brand-700`}>+ Ejercicio</button>
        )}
      </div>

      {!ejercicios ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : visibles.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
          {filtro ? 'No hay ejercicios con ese objetivo.' : 'Cargá los ejercicios que más usás y armá las prácticas desde el calendario.'}
        </p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {visibles.map((e) => (
            <li key={e._id} className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="font-medium text-slate-900">{e.nombre}</p>
              <p className="text-xs text-slate-500">{OBJETIVOS[e.objetivo]} · {e.minutos} min</p>
              {e.descripcion && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{e.descripcion}</p>}
              {puedeEditar && (
                <div className="mt-1 flex gap-2">
                  <button type="button" onClick={() => setEditando({ id: e._id, datos: e })} aria-label={`Editar ${e.nombre}`} className="min-h-[44px] text-sm font-medium text-brand-700">Editar</button>
                  <button type="button" disabled={ocupado} onClick={() => void guardar({ activo: false }, e._id)} aria-label={`Archivar ${e.nombre}`} className="min-h-[44px] px-2 text-sm font-medium text-rose-700">Archivar</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editando && (
        <ModalBase isOpen onClose={() => setEditando(null)} size="md" title={editando.id ? 'Editar ejercicio' : 'Nuevo ejercicio'}>
          <form
            className="space-y-3"
            onSubmit={(ev) => {
              ev.preventDefault();
              const { nombre, objetivo, minutos, descripcion } = editando.datos;
              void guardar({ nombre: nombre.trim(), objetivo, minutos, descripcion }, editando.id);
            }}
          >
            <label className="block text-sm font-medium text-slate-700">
              Nombre
              <input required maxLength={100} value={editando.datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} className={campo} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium text-slate-700">
                Objetivo
                <select value={editando.datos.objetivo} onChange={(e) => cambiar({ objetivo: e.target.value as EjercicioObjetivo })} className={campo}>
                  {Object.entries(OBJETIVOS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Minutos
                <input type="number" required min={1} max={180} value={editando.datos.minutos || ''} onChange={(e) => cambiar({ minutos: Number(e.target.value) })} className={campo} />
              </label>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Cómo se hace
              <textarea rows={4} maxLength={2000} value={editando.datos.descripcion} onChange={(e) => cambiar({ descripcion: e.target.value })} className={campo} />
            </label>
            <button type="submit" disabled={ocupado || !editando.datos.nombre.trim()} className={`${BTN} bg-brand-600 text-white hover:bg-brand-700`}>Guardar</button>
          </form>
        </ModalBase>
      )}
    </section>
  );
};

export default SeccionEjercicios;
