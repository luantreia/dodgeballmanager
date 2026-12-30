import { useCallback, useEffect, useMemo, useState } from 'react';
import { fechaDePartido } from '../../../shared/utils/fechaPartido';
import { useSearchParams } from 'react-router-dom';
import PartidoCard from '../../../shared/components/PartidoCard/PartidoCard';
import BarraFiltros from '../../../shared/components/BarraFiltros/BarraFiltros';
import MenuAcciones from '../../../shared/components/MenuAcciones/MenuAcciones';
import EstadoVacio from '../../../shared/components/EstadoVacio/EstadoVacio';
import PartidoCalendar from '../../../shared/components/PartidoCalendar/PartidoCalendar';
import SeccionCompetencias from '../../competencias/components/SeccionCompetencias';
import { useEquipo } from '../../../app/providers/EquipoContext';
import { usePermisos } from '../../../app/hooks/usePermisos';
import { actualizarPartido, getPartido, getPartidos, getTemporadasByCompetencia, getFasesByTemporada } from '../services/partidoService';
import type { Partido } from '../../../shared/utils/types/types';
import { ModalPartidoAdmin, ModalSolicitudEditarPartido } from '../components';
import { useToken } from '../../../app/providers/AuthContext';
import { ModalCrearPartido } from '../components/modals/ModalCrearPartidoAmistoso';
import ModalAlineacionPartido from '../components/modals/ModalAlineacionPartido';
import ModalConvocatoria from '../components/modals/ModalConvocatoria';
import SeccionFormaciones from '../../estrategia/components/SeccionFormaciones';
import ModalInformacionPartido from '../components/modals/ModalInformacionPartido';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { AdjustmentsHorizontalIcon, Cog6ToothIcon, PlayIcon } from '@heroicons/react/24/outline';
import { getParticipaciones } from '../../competencias/services/equipoCompetenciaService';
import { Tabs } from 'overtime-kit';

type FiltroTipoPartido = 'todos' | 'competencia' | 'amistoso';

