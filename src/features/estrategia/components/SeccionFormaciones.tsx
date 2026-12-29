import { useCallback, useEffect, useState } from 'react';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import ConfirmModal from '../../../shared/components/ConfirmModal/ConfirmModal';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { ETIQUETAS, getSeguimiento, type JugadorSeguimiento } from '../../entrenamientos/services/seguimientoService';
import { eliminarFormacion, guardarFormacion, listarFormaciones, type DatosFormacion, type Formacion } from '../services/estrategiaService';

type Props = { equipoId: string; puedeEditar: boolean };

const EN_CANCHA = 6;
const BTN = 'min-h-[44px] rounded-lg px-4 text-sm font-semibold disabled:opacity-50';
const campo = 'mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal';

/** Grupos de seis con nombre y cómo les fue juntos. */
const SeccionFormaciones = ({ equipoId, puedeEditar }: Props) => {
  const { addToast } = useToast();
  const [formaciones, setFormaciones] = useState<Formacion[] | null>(null);
  const [plantel, setPlantel] = useState<JugadorSeguimiento[]>([]);
  const [editando, setEditando] = useState<{ id?: string; datos: DatosFormacion } | null>(null);
  const [aBorrar, setABorrar] = useState<Formacion | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const fallo = useCallback(
    (e: unknown) => addToast({ type: 'error', title: 'No se pudo', message: e instanceof Error ? e.message : 'Error inesperado' }),
    [addToast],
  );
  const cargar = useCallback(async () => {
    try {
      const [f, p] = await Promise.all([listarFormaciones(equipoId), getSeguimiento(equipoId)]);
      setFormaciones(f);
      setPlantel(p);
    } catch (e) {
      setFormaciones((prev) => prev ?? []);
      fallo(e);
    }
  }, [equipoId, fallo]);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  const hacer = async (tarea: () => Promise<unknown>) => {
    setOcupado(true);
    try {
      await tarea();
      setEditando(null);
      await cargar();
    } catch (e) {
      fallo(e);
    } finally {
      setOcupado(false);
    }
  };

  const cambiar = (cambio: Partial<DatosFormacion>) => setEditando((prev) => prev && { ...prev, datos: { ...prev.datos, ...cambio } });
  const elegidos = editando?.datos.jugadores ?? [];
  const abrir = (f: Formacion) => {
    // Quien ya no está en el plantel se cae al editar: hay que elegir a otro.
    const vigentes = new Set(plantel.map((j) => j.jugadorId));
    setEditando({ id: f._id, datos: { nombre: f.nombre, notas: f.notas, jugadores: f.jugadores.map((j) => j.jugadorId).filter((id) => vigentes.has(id)) } });
  };

  return (
    <section aria-label="Formaciones" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Sólo las ve el staff.</p>
        {puedeEditar && (
          <button type="button" onClick={() => setEditando({ datos: { nombre: '', notas: '', jugadores: [] } })} className={`${BTN} bg-brand-600 text-white hover:bg-brand-700`}>+ Formación</button>
        )}
      </div>

      {!formaciones ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : formaciones.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">Guardá tus grupos de seis, por ejemplo «Apertura agresiva».</p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {formaciones.map((f) => (
            <li key={f._id} className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="font-medium text-slate-900">{f.nombre}</p>
              <p className="text-sm text-slate-600">{f.jugadores.map((j) => j.jugador).join(', ')}</p>
              <p className="mt-1 text-xs text-slate-500">
                {f.historial.sets > 0
                  ? `Ganó ${f.historial.ganados} de ${f.historial.sets} sets juntos (${Math.round((f.historial.ganados / f.historial.sets) * 100)}%)`
                  : 'Sin sets con estadísticas cargadas para los seis juntos'}
              </p>
              {f.notas && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{f.notas}</p>}
              {puedeEditar && (
                <div className="mt-1 flex gap-2">
                  <button type="button" onClick={() => abrir(f)} aria-label={`Editar ${f.nombre}`} className="min-h-[44px] text-sm font-medium text-brand-700">Editar</button>
                  <button type="button" onClick={() => setABorrar(f)} aria-label={`Eliminar ${f.nombre}`} className="min-h-[44px] px-2 text-sm font-medium text-rose-700">Eliminar</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editando && (
        <ModalBase isOpen onClose={() => setEditando(null)} size="md" title={editando.id ? 'Editar formación' : 'Nueva formación'}>
          <form
            className="space-y-3"
            onSubmit={(ev) => {
              ev.preventDefault();
              void hacer(() => guardarFormacion(equipoId, { ...editando.datos, nombre: editando.datos.nombre.trim() }, editando.id));
            }}
          >
            <label className="block text-sm font-medium text-slate-700">
              Nombre
              <input required maxLength={80} value={editando.datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} className={campo} />
            </label>
            <fieldset>
              <legend className="text-sm font-medium text-slate-700">Jugadores ({elegidos.length} de {EN_CANCHA})</legend>
              <div className="mt-1 max-h-72 overflow-y-auto">
                {plantel.map((j) => {
                  const esta = elegidos.includes(j.jugadorId);
                  return (
                    <label key={j.jugadorId} className="flex min-h-[44px] items-center gap-2 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        checked={esta}
                        disabled={!esta && elegidos.length >= EN_CANCHA}
                        onChange={() => cambiar({ jugadores: esta ? elegidos.filter((x) => x !== j.jugadorId) : [...elegidos, j.jugadorId] })}
                      />
                      <span>
                        {j.jugador}
                        {j.etiquetas.length > 0 && <span className="text-xs text-slate-500"> · {j.etiquetas.map((e) => ETIQUETAS[e]).join(', ')}</span>}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <label className="block text-sm font-medium text-slate-700">
              Notas
              <textarea rows={2} maxLength={500} value={editando.datos.notas} onChange={(e) => cambiar({ notas: e.target.value })} className={campo} />
            </label>
            <button type="submit" disabled={ocupado || elegidos.length !== EN_CANCHA || !editando.datos.nombre.trim()} className={`${BTN} bg-brand-600 text-white hover:bg-brand-700`}>Guardar</button>
          </form>
        </ModalBase>
      )}

      <ConfirmModal
        isOpen={aBorrar !== null}
        variant="danger"
        title="Eliminar la formación"
        message={aBorrar ? `Se borra «${aBorrar.nombre}». Las estadísticas de los jugadores no cambian.` : ''}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        onCancel={() => setABorrar(null)}
        onConfirm={async () => {
          const id = aBorrar?._id;
          setABorrar(null);
          if (id) await hacer(() => eliminarFormacion(id));
        }}
      />
    </section>
  );
};

export default SeccionFormaciones;
