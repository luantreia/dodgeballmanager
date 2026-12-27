import { useCallback, useEffect, useState } from 'react';
import { useEquipo } from '../../../app/providers/EquipoContext';
import { usePermisos } from '../../../app/hooks/usePermisos';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import ConfirmModal from '../../../shared/components/ConfirmModal/ConfirmModal';
import {
  formatDateTime,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from '../../../shared/utils/formatDate';
import {
  crearEntrenamiento,
  eliminarEntrenamiento,
  getResumenAsistencia,
  listarEntrenamientos,
  type EntrenamientoResumen,
  type EntrenamientoTipo,
  type ResumenJugador,
  recordarEntrenamiento,
} from '../services/entrenamientoService';
import ModalAsistencia from '../components/ModalAsistencia';
import { useAvisoNuevoListener } from '../../notificaciones/context/AvisosContext';
import SeccionTests from '../components/SeccionTests';
import { Tabs, DataTable } from 'overtime-kit';

const TIPOS: Array<{ valor: EntrenamientoTipo; label: string }> = [
  { valor: 'general', label: 'General' },
  { valor: 'fisico', label: 'Físico' },
  { valor: 'tactico', label: 'Táctico' },
  { valor: 'tecnico', label: 'Técnico' },
  { valor: 'amistoso_interno', label: 'Amistoso interno' },
  { valor: 'otro', label: 'Otro' },
];

const porcentaje = (valor: number | null) => (valor === null ? '—' : `${Math.round(valor * 100)}%`);

/** Semáforo del porcentaje de asistencia. Un número suelto no dice si está bien o mal. */
const claseAsistencia = (valor: number | null): string => {
  if (valor === null) return 'text-muted';
  if (valor >= 0.85) return 'text-emerald-700';
  if (valor >= 0.6) return 'text-amber-700';
  return 'text-rose-700';
};

/**
 * Entrenamientos y asistencia.
 *
 * Es lo que convierte el panel en algo de uso semanal y no sólo de día de partido: hasta acá,
 * un DT abría la app cuando jugaba. La asistencia acumulada es además de los pocos datos que
 * explican el rendimiento sin que nadie tenga que cargar una sola estadística.
 */
const EntrenamientosPage = () => {
  const { equipoSeleccionado } = useEquipo();
  const puedeEditar = usePermisos().puede('trainings.manage');
  const { addToast } = useToast();

  const [entrenamientos, setEntrenamientos] = useState<EntrenamientoResumen[]>([]);
  const [resumen, setResumen] = useState<{ totalEntrenamientos: number; jugadores: ResumenJugador[] } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [creando, setCreando] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [aEliminar, setAEliminar] = useState<EntrenamientoResumen | null>(null);

  /**
   * Pestañas y no una ruta nueva: el menú ya tiene ocho ítems y los tests son el complemento
   * del entrenamiento, no una sección aparte de la app. Además comparten el mismo plantel.
   */
  const [pestania, setPestania] = useState<'sesiones' | 'tests'>('sesiones');

  const [fecha, setFecha] = useState(() => toDatetimeLocalValue(new Date().toISOString()));
  const [lugar, setLugar] = useState('');
  const [tipo, setTipo] = useState<EntrenamientoTipo>('general');

  const equipoId = equipoSeleccionado?.id;

  const cargar = useCallback(async () => {

    if (!equipoId) return;
    setCargando(true);
    try {
      // El resumen no debe tumbar la lista si falla: son dos preguntas distintas.
      const [lista, res] = await Promise.all([
        listarEntrenamientos(equipoId),
        getResumenAsistencia(equipoId).catch(() => null),
      ]);
      setEntrenamientos(lista);
      setResumen(res);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'No pudimos cargar los entrenamientos',
        message: error instanceof Error ? error.message : 'Error inesperado',
      });
    } finally {
      setCargando(false);
    }
  }, [equipoId, addToast]);

  // Convocatorias, cambios y respuestas nuevas llegan en vivo: refrescamos la lista.
  useAvisoNuevoListener((aviso) => {
    if (aviso.tipo.startsWith('entrenamiento-')) void cargar();
  });

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const crear = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (!equipoId) return;
    const iso = fromDatetimeLocalValue(fecha);
    if (!iso) {
      addToast({ type: 'error', title: 'Fecha inválida', message: 'Revisá la fecha del entrenamiento.' });
      return;
    }

    setCreando(true);
    try {
      const creado = await crearEntrenamiento({ equipo: equipoId, fecha: iso, lugar, tipo });
      setLugar('');
      await cargar();
      addToast(
        creado.aviso
          ? { type: 'info', title: 'Entrenamiento creado', message: creado.aviso }
          : {
              type: 'success',
              title: 'Entrenamiento creado',
              // La cantidad, no "todo el plantel": se convoca a quienes tenían contrato vigente
              // ESA fecha, que puede no ser el plantel completo de hoy.
              message: `Se convocó a ${creado.convocados} jugador${creado.convocados === 1 ? '' : 'es'} con contrato vigente. Marcá las excepciones al tomar asistencia.`,
            },
      );
    } catch (error) {
      addToast({
        type: 'error',
        title: 'No pudimos crear el entrenamiento',
        message: error instanceof Error ? error.message : 'Error inesperado',
      });
    } finally {
      setCreando(false);
    }
  };

  const borrar = async (id: string) => {
    try {
      await eliminarEntrenamiento(id);
      await cargar();
      addToast({ type: 'success', title: 'Entrenamiento eliminado', message: 'Se borró junto con su asistencia.' });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'No pudimos eliminarlo',
        message: error instanceof Error ? error.message : 'Error inesperado',
      });
    }
  };

  if (!equipoSeleccionado) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Seleccioná un equipo</h1>
        <p className="mt-2 text-sm text-slate-500">Elegí un equipo para gestionar sus entrenamientos.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-slate-900">Entrenamientos</h1>
        <p className="text-sm text-slate-500">
          Citá al plantel, tomá asistencia y evaluá cómo evolucionan.
        </p>
      </header>

      <Tabs
        aria-label="Secciones de entrenamientos"
        variante="subrayado"
        items={[
          { id: 'sesiones', label: 'Sesiones y asistencia' },
          { id: 'tests', label: 'Tests' },
        ]}
        value={pestania}
        onChange={setPestania}
      />

      {pestania === 'tests' ? (
        <SeccionTests equipoId={equipoSeleccionado.id} puedeEditar={puedeEditar} />
      ) : (
      <>

      {puedeEditar && (
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-slate-900">Nuevo entrenamiento</h2>
        <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={crear}>
          <label className="text-xs font-medium text-slate-600">
            Cuándo
            <input
              type="datetime-local"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Dónde
            <input
              type="text"
              value={lugar}
              onChange={(e) => setLugar(e.target.value)}
              placeholder="Gimnasio, club…"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Tipo
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as EntrenamientoTipo)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {TIPOS.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={creando}
            className="self-end rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
          >
            {creando ? 'Creando…' : 'Crear y convocar'}
          </button>
        </form>
      </section>
      )}

      {resumen && resumen.jugadores.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <header className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">Asistencia del plantel</h2>
            <p className="text-xs text-slate-500">
              Sobre {resumen.totalEntrenamientos} entrenamiento
              {resumen.totalEntrenamientos === 1 ? '' : 's'} realizado
              {resumen.totalEntrenamientos === 1 ? '' : 's'}. Los justificados no cuentan como falta.
            </p>
          </header>
          <DataTable
            caption="Asistencia por jugador"
            data={resumen.jugadores}
            rowKey={(j) => j.jugadorId}
            empty="Todavía no hay asistencia registrada."
            pageSize={0}
            columns={[
              { id: 'jugador', header: 'Jugador', sortValue: (j) => j.jugador, cell: (j) => <span className="text-slate-800">{j.jugador}</span> },
              { id: 'presente', header: 'Presente', align: 'right', sortValue: (j) => j.presente, cell: (j) => j.presente },
              { id: 'tarde', header: 'Tarde', align: 'right', sortValue: (j) => j.tarde, cell: (j) => j.tarde },
              { id: 'ausente', header: 'Ausente', align: 'right', sortValue: (j) => j.ausente, cell: (j) => j.ausente },
              { id: 'justificado', header: 'Justif.', align: 'right', sortValue: (j) => j.justificado, cell: (j) => <span className="text-muted">{j.justificado}</span> },
              {
                id: 'porcentaje',
                header: '%',
                align: 'right',
                sortValue: (j) => j.porcentaje,
                cell: (j) => <span className={`font-bold ${claseAsistencia(j.porcentaje)}`}>{porcentaje(j.porcentaje)}</span>,
              },
            ]}
          />
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">Sesiones</h2>

        {cargando ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : entrenamientos.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
            Todavía no cargaste ningún entrenamiento.
          </p>
        ) : (
          <ul className="space-y-2">
            {entrenamientos.map((e) => {
              const presentes = e.asistencia.presente + e.asistencia.tarde;
              const total =
                presentes + e.asistencia.ausente + e.asistencia.justificado + e.asistencia.convocado;
              return (
                <li
                  key={e._id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900">
                      {formatDateTime(e.fecha)}
                      {e.lugar ? <span className="font-normal text-slate-500"> · {e.lugar}</span> : null}
                    </p>
                    <p className="text-xs text-slate-500">
                      {TIPOS.find((t) => t.valor === e.tipo)?.label ?? e.tipo}
                      {e.estado === 'programado' ? ' · sin asistencia tomada' : ''}
                      {e.estado === 'cancelado' ? ' · cancelado' : ''}
                    </p>
                    {e.estado === 'programado' && e.respuestas && (e.respuestas.voy > 0 || e.respuestas.no_voy > 0) ? (
                      <p className="text-xs font-medium text-slate-600">
                        <span className="text-emerald-700">{e.respuestas.voy} van</span>
                        {' · '}
                        <span className="text-red-700">{e.respuestas.no_voy} no van</span>
                        {' · '}
                        {Math.max(0, total - e.respuestas.voy - e.respuestas.no_voy)} sin responder
                      </p>
                    ) : null}
                  </div>

                  <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-700">
                    {presentes}/{total}
                  </span>

                  {puedeEditar && (
                  <>
                  <button
                    type="button"
                    onClick={() => setAbierto(e._id)}
                    className="shrink-0 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 [touch-action:manipulation]"
                  >
                    {e.estado === 'programado' ? 'Tomar asistencia' : 'Ver / editar'}
                  </button>

                  {e.estado === 'programado' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const r = await recordarEntrenamiento(e._id);
                          addToast({
                            type: 'success',
                            title: 'Recordatorio enviado',
                            message: r.enviados > 0 ? `Avisamos a ${r.enviados} jugador(es) que no respondieron.` : 'Todos ya respondieron.',
                          });
                        } catch (err) {
                          addToast({
                            type: 'error',
                            title: 'No se pudo enviar',
                            message: err instanceof Error ? err.message : 'Probá de nuevo en un momento.',
                          });
                        }
                      }}
                      className="shrink-0 rounded-lg border border-brand-200 px-3 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 [touch-action:manipulation]"
                    >
                      Recordar
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setAEliminar(e)}
                    aria-label="Eliminar entrenamiento"
                    className="shrink-0 rounded-lg px-2 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                  >
                    Eliminar
                  </button>
                  </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      </>
      )}

      {abierto && (
        <ModalAsistencia
          entrenamientoId={abierto}
          onClose={() => setAbierto(null)}
          onGuardado={cargar}
        />
      )}

      <ConfirmModal
        isOpen={aEliminar !== null}
        variant="danger"
        title="Eliminar el entrenamiento"
        message={
          aEliminar
            ? `Se borra la sesión del ${formatDateTime(aEliminar.fecha)} y toda su asistencia. No se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        onCancel={() => setAEliminar(null)}
        onConfirm={async () => {
          const id = aEliminar?._id;
          setAEliminar(null);
          if (id) await borrar(id);
        }}
      />
    </div>
  );
};

export default EntrenamientosPage;
