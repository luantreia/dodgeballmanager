import { useEffect, useMemo, useState } from 'react';
import { fechaDePartido } from '../../../shared/utils/fechaPartido';
import PartidoCard from '../../../shared/components/PartidoCard/PartidoCard';
import EstadisticaCard from '../../../shared/components/EstadisticaCard/EstadisticaCard';
import { useEquipo } from '../../../app/providers/EquipoContext';
import { usePermisos } from '../../../app/hooks/usePermisos';
import { getPartidos } from '../../partidos/services/partidoService';
// Ranking reusable section
import { SeccionTop5estadisticasDirectas } from '../../estadisticas/components/sections/SeccionTop5estadisticasDirectas';
import type { Partido } from '../../../shared/utils/types/types';
import { formatNumber } from '../../../shared/utils/formatNumber';

import { getSolicitudesEdicion } from '../../../shared/features/solicitudes';
import PanelPendientes from '../../../shared/features/notificaciones/components/PanelPendientes';
import AvisoArbitraje from '../../arbitraje/AvisoArbitraje';
import ResultadosPorConfirmar from '../../partidos/components/ResultadosPorConfirmar';
import PedidosAfiliacion from '../../../shared/features/afiliaciones/PedidosAfiliacion';
import LigasPorEmpezar from '../components/LigasPorEmpezar';
import PrimerosPasos from '../components/PrimerosPasos';
import { getResumenOficialEquipo, type ResumenOficialEquipo } from '../../estadisticas/services/estadisticasService';


