import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getJugadoresEquipo } from '../../jugadores/services/jugadorEquipoService';

type Props = {
  equipoId: string;
  /** El equipo queda verificado cuando una liga lo acepta. */
  verificado: boolean;
};

type Paso = { hecho: boolean; titulo: string; detalle: string; to: string; cta: string };

/**
 * Guía para un equipo recién creado. El dashboard de un equipo nuevo estaba vacío, sin decir
 * qué hacer primero. Se muestra mientras falte armar el plantel o entrar a una liga, y se va
 * sola cuando las dos cosas están hechas.
 */
const PrimerosPasos = ({ equipoId, verificado }: Props) => {
  const [cantidadJugadores, setCantidadJugadores] = useState<number | null>(null);

  useEffect(() => {
    let cancelado = false;
    getJugadoresEquipo({ equipoId })
      .then((jugadores) => {
        if (!cancelado) setCantidadJugadores(jugadores.filter((j) => j.rolEnEquipo !== 'entrenador').length);
      })
      .catch(() => {
        // Sin el conteo no sabemos si mostrar la guía: mejor no mostrar nada que mostrarla mal.
        if (!cancelado) setCantidadJugadores(null);
      });
    return () => {
      cancelado = true;
    };
  }, [equipoId]);

  if (cantidadJugadores === null) return null;
  const tienePlantel = cantidadJugadores > 0;
  if (tienePlantel && verificado) return null;

  const pasos: Paso[] = [
    {
      hecho: tienePlantel,
      titulo: 'Armá tu plantel',
      detalle: 'Agregá a tus jugadores y mandales el link para que reclamen su perfil.',
      to: '/equipo',
      cta: 'Ir al plantel',
    },
    {
      hecho: false,
      titulo: 'Convocá al primer entrenamiento',
      detalle: 'Cada jugador confirma desde su celular si va o no.',
      to: '/entrenamientos',
      cta: 'Ir a entrenamientos',
    },
    {
      hecho: verificado,
      titulo: 'Anotate en una liga',
      detalle: verificado
        ? 'Ya te aceptaron en una liga.'
        : 'Buscá la temporada y mandá el pedido. Entrás cuando la organización lo acepta.',
      to: '/partidos?pestana=competencias',
      cta: 'Buscar una liga',
    },
  ];

  return (
    <section aria-labelledby="primeros-pasos" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 id="primeros-pasos" className="text-lg font-semibold text-slate-900">Primeros pasos</h2>
      <ol className="mt-4 space-y-4">
        {pasos.map((paso, i) => (
          <li key={paso.titulo} className="flex gap-3">
            <span
              aria-hidden="true"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                paso.hecho ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {paso.hecho ? '✓' : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`font-semibold ${paso.hecho ? 'text-slate-500 line-through' : 'text-slate-900'}`}>
                {paso.titulo}
                {paso.hecho ? <span className="sr-only"> (hecho)</span> : null}
              </p>
              <p className="text-sm text-slate-600">{paso.detalle}</p>
              {!paso.hecho ? (
                <Link to={paso.to} className="mt-1 inline-block text-sm font-semibold text-brand-600 hover:text-brand-700">
                  {paso.cta} →
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default PrimerosPasos;
