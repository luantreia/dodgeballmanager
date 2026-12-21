import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvisos } from '../context/AvisosContext';
import type { Aviso } from '../services/avisosService';
import { usePendientesDelEquipo } from '../../../shared/features/solicitudes/hooks/usePendientesDelEquipo';

const formatoHora = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Campana de avisos en vivo (convocatorias, respuestas, solicitudes). Vive junto a la campana de
 * solicitudes en la barra superior, así que aparece en desktop y en móvil.
 *
 * Un aviso de la app `dt` se abre en esta app; uno de `manager` se muestra sin navegar, porque el
 * panel del jugador no existe dentro de dodgeballmanager.
 */
const CampanaAvisos = () => {
  const { avisos, noLeidas, marcarLeido, marcarTodos } = useAvisos();
  // Solicitudes pendientes del equipo: contador secundario, sin ícono propio. Las nuevas ya llegan
  // como aviso; este número cubre las que se crearon antes de que existieran los avisos.
  const pendientesSolicitudes = usePendientesDelEquipo();
  const navigate = useNavigate();
  const [abierta, setAbierta] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);

  // Cerrar con Escape o con un clic afuera.
  useEffect(() => {
    if (!abierta) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierta(false);
    };
    const alClicar = (e: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setAbierta(false);
    };
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('mousedown', alClicar);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.removeEventListener('mousedown', alClicar);
    };
  }, [abierta]);

  const abrirAviso = (aviso: Aviso) => {
    if (!aviso.leida) void marcarLeido(aviso._id);
    if (aviso.app === 'dt' && aviso.link.startsWith('/')) {
      setAbierta(false);
      navigate(aviso.link);
    }
  };

  const etiqueta =
    noLeidas === 0
      ? 'Avisos: no tenés avisos sin leer'
      : `Avisos: ${noLeidas} sin leer`;

  return (
    <div ref={contenedor} className="relative">
      <button
        type="button"
        onClick={() => setAbierta((v) => !v)}
        aria-label={etiqueta}
        aria-expanded={abierta}
        aria-haspopup="true"
        title={etiqueta}
        className="relative flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 transition [touch-action:manipulation] hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
      >
        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>
        {noLeidas > 0 && (
          <span
            aria-hidden
            className="absolute right-1 top-1 inline-flex min-w-[1.15rem] items-center justify-center rounded-full bg-brand-600 px-1 text-2xs font-bold leading-4 text-white"
          >
            {noLeidas > 99 ? '99+' : noLeidas}
          </span>
        )}
      </button>

      {/* Anuncia el cambio del número sin mover el foco: los avisos llegan en vivo. */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {noLeidas > 0 ? `${noLeidas} avisos sin leer` : ''}
      </span>

      {abierta && (
        <div
          role="dialog"
          aria-label="Avisos"
          className="absolute right-0 z-50 mt-2 w-[min(22rem,90vw)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Avisos</p>
            <button
              type="button"
              onClick={() => void marcarTodos()}
              disabled={noLeidas === 0}
              className="text-xs font-semibold text-brand-600 hover:text-brand-700 disabled:opacity-40"
            >
              Marcar todo como leído
            </button>
          </div>

          {avisos.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">No tenés avisos.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {avisos.map((aviso) => (
                <li key={aviso._id}>
                  <button
                    type="button"
                    onClick={() => abrirAviso(aviso)}
                    className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      aviso.leida ? '' : 'bg-brand-50/60'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{aviso.titulo}</span>
                      {!aviso.leida && <span className="sr-only">Sin leer.</span>}
                    </span>
                    <span className="text-sm text-slate-600">{aviso.mensaje}</span>
                    <span className="text-xs text-slate-400">{formatoHora(aviso.createdAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
            <p className="text-xs text-slate-500">
              {pendientesSolicitudes === 0
                ? 'Sin solicitudes pendientes'
                : `${pendientesSolicitudes} ${pendientesSolicitudes === 1 ? 'solicitud pendiente' : 'solicitudes pendientes'}`}
            </p>
            <button
              type="button"
              onClick={() => {
                setAbierta(false);
                navigate('/notificaciones');
              }}
              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              Ver todas las solicitudes
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CampanaAvisos;
