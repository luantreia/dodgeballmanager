import { useCallback, useEffect, useMemo, useState } from 'react';
import { useEquipo } from '../../../app/providers/EquipoContext';
import { usePermisos } from '../../../app/hooks/usePermisos';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import ConfirmModal from '../../../shared/components/ConfirmModal/ConfirmModal';
import { formatDateTime } from '../../../shared/utils/formatDate';
import {
  eliminarEntrenamiento,
  getResumenAsistencia,
  listarEntrenamientos,
  type EntrenamientoResumen,
  type ResumenJugador,
  recordarEntrenamiento,
} from '../services/entrenamientoService';
import ModalAsistencia from '../components/ModalAsistencia';
import { useAvisoNuevoListener } from '../../notificaciones/context/AvisosContext';
import PlanillaAsistencia from '../components/PlanillaAsistencia';
import SeccionJugadores from '../components/SeccionJugadores';
import SeccionEjercicios from '../../estrategia/components/SeccionEjercicios';
import SeccionTests from '../components/SeccionTests';
import SeccionCalendario from '../components/SeccionCalendario';
import { claseAsistencia, nombreDeTipo, porcentaje } from '../constantes';
import { Tabs, DataTable } from 'overtime-kit';

/**
 * Entrenamientos y asistencia.
 *
 * Es lo que convierte el panel en algo de uso semanal y no sólo de día de partido: hasta acá,
 * un DT abría la app cuando jugaba. La asistencia acumulada es además de los pocos datos que
 * explican el rendimiento sin que nadie tenga que cargar una sola estadística.
 */
const EntrenamientosPage = () => {
  const { equipoSeleccionado } = useEquipo();
  const { puede } = usePermisos();
  const puedeEditar = puede('trainings.manage');
  const esStaff = puede('players.view_private');
  const { addToast } = useToast();

  const [entrenamientos, setEntrenamientos] = useState<EntrenamientoResumen[]>([]);
  const [resumen, setResumen] = useState<{ totalEntrenamientos: number; jugadores: ResumenJugador[] } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [aEliminar, setAEliminar] = useState<EntrenamientoResumen | null>(null);

  /**
   * Pestañas y no una ruta nueva: el menú ya tiene ocho ítems y los tests son el complemento
   * del entrenamiento, no una sección aparte de la app. Además comparten el mismo plantel.
   */
  const [pestania, setPestania] = useState<'calendario' | 'sesiones' | 'jugadores' | 'ejercicios' | 'tests'>('calendario');
  /** Los tests son otra forma de evaluar al jugador: para el staff viven adentro de Jugadores. */
  const [vistaJugadores, setVistaJugadores] = useState<'fichas' | 'tests'>('fichas');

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

  // Lo que viene está en el calendario; acá se toma asistencia de hoy para atrás.
  const sesiones = useMemo(() => {
    const finDeHoy = new Date().setHours(23, 59, 59, 999);
    return entrenamientos.filter((e) => new Date(e.fecha).getTime() <= finDeHoy);
  }, [entrenamientos]);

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
          { id: 'calendario', label: 'Calendario' },
          { id: 'sesiones', label: 'Asistencia' },
          ...(esStaff ? [{ id: 'jugadores' as const, label: 'Jugadores' }, { id: 'ejercicios' as const, label: 'Ejercicios' }] : [{ id: 'tests' as const, label: 'Tests' }]),
        ]}
        // En el celular se reparten el ancho para que entren todas sin deslizar.
        className="[&>button]:min-h-[44px] [&>button]:flex-1 [&>button]:px-1 [&>button]:text-xs xs:[&>button]:text-sm sm:[&>button]:flex-none sm:[&>button]:px-4"
        value={pestania}
        onChange={setPestania}
      />

      {pestania === 'calendario' ? (
        <SeccionCalendario
          key={equipoSeleccionado.id}
          equipoId={equipoSeleccionado.id}
          puedeEditar={puedeEditar}
          entrenamientos={entrenamientos}
          cargando={cargando}
          onCambio={cargar}
          onAsistencia={setAbierto}
          onEliminar={setAEliminar}
        />
      ) : pestania === 'jugadores' && esStaff ? (
        <div className="space-y-4">
          <Tabs
            aria-label="Qué ver de los jugadores"
            variante="segmentado"
            fullWidth
            items={[{ id: 'fichas', label: 'Fichas' }, { id: 'tests', label: 'Tests físicos' }]}
            value={vistaJugadores}
            onChange={setVistaJugadores}
            className="sm:max-w-sm [&>button]:min-h-[44px]"
          />
          {vistaJugadores === 'fichas' ? (
            <SeccionJugadores key={equipoSeleccionado.id} equipoId={equipoSeleccionado.id} puedeEditar={puedeEditar} />
          ) : (
            <SeccionTests equipoId={equipoSeleccionado.id} puedeEditar={puedeEditar} />
          )}
        </div>
      ) : pestania === 'ejercicios' && esStaff ? (
        <SeccionEjercicios key={equipoSeleccionado.id} equipoId={equipoSeleccionado.id} puedeEditar={puedeEditar} />
      ) : pestania === 'tests' ? (
        <SeccionTests equipoId={equipoSeleccionado.id} puedeEditar={puedeEditar} />
      ) : (
      <>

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

      {esStaff && <PlanillaAsistencia equipoId={equipoSeleccionado.id} version={entrenamientos} />}

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">Sesiones</h2>

        {cargando ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : sesiones.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
            Todavía no pasó ningún entrenamiento. Los que vienen están en el calendario.
          </p>
        ) : (
          <ul className="space-y-2">
            {sesiones.map((e) => {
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
                      {nombreDeTipo(e.tipo)}
                      {e.estado === 'programado' ? ' · sin asistencia tomada' : ''}
                      {e.estado === 'cancelado' ? ' · cancelado' : ''}
                    </p>
                    {e.cierre?.bien ? <p className="text-xs text-slate-600">Bien: {e.cierre.bien}</p> : null}
                    {e.cierre?.mal ? <p className="text-xs text-slate-600">A mejorar: {e.cierre.mal}</p> : null}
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
                    className="min-h-[44px] shrink-0 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 [touch-action:manipulation]"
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
                      className="min-h-[44px] shrink-0 rounded-lg border border-brand-200 px-3 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 [touch-action:manipulation]"
                    >
                      Recordar
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setAEliminar(e)}
                    aria-label="Eliminar entrenamiento"
                    className="min-h-[44px] shrink-0 rounded-lg px-2 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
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
