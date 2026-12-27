import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bars3Icon } from '@heroicons/react/24/outline';
import { useAuth } from '../providers/AuthContext';
import TeamSelector from '../../features/equipo/components/TeamSelector';
import CampanaAvisos from '../../features/notificaciones/components/CampanaAvisos';
import { usePermisos } from '../hooks/usePermisos';
import { destinosDe } from './navegacion';

/**
 * Barra superior, unificada con la de Overtime Public: marca a la izquierda y, a la derecha, los
 * destinos como íconos del mismo ancho (mismo peso) + «Más» desplegable con el resto y la cuenta.
 * En celular los destinos van en la barra inferior (MobileTabBar); acá quedan visibles el selector
 * de equipo y la campanita, que son contexto y aviso, no navegación.
 */
export default function Navbar() {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { principales, secundarias } = destinosDe(usePermisos().puede);
  const [masAbierto, setMasAbierto] = useState(false);
  const masRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMasAbierto(false), [pathname]);
  useEffect(() => {
    const alClickear = (e: MouseEvent) => {
      if (masRef.current && !masRef.current.contains(e.target as Node)) setMasAbierto(false);
    };
    document.addEventListener('mousedown', alClickear);
    return () => document.removeEventListener('mousedown', alClickear);
  }, []);

  const masActivo = secundarias.some((l) => pathname.startsWith(l.to));

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/70 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6 sm:py-3">
        <NavLink to="/dashboard" className="flex shrink-0 items-center gap-3 transition-opacity hover:opacity-90">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-500 text-sm font-bold text-white shadow shadow-brand-500/40 sm:h-10 sm:w-10 sm:text-base">
            DT
          </span>
          <div className="hidden leading-tight sm:block">
            <p className="text-sm font-semibold text-slate-900">Overtime DT</p>
            <p className="text-xs text-muted">Panel de entrenadores</p>
          </div>
        </NavLink>

        <div className="flex flex-1 items-center justify-end gap-2">
          {/* Selector de equipo y campanita: contexto de todo lo demás, visibles en todos los anchos. */}
          <TeamSelector />
          {isAuthenticated ? <CampanaAvisos /> : null}

          {isAuthenticated ? (
            <nav aria-label="Navegación" className="hidden items-center gap-2 text-sm font-medium text-slate-600 lg:flex">
              {principales.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  title={label}
                  className={({ isActive }) =>
                    `flex w-14 items-center justify-center rounded-lg py-2 transition-colors ${isActive ? 'bg-brand-100 text-brand-700' : 'hover:bg-slate-100'}`
                  }
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                  <span className="sr-only">{label}</span>
                </NavLink>
              ))}

              <div className="relative" ref={masRef}>
                <button
                  type="button"
                  title="Más"
                  onClick={() => setMasAbierto((v) => !v)}
                  aria-expanded={masAbierto}
                  className={`flex w-14 items-center justify-center rounded-lg py-2 transition-colors ${
                    masActivo || masAbierto ? 'bg-brand-100 text-brand-700' : 'hover:bg-slate-100'
                  }`}
                >
                  <Bars3Icon className="h-6 w-6" aria-hidden="true" />
                  <span className="sr-only">Más</span>
                </button>
                {masAbierto && (
                  <div className="absolute right-0 top-full z-50 mt-1 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                    {secundarias.map(({ to, label, Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-4 py-2 text-sm transition-colors ${isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`
                        }
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                        {label}
                      </NavLink>
                    ))}
                    <div className="mt-1 border-t border-slate-100 px-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          navigate('/login');
                        }}
                        className="w-full rounded-lg px-2 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cerrar sesión
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </nav>
          ) : (
            <NavLink to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-brand-600 transition hover:text-brand-700">
              Iniciar sesión
            </NavLink>
          )}
        </div>
      </div>
    </header>
  );
}
