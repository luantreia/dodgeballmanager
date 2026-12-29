import { useEffect, useState } from 'react';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { editarEntrenamiento, type EntrenamientoResumen } from '../../entrenamientos/services/entrenamientoService';
import { listarEjercicios, OBJETIVOS, type Ejercicio } from '../services/estrategiaService';

type Props = { sesion: EntrenamientoResumen; puedeEditar: boolean; onCambio: () => void | Promise<void> };

/** Los ejercicios de una práctica, en orden y con su tiempo. Cada cambio se guarda solo. */
const PlanSesion = ({ sesion, puedeEditar, onCambio }: Props) => {
  const { addToast } = useToast();
  const [biblioteca, setBiblioteca] = useState<Ejercicio[]>([]);
  const [plan, setPlan] = useState(sesion.ejercicios ?? []);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let cancelado = false;
    listarEjercicios(sesion.equipo).then((e) => !cancelado && setBiblioteca(e)).catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [sesion.equipo]);

  const guardar = async (nuevo: typeof plan) => {
    const previo = plan;
    setPlan(nuevo);
    setOcupado(true);
    try {
      await editarEntrenamiento(sesion._id, { ejercicios: nuevo });
      await onCambio();
    } catch (e) {
      setPlan(previo);
      addToast({ type: 'error', title: 'No se guardó el plan', message: e instanceof Error ? e.message : 'Error inesperado' });
    } finally {
      setOcupado(false);
    }
  };

  const porId = new Map(biblioteca.map((e) => [e._id, e]));
  const total = plan.reduce((suma, p) => suma + p.minutos, 0);
  const disponibles = biblioteca.filter((e) => e.activo);
  if (!puedeEditar && plan.length === 0) return null;

  return (
    <section aria-label="Plan de la práctica">
      <h3 className="text-sm font-semibold text-slate-900">
        Plan de la práctica
        {total > 0 && (
          <span className={`font-normal ${total > sesion.duracionMinutos ? 'text-amber-800' : 'text-slate-500'}`}> · {total} de {sesion.duracionMinutos} min</span>
        )}
      </h3>
      <ol className="divide-y divide-slate-100">
        {plan.map((p, i) => {
          const nombre = porId.get(p.ejercicio)?.nombre ?? 'Ejercicio';
          return (
            <li key={`${p.ejercicio}-${i}`} className="flex items-center gap-2 py-1 text-sm">
              <span className="min-w-0 flex-1 text-slate-800">{i + 1}. {nombre} · {p.minutos} min</span>
              {puedeEditar && (
                <button type="button" disabled={ocupado} aria-label={`Quitar ${nombre} del plan`} onClick={() => void guardar(plan.filter((_, x) => x !== i))} className="min-h-[44px] px-2 text-sm font-medium text-rose-700">Quitar</button>
              )}
            </li>
          );
        })}
      </ol>
      {puedeEditar && (disponibles.length > 0 ? (
        <select
          aria-label="Agregar un ejercicio al plan"
          value=""
          disabled={ocupado}
          onChange={(e) => {
            const elegido = porId.get(e.target.value);
            if (elegido) void guardar([...plan, { ejercicio: elegido._id, minutos: elegido.minutos }]);
          }}
          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
        >
          <option value="">+ Agregar ejercicio…</option>
          {disponibles.map((e) => <option key={e._id} value={e._id}>{e.nombre} ({OBJETIVOS[e.objetivo]}, {e.minutos} min)</option>)}
        </select>
      ) : (
        <p className="text-xs text-slate-500">Cargá ejercicios en la pestaña Ejercicios para armar el plan.</p>
      ))}
    </section>
  );
};

export default PlanSesion;