const DashboardPage = () => {
  const { equipoSeleccionado, loading: loadingEquipo } = useEquipo();
  const { esAdmin, puede } = usePermisos();
  const [proximosPartidos, setProximosPartidos] = useState<Partido[]>([]);
  const [notificacionesPendientes, setNotificacionesPendientes] = useState<number>(0);
  const [resumenEquipo, setResumenEquipo] = useState<ResumenOficialEquipo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const equipoId = equipoSeleccionado?.id;
    if (!equipoId) {
      setProximosPartidos([]);
      setNotificacionesPendientes(0);
      setResumenEquipo(null);
      return;
    }

    let isCancelled = false;

    const fetchData = async () => {
      try {
        setLoading(true);
        const [partidos, solicitudesResp, stats] = await Promise.all([
          // Incluye 'en_juego': un partido que ya arrancó sigue siendo el próximo del DT hasta
          // que se cierra, y filtrando sólo por 'programado' desaparecía del dashboard justo
          // cuando más lo necesita.
          getPartidos({ equipoId, estado: ['programado', 'en_juego', 'suspendido'] }),
          getSolicitudesEdicion({ estado: 'pendiente', scope: 'aprobables', limit: 1 }),
          // .catch: si el resumen falla no debe arrastrar al resto del Promise.all. Antes
          // un 404 acá dejaba el dashboard entero sin partidos ni notificaciones.
          getResumenOficialEquipo(equipoId).catch(() => null),
        ]);

        if (isCancelled) return;

        // Contra `fechaISO`, no contra `fecha`: `fecha` es sólo el día (`YYYY-MM-DD`) y el
        // navegador lo parsea como medianoche UTC, así que el partido de esta tarde daba
        // "anterior a ahora" y quedaba fuera de "próximos partidos" — justo el que importa.
        const instante = (partido: Partido) =>
          fechaDePartido(partido.fechaISO ?? `${partido.fecha}T${partido.hora ?? '00:00'}`)?.getTime() ?? NaN;

        // El corte de abajo es el arranque del día de hoy, no `ahora`: un partido que empezó
        // hace media hora todavía se está jugando y tiene que seguir a la vista.
        const inicioDeHoy = new Date();
        inicioDeHoy.setHours(0, 0, 0, 0);
        const desde = inicioDeHoy.getTime();
        const limiteSieteDias = Date.now() + 7 * 24 * 60 * 60 * 1000;
        const proximosSieteDias = partidos.filter((partido) => {
          const t = instante(partido);
          return !partido.fechaAConfirmar && Number.isFinite(t) && t >= desde && t <= limiteSieteDias;
        });

        const partidosOrdenados = [...proximosSieteDias]
          .sort((a, b) => instante(a) - instante(b))
          .slice(0, 5);
        setProximosPartidos(partidosOrdenados);
        // Las mismas que muestra el panel de abajo, del tipo que sean.
        setNotificacionesPendientes(solicitudesResp.total ?? 0);
        setResumenEquipo(stats);
        setError(null);
      } catch (err) {
        console.error(err);
        if (!isCancelled) {
          setError('No pudimos cargar el resumen del equipo. Intentá de nuevo.');
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isCancelled = true;
    };
  }, [equipoSeleccionado?.id]);

  

  // Vocabulario de dodgeball, y solo campos que el backend devuelve de verdad. Lo que
  // había antes —efectividad de victorias, puntos por partido, posición— no existe en
  // ninguna respuesta del backend y salía siempre vacío.
  const statsCards = useMemo(() => {
    if (!resumenEquipo || resumenEquipo.partidosJugados === 0) return [];
    const { throws, hits, catches } = resumenEquipo.totales;
    const efectividad = throws > 0 ? (hits / throws) * 100 : null;

    return [
      {
        titulo: 'Partidos con datos',
        valor: String(resumenEquipo.partidosJugados),
        descripcion: 'Con estadísticas oficiales cargadas.',
        tono: 'brand' as const,
      },
      {
        titulo: 'Efectividad',
        valor: efectividad !== null ? `${formatNumber(efectividad)}%` : '—',
        descripcion: `${hits} hits sobre ${throws} throws.`,
        tono: 'emerald' as const,
      },
      {
        titulo: 'Catches',
        valor: String(catches),
        descripcion: 'Atrapadas del equipo en total.',
        tono: 'amber' as const,
      },
    ];
  }, [resumenEquipo]);

  if (loadingEquipo) {
    return <p className="text-sm text-slate-500">Cargando equipos…</p>;
  }

  if (!equipoSeleccionado) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Seleccioná un equipo</h2>
        <p className="mt-2 text-sm text-slate-500">
          Elegí uno de tus equipos desde el selector superior para ver el tablero.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-slate-900">Hola, {equipoSeleccionado.nombre}</h1>
        <p className="text-sm text-slate-500">
          Lo que necesita tu atención hoy, y cómo viene el equipo.
        </p>
      </header>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      ) : null}

      {/*
        Las solicitudes pendientes van arriba de todo y sólo cuando las hay. Antes eran una
        tarjeta con un número y un enlace a otra página: una lista de aprobaciones que esperan una
        decisión no es un destino de navegación, es literalmente la respuesta a «qué necesita de
        mí». Y la misma información vivía en tres lugares —esta tarjeta, la campanita y la página
        de Notificaciones— sin que ninguno la resolviera.
      */}
      {esAdmin && notificacionesPendientes > 0 ? (
        <section className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-brand-800">
            Te esperan {notificacionesPendientes}{' '}
            {notificacionesPendientes === 1 ? 'solicitud' : 'solicitudes'}
          </h2>
          <div className="mt-3">
            <PanelPendientes />
          </div>
        </section>
      ) : null}

      {puede('lineup.manage') ? <ResultadosPorConfirmar equipoId={equipoSeleccionado.id} /> : null}
      {puede('lineup.manage') ? <AvisoArbitraje equipoId={equipoSeleccionado.id} /> : null}

      {esAdmin ? <PedidosAfiliacion tipo="equipo" entidadId={equipoSeleccionado.id} /> : null}

      {esAdmin ? <LigasPorEmpezar equipoId={equipoSeleccionado.id} /> : null}

      {esAdmin ? <PrimerosPasos equipoId={equipoSeleccionado.id} verificado={!!equipoSeleccionado.verificado} /> : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statsCards.map((card) => (
          <EstadisticaCard key={card.titulo} {...card} />
        ))}
      </section>

      {puede('stats.view_private') ? <SeccionTop5estadisticasDirectas equipoId={equipoSeleccionado.id} /> : null}

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <header className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Próximos partidos</h2>
            <span className="text-xs uppercase tracking-wide text-muted">Próximos 7 días</span>
          </header>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
              ))}
            </div>
          ) : proximosPartidos.length ? (
            <div className="space-y-4">
              {proximosPartidos.map((partido) => (
                <PartidoCard key={partido.id} partido={partido} />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-500">
              No hay partidos programados para los próximos días.
            </p>
          )}
        </div>

        
      </section>

      {/* Vista detallada de solicitudes removida: usar página de Notificaciones */}
    </div>
  );
};

export default DashboardPage;