const PartidosPage = () => {
  const token = useToken();
  const { equipoSeleccionado } = useEquipo();
  const { puede } = usePermisos();
  const manejaFormacion = puede('lineup.manage');
  const cargaStats = puede('stats.capture');
  const esStaff = puede('players.view_private');
  const { addToast } = useToast();
  const [proximos, setProximos] = useState<Partido[]>([]);
  const [recientes, setRecientes] = useState<Partido[]>([]);
  const [pasadosSinCerrar, setPasadosSinCerrar] = useState<Partido[]>([]);
  const [searchParams] = useSearchParams();
  // El aviso de una respuesta trae directo a la convocatoria de ese partido.
  const convocatoriaEnLink = searchParams.get('convocatoria');
  const [convocatoriaId, setConvocatoriaId] = useState<string | null>(convocatoriaEnLink);
  useEffect(() => {
    if (convocatoriaEnLink) setConvocatoriaId(convocatoriaEnLink);
  }, [convocatoriaEnLink]);
  const [pestana, setPestana] = useState<'agenda' | 'competencias' | 'formaciones'>(
    searchParams.get('pestana') === 'competencias' ? 'competencias' : 'agenda',
  );
  const [vista, setVista] = useState<'lista' | 'calendario'>('lista');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipoPartido>('todos');
  const [filtroCompetencia, setFiltroCompetencia] = useState('');
  const [filtroTemporada, setFiltroTemporada] = useState('');
  const [filtroFase, setFiltroFase] = useState('');
  const [competencias, setCompetencias] = useState<Array<{ id: string; nombre: string }>>([]);
  const [temporadas, setTemporadas] = useState<Array<{ id: string; nombre: string }>>([]);
  const [fases, setFases] = useState<Array<{ id: string; nombre: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [showCrearModal, setShowCrearModal] = useState(false);
  const [modalAdminAbierto, setModalAdminAbierto] = useState(false);
  const [partidoAdminId, setPartidoAdminId] = useState<string | null>(null);
  const [alineacionModalAbierto, setAlineacionModalAbierto] = useState(false);
  const [partidoAlineacionId, setPartidoAlineacionId] = useState<string | null>(null);
  const [infoModalAbierto, setInfoModalAbierto] = useState(false);
  const [partidoInfoId, setPartidoInfoId] = useState<string | null>(null);
  const [solicitudModalAbierto, setSolicitudModalAbierto] = useState(false);
  const [partidoSolicitudId, setPartidoSolicitudId] = useState<string | null>(null);

  const hayFiltros =
    filtroTipo !== 'todos' || Boolean(filtroCompetencia || filtroTemporada || filtroFase);

  /**
   * El calendario no distingue próximos, recientes ni pendientes de cierre: esa separación es de
   * la lista, que ordena por «qué me toca ahora». En una grilla de días cada partido va en su
   * casilla y punto.
   */
  const todosLosPartidos = useMemo(
    () => [...proximos, ...recientes, ...pasadosSinCerrar],
    [proximos, recientes, pasadosSinCerrar],
  );

  const limpiarFiltros = useCallback(() => {
    setFiltroTipo('todos');
    setFiltroCompetencia('');
    setFiltroTemporada('');
    setFiltroFase('');
  }, []);

  /**
   * Lo que dice el chip cuando está cerrado. Sin esto, alguien deja un filtro puesto, lo olvida,
   * ve tres partidos y cree que se perdieron los demás.
   */
  const resumenFiltros = useMemo(() => {
    if (!hayFiltros) return 'Todos los partidos';
    if (filtroTipo === 'amistoso') return 'Sólo amistosos';

    const partes = [
      competencias.find((c) => c.id === filtroCompetencia)?.nombre,
      temporadas.find((t) => t.id === filtroTemporada)?.nombre,
      fases.find((f) => f.id === filtroFase)?.nombre,
    ].filter(Boolean);

    return partes.length > 0 ? partes.join(' · ') : 'Sólo competencia';
  }, [hayFiltros, filtroTipo, filtroCompetencia, filtroTemporada, filtroFase, competencias, temporadas, fases]);

  const refreshPartidos = useCallback(async () => {
    const equipoId = equipoSeleccionado?.id;
    if (!equipoId) return;
    try {
      setLoading(true);
      const partidos = await getPartidos({
        equipoId,
        tipo: filtroTipo,
        competenciaId: filtroCompetencia || undefined,
        temporadaId: filtroTemporada || undefined,
        faseId: filtroFase || undefined,
      });
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      const futuros: Partido[] = [];
      const pasados: Partido[] = [];
      const pasadosNoFinalizados: Partido[] = [];

      // `fechaISO` es el instante real; `fecha` es sólo el día local y `new Date('2026-09-05')`
      // se parsea como medianoche UTC, que en Argentina cae el día anterior a las 21:00. Sin
      // esto, los partidos nocturnos se clasificaban un día corrido.
      const instante = (partido: Partido) => {
        const valor = partido.fechaISO ?? (partido.fecha ? `${partido.fecha}T${partido.hora ?? '00:00'}` : null);
        return fechaDePartido(valor)?.getTime() ?? NaN;
      };

      partidos.forEach((partido) => {
        const t = instante(partido);

        if (Number.isNaN(t)) {
          futuros.push(partido);
          return;
        }

        const fechaComparacion = new Date(t);
        fechaComparacion.setHours(0, 0, 0, 0);

        // Lo que se jugó hoy ya no es próximo.
        if (partido.estado !== 'finalizado' && fechaComparacion.getTime() >= hoy.getTime()) {
          futuros.push(partido);
        } else {
          if (partido.estado === 'finalizado') {
            pasados.push(partido);
          } else {
            pasadosNoFinalizados.push(partido);
          }
        }
      });

      futuros.sort((a, b) => instante(a) - instante(b));
      pasados.sort((a, b) => instante(b) - instante(a));
      pasadosNoFinalizados.sort((a, b) => instante(b) - instante(a));

      setProximos(futuros);
      setRecientes(pasados);
      setPasadosSinCerrar(pasadosNoFinalizados);
    } catch (error) {
      console.error(error);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos cargar los partidos del equipo.' });
    } finally {
      setLoading(false);
    }
  }, [equipoSeleccionado?.id, addToast, filtroTipo, filtroCompetencia, filtroTemporada, filtroFase]);

  useEffect(() => {
    const equipoId = equipoSeleccionado?.id;
    if (!equipoId) {
      setProximos([]);
      setRecientes([]);
      setPasadosSinCerrar([]);
      return;
    }

    void refreshPartidos();
  }, [equipoSeleccionado?.id, refreshPartidos]);

  useEffect(() => {
    const equipoId = equipoSeleccionado?.id;
    if (!equipoId) {
      setCompetencias([]);
      return;
    }

    const cargar = async () => {
      try {
        const participaciones = await getParticipaciones({ equipoId });
        const mapa = new Map<string, { id: string; nombre: string }>();
        participaciones.forEach((item) => {
          if (item.competencia?.id) {
            mapa.set(item.competencia.id, { id: item.competencia.id, nombre: item.competencia.nombre });
          }
        });
        setCompetencias(Array.from(mapa.values()));
      } catch {
        setCompetencias([]);
      }
    };

    void cargar();
  }, [equipoSeleccionado?.id]);

  useEffect(() => {
    if (!filtroCompetencia) {
      setTemporadas([]);
      setFiltroTemporada('');
      return;
    }

    const cargar = async () => {
      try {
        const data = await getTemporadasByCompetencia(filtroCompetencia);
        setTemporadas(data.map((temp) => ({ id: temp._id, nombre: temp.nombre ?? 'Temporada' })));
      } catch {
        setTemporadas([]);
      }
    };

    setFiltroTemporada('');
    setFiltroFase('');
    void cargar();
  }, [filtroCompetencia]);

  useEffect(() => {
    if (!filtroTemporada) {
      setFases([]);
      setFiltroFase('');
      return;
    }

    const cargar = async () => {
      try {
        const data = await getFasesByTemporada(filtroTemporada);
        setFases(data.map((fase) => ({ id: fase._id, nombre: fase.nombre ?? 'Fase' })));
      } catch {
        setFases([]);
      }
    };

    setFiltroFase('');
    void cargar();
  }, [filtroTemporada]);

  const handleAbrirCrear = () => {
    setShowCrearModal(true);
  };

  const handleCerrarCrear = () => {
    setShowCrearModal(false);
  };

  const handleSeleccionar = async (partidoId: string) => {
    try {
      await getPartido(partidoId);
      setPartidoAdminId(partidoId);
      setModalAdminAbierto(true);
    } catch (error) {
      console.error(error);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos cargar el detalle del partido' });
    }
  };

  const handleAbrirAlineacion = (partidoId: string) => {
    setPartidoAlineacionId(partidoId);
    setAlineacionModalAbierto(true);
  };

  const handleCerrarAlineacion = () => {
    setAlineacionModalAbierto(false);
    setPartidoAlineacionId(null);
  };

  const handleAbrirInformacion = (partidoId: string) => {
    setPartidoInfoId(partidoId);
    setInfoModalAbierto(true);
  };

  const handleCerrarInformacion = () => {
    setInfoModalAbierto(false);
    setPartidoInfoId(null);
  };

  const handleAbrirSolicitud = (partidoId: string) => {
    setPartidoSolicitudId(partidoId);
    setSolicitudModalAbierto(true);
  };

  const handleCerrarSolicitud = () => {
    setSolicitudModalAbierto(false);
    setPartidoSolicitudId(null);
  };

  const esPartidoCompetencia = (partido: Partido) => Boolean(partido.competencia?.id);

  /**
   * Las acciones de una tarjeta: una primaria visible y el resto en «⋯».
   *
   * Antes cada tarjeta mostraba los cuatro botones —Datos, Solicitar edición, Alineación,
   * Gestionar— y con cinco partidos en pantalla eran veinte botones compitiendo entre sí. El
   * problema no era sólo el ruido: ninguno decía qué corresponde hacer ahora.
   *
   * Cuál es la primaria depende del estado del partido, así que la tarjeta pasa de listar lo
   * posible a sugerir lo que sigue. Antes de jugar un amistoso, la alineación; con el partido en
   * curso o terminado, la carga de estadísticas.
   */
  const handleReanudar = async (partidoId: string) => {
    try {
      await actualizarPartido(partidoId, { estado: 'en_juego' }, equipoSeleccionado?.id);
      addToast({ type: 'success', title: 'Partido reanudado', message: 'Volvió a estar en juego.' });
      await refreshPartidos();
    } catch (error) {
      console.error(error);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos reanudar el partido.' });
    }
  };

  const accionesDe =
    (partido: Partido) => {
      const esCompetencia = esPartidoCompetencia(partido);
      const estado = partido.estado ?? 'programado';
      const rival = partido.equipoVisitante?.nombre ?? partido.rival ?? 'el rival';

      // Quien no carga nada (ej. preparador físico) sólo mira los datos.
      if (!manejaFormacion && !cargaStats) {
        const clase =
          'min-h-[2.75rem] flex-1 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 transition [touch-action:manipulation] hover:bg-slate-50 sm:flex-none';
        return (
          <>
            <button type="button" onClick={() => handleAbrirInformacion(partido.id)} className={clase}>
              Datos del partido
            </button>
            {esStaff && (
              <button type="button" onClick={() => setConvocatoriaId(partido.id)} className={clase}>
                Convocatoria
              </button>
            )}
          </>
        );
      }

      const alineacionDisponible = !esCompetencia && manejaFormacion;
      const puedeReanudar = estado === 'suspendido' && !esCompetencia && manejaFormacion;
      const primariaEsAlineacion = estado === 'programado' && alineacionDisponible;

      const etiquetaGestionar =
        estado === 'en_juego'
          ? 'Cargar estadísticas'
          : estado === 'finalizado'
          ? 'Estadísticas'
          : 'Gestionar';

      const secundarias = [
        { label: 'Datos del partido', onSelect: () => handleAbrirInformacion(partido.id) },
        {
          label: 'Solicitar edición',
          onSelect: () => handleAbrirSolicitud(partido.id),
          tono: 'cuidado' as const,
        },
      ];

      // La alineación es de la capa partido: en competencia la carga el organizador, así que el
      // acceso vive dentro del modal y depende de los permisos reales sobre ese partido.
      if (alineacionDisponible) {
        secundarias.unshift(
          primariaEsAlineacion
            ? { label: etiquetaGestionar, onSelect: () => handleSeleccionar(partido.id) }
            : { label: 'Alineación', onSelect: () => handleAbrirAlineacion(partido.id) },
        );
      }

      if (esStaff) {
        secundarias.unshift({ label: 'Convocatoria', onSelect: () => setConvocatoriaId(partido.id) });
      }

      if (puedeReanudar) {
        secundarias.unshift({ label: etiquetaGestionar, onSelect: () => handleSeleccionar(partido.id) });
        return (
          <>
            <button
              type="button"
              onClick={() => handleReanudar(partido.id)}
              className="inline-flex min-h-[2.75rem] flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition [touch-action:manipulation] hover:bg-brand-700 sm:flex-none"
            >
              <PlayIcon className="h-4 w-4" />
              Reanudar
            </button>
            <MenuAcciones acciones={secundarias} etiqueta={`Más acciones del partido contra ${rival}`} />
          </>
        );
      }

      return (
        <>
          <button
            type="button"
            onClick={() =>
              primariaEsAlineacion
                ? handleAbrirAlineacion(partido.id)
                : handleSeleccionar(partido.id)
            }
            className="inline-flex min-h-[2.75rem] flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition [touch-action:manipulation] hover:bg-brand-700 sm:flex-none"
          >
            {primariaEsAlineacion ? (
              <AdjustmentsHorizontalIcon className="h-4 w-4" />
            ) : (
              <Cog6ToothIcon className="h-4 w-4" />
            )}
            {primariaEsAlineacion ? 'Alineación' : etiquetaGestionar}
          </button>

          <MenuAcciones acciones={secundarias} etiqueta={`Más acciones del partido contra ${rival}`} />
        </>
      );
  };

  // onSaved no-op: actualizará vista dentro del modal

  if (!equipoSeleccionado) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Seleccioná un equipo</h1>
        <p className="mt-2 text-sm text-slate-500">
          Elegí un equipo para revisar sus partidos programados.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/*
        Tres cosas distintas que antes vivían amontonadas en la misma fila. Cada una en su lugar:

        - «+ Amistoso» CREA algo, y las acciones de creación van con el título de la página.
        - Las pestañas NAVEGAN entre dos partes de esta pantalla.
        - El chip de filtros y el conmutador lista/calendario MOLDEAN la lista que está abajo, así
          que viven pegados a ella y sólo existen en la pestaña que tiene lista.

        Mezcladas, ninguna se leía: había que buscar la que uno quería entre cuatro controles de
        naturaleza distinta.
      */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Partidos</h1>
        {manejaFormacion ? (
        <button
          type="button"
          onClick={handleAbrirCrear}
          className="inline-flex min-h-[2.75rem] items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition [touch-action:manipulation] hover:bg-brand-700"
        >
          + Amistoso
        </button>
        ) : null}
      </header>

      <Tabs
        aria-label="Secciones de partidos"
        variante="segmentado"
        fullWidth
        items={[
          { id: 'agenda', label: 'Agenda' },
          { id: 'competencias', label: 'Competencias' },
          ...(esStaff ? [{ id: 'formaciones' as const, label: 'Formaciones' }] : []),
        ]}
        value={pestana}
        onChange={setPestana}
        className="[&>button]:min-h-[44px] [&>button]:px-1 [&>button]:text-xs xs:[&>button]:text-sm sm:[&>button]:px-4"
      />

      {pestana === 'competencias' && <SeccionCompetencias />}
      {pestana === 'formaciones' && esStaff && (
        <SeccionFormaciones key={equipoSeleccionado.id} equipoId={equipoSeleccionado.id} puedeEditar={manejaFormacion} />
      )}

      {pestana === 'agenda' && (
      <div className="space-y-4">
        {/*
          Los filtros van plegados detrás del chip. Antes eran cuatro `select` que en un teléfono
          se apilaban en ~280px antes del primer partido, y tres de los cuatro estaban
          deshabilitados salvo que el tipo fuera «competencia»: media pantalla de controles que en
          el caso más común no hacían nada.

          Los encadenados ya no se muestran deshabilitados, aparecen cuando corresponde. Un
          control deshabilitado obliga a descubrir por qué lo está; uno ausente no genera la
          pregunta.
        */}
        <BarraFiltros
          resumen={resumenFiltros}
          activo={hayFiltros}
          acciones={
            <>
              {/* Lista o calendario. La lista contesta «qué sigue» —está ordenada por cercanía y
                  separa lo que espera acción—; el calendario contesta «cómo viene el mes», que es
                  otra pregunta y hasta ahora no tenía dónde hacerse. Los dos filtran igual. */}
              <Tabs
                aria-label="Vista de partidos"
                variante="segmentado"
                size="sm"
                items={[{ id: 'lista', label: 'Lista' }, { id: 'calendario', label: 'Calendario' }]}
                value={vista}
                onChange={setVista}
              />

              {hayFiltros && (
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="min-h-[2.75rem] rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 transition [touch-action:manipulation] hover:border-slate-300 hover:text-slate-900"
                >
                  Limpiar
                </button>
              )}
            </>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Tipo
              <select
                value={filtroTipo}
                onChange={(event) => {
                  const next = event.target.value as FiltroTipoPartido;
                  setFiltroTipo(next);
                  if (next !== 'competencia') {
                    setFiltroCompetencia('');
                    setFiltroTemporada('');
                    setFiltroFase('');
                  }
                }}
                className="mt-1 block h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700"
              >
                <option value="todos">Todos</option>
                <option value="competencia">Competencia</option>
                <option value="amistoso">Amistosos</option>
              </select>
            </label>

            {filtroTipo === 'competencia' && (
              <label className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Competencia
                <select
                  value={filtroCompetencia}
                  onChange={(event) => setFiltroCompetencia(event.target.value)}
                  className="mt-1 block h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700"
                >
                  <option value="">Todas</option>
                  {competencias.map((competencia) => (
                    <option key={competencia.id} value={competencia.id}>
                      {competencia.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {filtroTipo === 'competencia' && filtroCompetencia && (
              <label className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Temporada
                <select
                  value={filtroTemporada}
                  onChange={(event) => setFiltroTemporada(event.target.value)}
                  className="mt-1 block h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700"
                >
                  <option value="">Todas</option>
                  {temporadas.map((temporada) => (
                    <option key={temporada.id} value={temporada.id}>
                      {temporada.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {filtroTipo === 'competencia' && filtroTemporada && (
              <label className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Fase
                <select
                  value={filtroFase}
                  onChange={(event) => setFiltroFase(event.target.value)}
                  className="mt-1 block h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700"
                >
                  <option value="">Todas</option>
                  {fases.map((fase) => (
                    <option key={fase.id} value={fase.id}>
                      {fase.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </BarraFiltros>

        {/*
          Los partidos jugados que nadie cerró van PRIMERO y sólo si existen. Estaban al final de
          la página, detrás de próximos y de resultados: es la única lista que pide una acción y
          era la última que se veía. Cuando no hay ninguno no ocupa nada — un cartel diciendo que
          no hay nada pendiente es ruido en el lugar más caro de la pantalla.
        */}
        {pasadosSinCerrar.length > 0 && !loading && (
          <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
            <h2 className="text-sm font-bold text-amber-900">
              Sin cerrar <span className="font-normal">{pasadosSinCerrar.length}</span>
            </h2>
            {pasadosSinCerrar.map((partido) => (
              <PartidoCard key={partido.id} partido={partido} actions={accionesDe(partido)} />
            ))}
          </section>
        )}
      </div>
      )}

      {modalAdminAbierto && partidoAdminId ? (
        <ModalPartidoAdmin
          partidoId={partidoAdminId}
          token={token ?? ''}
          onClose={() => {
            setModalAdminAbierto(false);
            setPartidoAdminId(null);
          }}
          onPartidoEliminado={() => {
            setModalAdminAbierto(false);
            setPartidoAdminId(null);
            void refreshPartidos();
          }}
          equipoId={equipoSeleccionado?.id}
        />
      ) : null}

      {convocatoriaId && esStaff ? (
        <ModalConvocatoria
          key={convocatoriaId}
          equipoId={equipoSeleccionado.id}
          partidoId={convocatoriaId}
          puedeEditar={manejaFormacion}
          onClose={() => setConvocatoriaId(null)}
        />
      ) : null}

      <ModalAlineacionPartido
        partidoId={partidoAlineacionId ?? ''}
        equipoId={equipoSeleccionado?.id}
        isOpen={alineacionModalAbierto && Boolean(partidoAlineacionId)}
        onClose={handleCerrarAlineacion}
        onSaved={() => {
          handleCerrarAlineacion();
        }}
      />

      <ModalInformacionPartido
        partidoId={partidoInfoId}
        isOpen={infoModalAbierto && Boolean(partidoInfoId)}
        onClose={handleCerrarInformacion}
        modoSoloLectura={
          partidoInfoId
            ? [...proximos, ...recientes, ...pasadosSinCerrar].some(
                (partido) => partido.id === partidoInfoId && esPartidoCompetencia(partido),
              )
            : false
        }
      />

      <ModalSolicitudEditarPartido
        isOpen={solicitudModalAbierto && Boolean(partidoSolicitudId)}
        partidoId={partidoSolicitudId ?? ''}
        esCompetencia={
          partidoSolicitudId
            ? [...proximos, ...recientes, ...pasadosSinCerrar].some(
                (partido) => partido.id === partidoSolicitudId && esPartidoCompetencia(partido),
              )
            : false
        }
        onClose={handleCerrarSolicitud}
      />


      {pestana === 'agenda' && vista === 'calendario' && (
        <PartidoCalendar
          partidos={todosLosPartidos}
          accionesFn={accionesDe}
          etiquetaFn={(p) => p.equipoVisitante?.nombre ?? p.rival ?? 'Rival'}
        />
      )}

      {pestana === 'agenda' && vista === 'lista' && (
      <>
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {/* El conteo reemplaza a la etiqueta «En agenda», que repetía el título con otras
              palabras y no decía nada que no se viera. */}
          <h2 className="text-base font-semibold text-slate-900">
            Próximos <span className="font-normal text-muted">{proximos.length}</span>
          </h2>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
              ))}
            </div>
          ) : proximos.length ? (
            <div className="space-y-4">
              {proximos.map((partido) => (
                <PartidoCard
                  key={partido.id}
                  partido={partido}
                  actions={accionesDe(partido)}
                />
              ))}
            </div>
          ) : (
            <EstadoVacio
              titulo={hayFiltros ? 'Ningún partido pendiente con estos filtros' : 'No tenés partidos en agenda'}
              descripcion={
                hayFiltros
                  ? 'Probá ampliar el filtro para ver el resto de la agenda.'
                  : 'Los partidos de competencia los carga la organización. Un amistoso lo agregás vos.'
              }
              accion={
                hayFiltros ? (
                  <button
                    type="button"
                    onClick={limpiarFiltros}
                    className="min-h-[2.75rem] rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition [touch-action:manipulation] hover:bg-slate-50"
                  >
                    Limpiar filtros
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleAbrirCrear}
                    className="min-h-[2.75rem] rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition [touch-action:manipulation] hover:bg-brand-700"
                  >
                    Agregar un amistoso
                  </button>
                )
              }
            />
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Resultados <span className="font-normal text-muted">{recientes.length}</span>
          </h2>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
              ))}
            </div>
          ) : recientes.length ? (
            <div className="space-y-4">
              {recientes.map((partido) => (
                <PartidoCard
                  key={partido.id}
                  partido={partido}
                  actions={accionesDe(partido)}
                />
              ))}
            </div>
          ) : (
            <EstadoVacio
              titulo="Todavía no hay partidos jugados"
              descripcion="Cuando se cierre el primero vas a poder cargar sus estadísticas y empezar a analizar."
            />
          )}
        </div>
      </section>
      </>
      )}
      
      <ModalCrearPartido
        isOpen={showCrearModal}
        equipoId={equipoSeleccionado?.id}
        onClose={handleCerrarCrear}
        onSuccess={refreshPartidos}
      />
    </div>
  );
};

export default PartidosPage;
