import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

/**
 * Barra de navegación de Overtime, la misma en todas las apps:
 * marca a la izquierda, los destinos principales como íconos del mismo ancho y «Más» con el resto y
 * la cuenta. En celular los destinos bajan a una barra inferior y «Más» se abre como hoja.
 *
 * Mismo archivo en cada app: si se cambia acá, cambiarlo en las demás.
 */
type Icono = ComponentType<SVGProps<SVGSVGElement>>;
export type Destino = { to: string; label: string; Icon?: Icono; /** Pendientes de esa sección. */ pendientes?: number; /** Es la campana: en escritorio va primera, donde está en las demás apps. */ aviso?: boolean };
export type GrupoDestinos = { titulo?: string; links: Destino[] };

type Props = {
  marca: string;
  /** Imagen en lugar de las letras de `marca`. */
  logo?: string;
  nombre: string;
  bajada: string;
  inicio: string;
  principales: Destino[];
  secundarias?: GrupoDestinos[];
  /** Lo que se está mirando (equipo, jugador, organización) y avisos: visible en todos los anchos. */
  contexto?: ReactNode;
  /** Franja por encima de la barra. */
  arriba?: ReactNode;
  autenticado: boolean;
  /** Con qué cuenta se entró: la sesión se comparte entre las apps, así que conviene verlo. */
  cuenta?: string;
  onSalir?: () => void;
  /** Pie propio de «Más», en lugar de la cuenta y «Cerrar sesión»; `null` lo quita. */
  pie?: ReactNode;
  /** Sin barra inferior ni posición fija, para apps de una sola sección con pantallas a alto completo. */
  simple?: boolean;
  /** Escribe el nombre de cada destino: debajo del ícono en el celular, en lugar del ícono en escritorio. */
  conNombres?: boolean;
};

const IconoMas = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
  </svg>
);

const Punto = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="absolute right-[calc(50%-1.1rem)] top-1 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-brand-600 px-1 text-2xs font-bold leading-4 text-white">
      <span aria-hidden="true">{n > 99 ? '99+' : n}</span>
      <span className="sr-only">{n} pendientes</span>
    </span>
  ) : null;

const Cuenta = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="ml-1.5 rounded-full bg-brand-600 px-1.5 text-2xs font-bold leading-4 text-white">
      <span aria-hidden="true">{n > 99 ? '99+' : n}</span>
      <span className="sr-only">{n} pendientes</span>
    </span>
  ) : null;

