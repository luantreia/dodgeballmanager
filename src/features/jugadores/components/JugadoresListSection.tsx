import React, { useMemo, useState } from 'react';
import type { Jugador } from '../../../shared/utils/types/types';
import { formatDia } from '../../../shared/utils/formatDate';
import SolicitudModal from '../../../shared/components/SolicitudModal/SolicitudModal';

interface JugadoresListSectionProps {
  jugadores: Jugador[];
  equipoId: string;
  onVerContratosNoActivos?: () => void;
  onSolicitudSuccess?: () => void;
  /** Pedir un cambio en el contrato (lo aprueba quien administra). */
  puedeEditar: boolean;
}

/**
 * Un color y una etiqueta por vigencia. 'vigente' y 'vencido' son los dos que antes se
 * confundían en un solo "activo": un contrato vencido sigue estando aceptado, pero el jugador
 * ya no está en el equipo, y pintarlo de verde era decir lo contrario.
 */
const estadoColorMap: Record<Jugador['estado'], string> = {
  vigente: 'bg-emerald-100 text-emerald-700',
  vencido: 'bg-slate-200 text-slate-600',
  futuro: 'bg-sky-100 text-sky-700',
  pendiente: 'bg-amber-100 text-amber-700',
  baja: 'bg-rose-100 text-rose-700',
};

export const ETIQUETA_VIGENCIA: Record<Jugador['estado'], string> = {
  vigente: 'Vigente',
  vencido: 'Vencido',
  futuro: 'Aún no empieza',
  pendiente: 'Pendiente',
  baja: 'Dado de baja',
};

const JugadoresListSection: React.FC<JugadoresListSectionProps> = ({
  jugadores,
  equipoId,
  onVerContratosNoActivos,
  onSolicitudSuccess,
  puedeEditar,
}) => {
  const [editingContratoId, setEditingContratoId] = useState<string | null>(null);

  const jugadoresPorContrato = useMemo(() => {
    const map = new Map<string, Jugador>();
    jugadores.forEach((jugador) => {
      if (jugador.contratoId) {
        map.set(jugador.contratoId, jugador);
      }
    });
    return map;
  }, [jugadores]);

  const handleEditarJugador = (contratoId: string) => {
    const jugador = jugadoresPorContrato.get(contratoId);
    if (!jugador) return;
    setEditingContratoId(contratoId);
  };

  const handleCloseModal = () => {
    setEditingContratoId(null);
  };

  const handleModalSuccess = () => {
    handleCloseModal();
    onSolicitudSuccess?.();
  };

  const grupos = useMemo(
    () =>
      [
        { titulo: 'Jugadores', integrantes: jugadores.filter((j) => j.rolEnEquipo !== 'entrenador') },
        { titulo: 'Cuerpo técnico', integrantes: jugadores.filter((j) => j.rolEnEquipo === 'entrenador') },
      ].filter((g) => g.integrantes.length > 0),
    [jugadores]
  );

  const editingJugador = editingContratoId ? jugadoresPorContrato.get(editingContratoId) : null;

  return (
    <>
      <div className="space-y-6">
        <section>
          <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Plantel actual</h3>
              <p className="text-sm text-slate-500">
                {jugadores.length} con contrato vigente hoy
              </p>
            </div>
            {onVerContratosNoActivos ? (
              <button
                type="button"
                onClick={onVerContratosNoActivos}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              >
                Ver contratos vencidos y bajas
              </button>
            ) : null}
          </header>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Nombre</th>
                  <th className="px-6 py-3">Rol</th>
                  <th className="px-6 py-3">Número</th>
                  <th className="px-6 py-3">Estado</th>
                  <th className="px-6 py-3">Contrato</th>
                  {puedeEditar ? <th className="px-6 py-3 text-right">Acciones</th> : null}
                </tr>
              </thead>
              {grupos.map(({ titulo, integrantes }) => (
                <tbody key={titulo} className="divide-y divide-slate-100 bg-white text-sm text-slate-700">
                  <tr className="bg-slate-50">
                    <th scope="rowgroup" colSpan={puedeEditar ? 6 : 5} className="px-6 py-2 text-left text-xs font-semibold text-slate-600">
                      {titulo} ({integrantes.length})
                    </th>
                  </tr>
                  {integrantes.map((jugador) => (
                    <tr key={jugador.contratoId ?? jugador.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-4 font-medium text-slate-900">{jugador.nombre}{jugador.tag && <span className="ml-2 text-xs font-normal text-slate-500">@{jugador.tag}</span>}</td>
                      <td className="px-6 py-4 text-slate-600">{jugador.rolEnEquipo ?? jugador.posicion}</td>
                      <td className="px-6 py-4">#{jugador.numeroCamiseta ?? '—'}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${estadoColorMap[jugador.estado]}`}>
                          {ETIQUETA_VIGENCIA[jugador.estado]}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col text-xs text-slate-500">
                          <span>Inicio: {formatDia(jugador.fechaInicio)}</span>
                          <span>Fin: {formatDia(jugador.fechaFin)}</span>
                        </div>
                      </td>
                      {puedeEditar ? (
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => jugador.contratoId && handleEditarJugador(jugador.contratoId)}
                          disabled={!jugador.contratoId}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Editar
                        </button>
                      </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
            </div>
          </div>
          {jugadores.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
              Ningún jugador tiene contrato vigente hoy. Si cargaste jugadores, revisá que sus contratos no estén vencidos.
            </p>
          ) : null}
        </section>
      </div>

      {/* Modal para editar contrato */}
      {editingJugador ? (
        <SolicitudModal
          isOpen={!!editingContratoId}
          contexto={{ contexto: 'equipo', entidadId: editingContratoId! }}
          onClose={handleCloseModal}
          onSuccess={handleModalSuccess}
          prefillTipo={'jugador-equipo-editar'}
          prefillDatos={{
            contratoId: editingContratoId!,
            jugadorId: editingJugador.id,
            jugadorNombre: editingJugador.nombre,
            jugadorAlias: (editingJugador as any).alias,
            equipoId,
            equipoNombre: (editingJugador as any).equipoNombre,
            rol: editingJugador.rol ?? editingJugador.rolEnEquipo ?? 'jugador',
            numeroCamiseta: editingJugador.numeroCamiseta ?? undefined,
            fechaInicio: editingJugador.fechaInicio ? editingJugador.fechaInicio.slice(0, 10) : undefined,
            fechaFin: editingJugador.fechaFin ? editingJugador.fechaFin.slice(0, 10) : undefined,
            estado: editingJugador.estado ?? 'activo',
            foto: (editingJugador as any).foto,
          }}
        />
      ) : null}
    </>
  );
};

export default JugadoresListSection;
