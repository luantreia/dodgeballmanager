import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { aceptarInvitacion, nombreDeRol, recordarInvitacion, verInvitacion, type VistaInvitacion } from './staffService';

type Props = {
  autenticado: boolean;
  /** Con qué cuenta se va a sumar. */
  cuenta?: string;
  /** Cómo crear una cuenta en esta app. */
  crearCuenta: { to: string } | { href: string };
  /** Ya es parte: dejarla elegida y entrar. */
  onSumado: (entidadId: string) => void;
};

const BTN = 'inline-flex min-h-[44px] items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold transition disabled:opacity-50';
const PRI = `${BTN} bg-brand-600 text-white shadow-sm hover:bg-brand-700`;
const SEC = `${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;

const Caja = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto my-8 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-card">{children}</div>
);

/** Adonde lleva el link de invitación al staff (`/invitacion/:token`). */
const InvitacionPage = ({ autenticado, cuenta, crearCuenta, onSumado }: Props) => {
  const { token = '' } = useParams<{ token: string }>();
  const location = useLocation();
  const [vista, setVista] = useState<VistaInvitacion | null>(null);
  const [error, setError] = useState('');
  const [aceptando, setAceptando] = useState(false);

  useEffect(() => {
    let vigente = true;
    setVista(null);
    setError('');
    verInvitacion(token)
      .then((v) => {
        if (!vigente) return;
        setVista(v);
        recordarInvitacion(token);
      })
      .catch((e: Error) => {
        if (!vigente) return;
        setError(e?.message || 'No pudimos abrir la invitación. Probá de nuevo en unos segundos.');
        recordarInvitacion(null);
      });
    return () => {
      vigente = false;
    };
  }, [token]);

  const aceptar = async () => {
    setAceptando(true);
    setError('');
    try {
      const { entidad } = await aceptarInvitacion(token);
      recordarInvitacion(null);
      onSumado(entidad._id);
    } catch (e) {
      setError((e as Error)?.message || 'No se pudo aceptar. Probá de nuevo.');
      setAceptando(false);
    }
  };

  if (!vista) {
    return (
      <Caja>
        {error ? (
          <>
            <h1 className="text-xl font-semibold text-slate-900">No pudimos abrir la invitación</h1>
            <p className="mt-2 text-sm text-slate-600" role="alert">{error}</p>
            <Link to="/dashboard" className={`${SEC} mt-5`}>Ir al inicio</Link>
          </>
        ) : (
          <p className="py-6 text-sm text-slate-500" role="status">Abriendo la invitación…</p>
        )}
      </Caja>
    );
  }

  const roles = vista.admin ? ['Admin'] : vista.roles.map((r) => nombreDeRol(vista.tipo, r));
  return (
    <Caja>
      <p className="text-sm text-slate-500">Te invitan al staff de</p>
      <h1 className="mt-1 text-2xl font-semibold text-slate-900">{vista.entidad.nombre}</h1>
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {roles.map((r) => <span key={r} className="rounded-full bg-brand-100 px-3 py-1 text-sm font-semibold text-brand-800">{r}</span>)}
      </div>
      {vista.competencias.length > 0 && <p className="mt-2 text-sm text-slate-600">{vista.competencias.join(', ')}</p>}

      {error && <p className="mt-4 text-sm font-medium text-rose-700" role="alert">{error}</p>}

      {autenticado ? (
        <>
          <button type="button" onClick={() => void aceptar()} disabled={aceptando} className={`${PRI} mt-6 w-full`}>
            {aceptando ? 'Sumándote…' : 'Aceptar'}
          </button>
          {cuenta && <p className="mt-2 text-xs text-slate-500">Vas a entrar con la cuenta de {cuenta}.</p>}
        </>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-2">
            <Link to="/login" state={{ from: location }} className={PRI}>Ya tengo cuenta</Link>
            {'to' in crearCuenta
              ? <Link to={crearCuenta.to} state={{ from: location }} className={SEC}>Crear cuenta</Link>
              : <a href={crearCuenta.href} className={SEC}>Crear cuenta</a>}
          </div>
          <p className="mt-3 text-xs text-slate-500">Después volvés acá para aceptar.</p>
        </>
      )}
    </Caja>
  );
};

export default InvitacionPage;