export default function BarraNavegacion({
  marca, logo, nombre, bajada, inicio, principales, secundarias = [], contexto, arriba, autenticado, cuenta, onSalir, pie, simple = false, conNombres = false,
}: Props) {
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState<null | 'escritorio' | 'celular'>(null);
  const headerRef = useRef<HTMLElement>(null);
  const inferiorRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hojaRef = useRef<HTMLDivElement>(null);
  const masRef = useRef<HTMLButtonElement>(null);

  // Alturas reales como variables CSS, para lo que se fija debajo del header o arriba de la barra.
  useEffect(() => {
    const raiz = document.documentElement;
    const medir = () => {
      raiz.style.setProperty('--alto-header', `${simple ? 0 : headerRef.current?.offsetHeight ?? 0}px`);
      raiz.style.setProperty('--alto-barra-inferior', `${inferiorRef.current?.offsetHeight ?? 0}px`);
    };
    medir();
    window.addEventListener('resize', medir);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir);
    if (headerRef.current) ro?.observe(headerRef.current);
    if (inferiorRef.current) ro?.observe(inferiorRef.current);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', medir);
      raiz.style.removeProperty('--alto-header');
      raiz.style.removeProperty('--alto-barra-inferior');
    };
  }, [simple, autenticado]);

  useEffect(() => setAbierto(null), [pathname]);

  const cerrarHoja = useCallback(() => {
    setAbierto(null);
    masRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const hoja = abierto === 'celular' ? hojaRef.current : null;
    const enfocables = () => Array.from(hoja?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
    enfocables()[0]?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (hoja) cerrarHoja();
        else setAbierto(null);
        return;
      }
      if (e.key !== 'Tab' || !hoja) return;
      const els = enfocables();
      const borde = e.shiftKey ? els[0] : els[els.length - 1];
      if (document.activeElement === borde || !hoja.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? els[els.length - 1] : els[0])?.focus();
      }
    };
    const alClickear = (e: MouseEvent) => {
      if (abierto === 'escritorio' && !menuRef.current?.contains(e.target as Node)) setAbierto(null);
    };
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('mousedown', alClickear);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.removeEventListener('mousedown', alClickear);
    };
  }, [abierto, cerrarHoja]);

  const enEscritorio = [...principales.filter((d) => d.aviso), ...principales.filter((d) => !d.aviso)];
  const resto = secundarias.flatMap((g) => g.links);
  const masActivo = resto.some((l) => pathname === l.to || pathname.startsWith(`${l.to}/`));
  const pendientesMas = resto.reduce((n, l) => n + (l.pendientes ?? 0), 0);

  const anchoEscritorio = conNombres ? 'min-h-11 px-3' : 'w-14 py-2';
  const altoCelular = conNombres ? 'flex-col gap-0.5 pb-1.5 pt-2' : 'py-3';
  const nombreCelular = conNombres ? 'text-2xs font-medium leading-tight' : 'sr-only';

  const contenidoMas = (
    <>
      {secundarias.map((grupo, i) => (
        <div key={grupo.titulo ?? i}>
          {grupo.titulo && <p className="px-4 pb-1 pt-2 text-2xs font-bold uppercase tracking-wider text-muted">{grupo.titulo}</p>}
          {grupo.links.map(({ to, label, Icon, pendientes = 0 }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setAbierto(null)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors lg:py-2 ${isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`
              }
            >
              {Icon && <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />}
              {label}
              {pendientes > 0 && (
                <span className="ml-auto rounded-full bg-brand-600 px-1.5 py-0.5 text-2xs font-semibold text-white">{pendientes}</span>
              )}
            </NavLink>
          ))}
        </div>
      ))}
      <div className={pie === null ? 'hidden' : 'mt-1 border-t border-slate-100 px-2 pt-2'}>
        {pie !== undefined ? pie : (
          <>
            {cuenta && <p className="truncate px-2 pb-1 text-xs text-muted">Entraste como {cuenta}</p>}
            <button
              type="button"
              onClick={() => {
                setAbierto(null);
                onSalir?.();
              }}
              className="w-full rounded-lg px-2 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 lg:py-2"
            >
              Cerrar sesión
            </button>
          </>
        )}
      </div>
    </>
  );

  return (
    <>
      <header ref={headerRef} className={`${simple ? 'relative' : 'sticky top-0'} z-40 border-b border-slate-200 bg-white/70 backdrop-blur`}>
        {arriba}
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:min-h-[4.25rem] sm:px-6">
          <NavLink to={inicio} className="flex shrink-0 items-center gap-3 transition-opacity hover:opacity-90">
            {logo ? (
              <img src={logo} alt="" className="h-8 w-8 object-contain sm:h-10 sm:w-10" />
            ) : (
              <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-500 text-xs font-bold text-white shadow shadow-brand-500/40 sm:h-10 sm:w-10 sm:text-sm">
                {marca}
              </span>
            )}
            {/* Con selectores al lado, en celular el nombre no entra: queda para lectores de pantalla. */}
            <span className={`leading-tight ${contexto ? 'sr-only lg:not-sr-only' : ''}`}>
              <span className="block text-sm font-semibold text-slate-900">{nombre}</span>
              <span className="block text-2xs text-muted sm:text-xs">{bajada}</span>
            </span>
          </NavLink>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            {contexto}
            {autenticado ? (
              <nav aria-label="Navegación" className={`${simple ? 'flex' : 'hidden lg:flex'} shrink-0 items-center gap-2 text-sm font-medium text-slate-600`}>
                {enEscritorio.map(({ to, label, Icon, pendientes = 0 }) => (
                  <NavLink
                    key={to}
                    to={to}
                    title={label}
                    className={({ isActive }) =>
                      `relative flex ${anchoEscritorio} items-center justify-center rounded-lg transition-colors ${isActive ? 'bg-brand-100 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`
                    }
                  >
                    {Icon && !conNombres && <Icon className="h-6 w-6" aria-hidden="true" />}
                    <span className={conNombres ? '' : 'sr-only'}>{label}</span>
                    {conNombres ? <Cuenta n={pendientes} /> : <Punto n={pendientes} />}
                  </NavLink>
                ))}
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    title="Más"
                    onClick={() => setAbierto((a) => (a ? null : 'escritorio'))}
                    aria-expanded={abierto === 'escritorio'}
                    className={`relative flex ${anchoEscritorio} items-center justify-center rounded-lg transition-colors ${masActivo || abierto === 'escritorio' ? 'bg-brand-100 text-brand-700' : 'hover:bg-slate-100'}`}
                  >
                    {!conNombres && <IconoMas className="h-6 w-6" aria-hidden="true" />}
                    <span className={conNombres ? '' : 'sr-only'}>Más</span>
                    {conNombres ? <Cuenta n={pendientesMas} /> : <Punto n={pendientesMas} />}
                  </button>
                  {abierto === 'escritorio' && (
                    <div className="absolute right-0 top-full z-50 mt-1 max-h-[calc(100dvh-6rem)] w-60 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                      {contenidoMas}
                    </div>
                  )}
                </div>
              </nav>
            ) : cuenta ? null : ( // Con una cuenta abierta (aunque no tenga acceso) no se ofrece entrar.
              <NavLink to="/login" className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-brand-600 transition hover:text-brand-700">
                Iniciar sesión
              </NavLink>
            )}
          </div>
        </div>
      </header>

      {autenticado && !simple && (
        <>
          {abierto === 'celular' && (
            <>
              {/* Fondo para cerrar tocando afuera; con teclado se cierra con Escape o «Cerrar». */}
              {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
              <div aria-hidden="true" className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={cerrarHoja} />
              <div
                ref={hojaRef}
                id="menu-mas"
                role="dialog"
                aria-modal="true"
                aria-label="Más secciones"
                className="fixed inset-x-0 bottom-0 z-40 max-h-[75dvh] overflow-y-auto rounded-t-2xl bg-white px-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] pt-2 shadow-2xl lg:hidden"
              >
                <div className="mx-auto h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />
                <div className="flex justify-end px-3">
                  <button type="button" onClick={cerrarHoja} className="rounded-md px-2 py-1 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                    Cerrar
                  </button>
                </div>
                {contenidoMas}
              </div>
            </>
          )}
          <nav
            ref={inferiorRef}
            aria-label="Navegación principal"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          >
            <ul className="flex">
              {principales.map(({ to, label, Icon, pendientes = 0 }) => (
                <li key={to} className="flex-1">
                  <NavLink
                    to={to}
                    title={label}
                    className={({ isActive }) => `relative flex ${altoCelular} items-center justify-center ${isActive ? 'text-brand-600' : 'text-slate-600'}`}
                  >
                    {Icon && <Icon className="h-6 w-6" aria-hidden="true" />}
                    <span className={nombreCelular}>{label}</span>
                    <Punto n={pendientes} />
                  </NavLink>
                </li>
              ))}
              <li className="flex-1">
                <button
                  ref={masRef}
                  type="button"
                  title="Más"
                  onClick={() => setAbierto((a) => (a ? null : 'celular'))}
                  aria-expanded={abierto === 'celular'}
                  aria-controls="menu-mas"
                  className={`relative flex w-full ${altoCelular} items-center justify-center ${masActivo || abierto === 'celular' ? 'text-brand-600' : 'text-slate-600'}`}
                >
                  <IconoMas className="h-6 w-6" aria-hidden="true" />
                  <span className={nombreCelular}>Más</span>
                  <Punto n={pendientesMas} />
                </button>
              </li>
            </ul>
          </nav>
        </>
      )}
    </>
  );
}
