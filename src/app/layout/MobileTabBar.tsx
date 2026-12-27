import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bars3Icon } from '@heroicons/react/24/outline';
import { useAuth } from '../providers/AuthContext';
import { usePendientesDelEquipo } from '../../shared/features/solicitudes/hooks/usePendientesDelEquipo';
import { usePermisos } from '../hooks/usePermisos';
import { destinosDe } from './navegacion';

/**
 * Barra inferior del celular, unificada con la de Overtime Public: sólo íconos (el nombre queda
 * para lectores de pantalla y como tooltip), cuatro destinos del día a día y «Más» con el resto.
 * Los pendientes se marcan con un punto en «Más»: viven arriba del dashboard, no son un destino.
 */
export default function MobileTabBar() {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { principales, secundarias } = destinosDe(usePermisos().puede);
  const pendientes = usePendientesDelEquipo();
  const [abierto, setAbierto] = useState(false);
  const masRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setAbierto(false), [pathname]);
  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false);
        masRef.current?.focus();
      }
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierto]);

  if (!isAuthenticated) return null;

  const masActivo = secundarias.some((l) => pathname.startsWith(l.to));

  return (
    <>
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="grid auto-cols-fr grid-flow-col">
          {principales.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                title={label}
                className={({ isActive }) => `flex items-center justify-center py-3 ${isActive ? 'text-brand-600' : 'text-slate-600'}`}
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
                <span className="sr-only">{label}</span>
              </NavLink>
            </li>
          ))}
          <li>
            <button
              ref={masRef}
              type="button"
              title="Más"
              onClick={() => setAbierto((v) => !v)}
              aria-expanded={abierto}
              aria-controls="menu-mas"
              className={`relative flex w-full items-center justify-center py-3 ${abierto || masActivo ? 'text-brand-600' : 'text-slate-600'}`}
            >
              <Bars3Icon className="h-6 w-6" aria-hidden="true" />
              <span className="sr-only">Más</span>
              {pendientes > 0 && (
                <span
                  aria-label={`${pendientes} solicitudes pendientes`}
                  className="absolute right-[calc(50%-14px)] top-2 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white"
                />
              )}
            </button>
          </li>
        </ul>
      </nav>

      {abierto && (
        <>
          {/* Fondo para cerrar tocando afuera; con teclado se cierra con Escape. */}
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => setAbierto(false)} />
          <div
            id="menu-mas"
            role="dialog"
            aria-modal="true"
            aria-label="Más secciones"
            className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl bg-white px-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] pt-2 shadow-2xl lg:hidden"
          >
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              {secundarias.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setAbierto(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-100'}`
                  }
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => {
                  setAbierto(false);
                  logout();
                  navigate('/login');
                }}
                className="mt-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
