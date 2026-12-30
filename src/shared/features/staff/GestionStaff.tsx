import { useCallback, useEffect, useState } from 'react';
import ModalBase from '../../components/ModalBase/ModalBase';
import ConfirmModal from '../../components/ConfirmModal/ConfirmModal';
import { useToast } from '../../components/Toast/ToastProvider';
import {
  ROLES_STAFF,
  anularInvitacion,
  crearInvitacion,
  guardarFuncion,
  guardarRoles,
  hacerAdmin,
  listarAdmins,
  listarInvitaciones,
  listarMiembros,
  nombreDeRol,
  quitarAdmin,
  quitarMiembro,
  type Acceso,
  type Competencia,
  type Invitacion,
  type Miembro,
  type Persona,
  type TipoStaff,
} from './staffService';

type Props = {
  tipo: TipoStaff;
  entidadId: string;
  entidadNombre: string;
  /** Para asignarle a un organizador (sólo organizaciones). */
  competencias?: Competencia[];
};

const SIN_ACCESO: Acceso = { admin: false, roles: [], competencias: [] };
const BTN_PRI = 'min-h-[40px] rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50';
const BTN_SEC = 'min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50';
const BTN_QUITAR = 'min-h-[40px] rounded-lg px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50';

/** Hoy en la zona de quien mira, como lo pide un campo de fecha. */
const hoy = () => new Date().toLocaleDateString('en-CA');
const mensajeDe = (e: unknown, porDefecto: string) => (e as Error)?.message || porDefecto;
const incompleto = (a: Acceso) => !a.admin && (!a.roles.length || (a.roles.includes('organizador') && !a.competencias.length));

const Etiquetas = ({ tipo, admin, roles, competencias }: { tipo: TipoStaff; admin?: boolean; roles: string[]; competencias: Competencia[] }) => (
  <div className="flex flex-wrap items-center gap-1.5">
    {[...(admin ? ['Admin'] : []), ...roles.map((r) => nombreDeRol(tipo, r))].map((texto) => (
      <span key={texto} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${texto === 'Admin' ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-700'}`}>
        {texto}
      </span>
    ))}
    {competencias.length > 0 && <span className="text-xs text-slate-500">{competencias.map((c) => c.nombre).join(', ')}</span>}
  </div>
);

const Quien = ({ persona }: { persona: Persona }) => (
  <div className="min-w-0">
    <p className="truncate text-sm font-medium text-slate-900">{persona.nombre || persona.email || 'Sin nombre'}</p>
    {persona.nombre && persona.email ? <p className="truncate text-xs text-slate-500">{persona.email}</p> : null}
  </div>
);

/** Las casillas de roles, iguales para invitar y para cambiar los de alguien. */
const ElegirAcceso = ({ tipo, valor, onChange, competencias, anteriores = [], soloFuncion = false }: {
  tipo: TipoStaff;
  valor: Acceso;
  onChange: (a: Acceso) => void;
  competencias: Competencia[];
  /** Roles que ya no se ofrecen pero esta persona tiene. */
  anteriores?: string[];
  /** Para un admin: ya tiene todos los permisos, sólo se elige qué hace. */
  soloFuncion?: boolean;
}) => {
  const alternar = (lista: string[], v: string) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);
  const opciones = [...ROLES_STAFF[tipo], ...anteriores.map((r) => ({ value: r, label: nombreDeRol(tipo, r), ayuda: 'Rol anterior' }))];
  const fila = 'flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 px-3 py-2.5 hover:bg-slate-50';
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">{soloFuncion ? '¿Qué hace en el equipo? Es para que figure en su ficha: los permisos no cambian.' : '¿Qué va a hacer? Podés elegir más de uno.'}</legend>
        {opciones.map((r) => (
          <div key={r.value} className="space-y-1">
          <label className={`${fila} ${valor.admin ? 'opacity-50' : ''}`}>
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={valor.admin || valor.roles.includes(r.value)}
              disabled={valor.admin}
              onChange={() => onChange({ ...valor, roles: alternar(valor.roles, r.value) })}
            />
            <span>
              <span className="block text-sm font-medium text-slate-900">{r.label}</span>
              <span className="block text-xs text-slate-500">{r.ayuda}</span>
            </span>
          </label>
          {valor.inicios && !valor.admin && valor.roles.includes(r.value) && ROLES_STAFF[tipo].some((o) => o.value === r.value) && (
            <label className="flex items-center justify-between gap-3 px-3 text-sm text-slate-700">
              <span>Desde cuándo<span className="sr-only"> es {r.label}</span></span>
              <input
                type="date"
                min="1990-01-01"
                max={hoy()}
                value={valor.inicios[r.value] ?? hoy()}
                onChange={(e) => onChange({ ...valor, inicios: { ...valor.inicios, [r.value]: e.target.value } })}
                className="min-h-[40px] rounded-lg border border-slate-200 px-3 text-sm"
              />
            </label>
          )}
          </div>
        ))}
        {!soloFuncion && <label className={fila}>
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4"
            checked={valor.admin}
            onChange={() => onChange({ ...valor, admin: !valor.admin })}
          />
          <span>
            <span className="block text-sm font-medium text-slate-900">Admin</span>
            <span className="block text-xs text-slate-500">Puede hacer todo, incluso sumar y sacar gente</span>
          </span>
        </label>}
      </fieldset>

      {!valor.admin && valor.roles.includes('organizador') && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">Competencias que organiza</legend>
          {competencias.length === 0 ? (
            <p className="text-sm text-slate-500">Todavía no hay competencias. Creá una y después invitá a quien la organiza.</p>
          ) : (
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {competencias.map((c) => (
                <label key={c._id} className="flex cursor-pointer items-center gap-3 rounded px-2 py-2 text-sm text-slate-800 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={valor.competencias.includes(c._id)}
                    onChange={() => onChange({ ...valor, competencias: alternar(valor.competencias, c._id) })}
                  />
                  {c.nombre}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}
    </div>
  );
};

type Quitando = { persona: Persona; confirmar: () => Promise<unknown>; detalle: string };

/** El staff de un equipo o una organización: quién está, con qué roles, y sumar gente con un link. */
const GestionStaff = ({ tipo, entidadId, entidadNombre, competencias = [] }: Props) => {
  const { addToast } = useToast();
  const [admins, setAdmins] = useState<Persona[]>([]);
  const [miembros, setMiembros] = useState<Miembro[]>([]);
  const [invitaciones, setInvitaciones] = useState<Invitacion[]>([]);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando');
  const [guardando, setGuardando] = useState(false);

  const [invitando, setInvitando] = useState(false);
  const [editando, setEditando] = useState<Miembro | null>(null);
  /** Lo que hace cada admin de un equipo, si lo cargó. */
  const [funciones, setFunciones] = useState<Miembro[]>([]);
  const [quitando, setQuitando] = useState<Quitando | null>(null);
  const [acceso, setAcceso] = useState<Acceso>(SIN_ACCESO);
  const [nota, setNota] = useState('');
  const [link, setLink] = useState('');

  const cargar = useCallback(async () => {
    try {
      const [a, m, i] = await Promise.all([
        listarAdmins(tipo, entidadId),
        listarMiembros(tipo, entidadId),
        listarInvitaciones(tipo, entidadId),
      ]);
      setAdmins(a);
      const esAdmin = (x: Miembro) => a.some((admin) => admin.id === x.id);
      setMiembros(m.filter((x) => !esAdmin(x)));
      setFunciones(tipo === 'equipo' ? m.filter(esAdmin) : []);
      setInvitaciones(i);
      setEstado('listo');
    } catch {
      setEstado('error');
    }
  }, [tipo, entidadId]);

  useEffect(() => {
    setEstado('cargando');
    void cargar();
  }, [cargar]);

  /** Corre un cambio, avisa cómo salió y vuelve a traer la lista. */
  const hacer = async (accion: () => Promise<unknown>, listo: string) => {
    setGuardando(true);
    try {
      await accion();
      addToast({ type: 'success', title: listo });
      return true;
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: mensajeDe(e, 'Probá de nuevo.') });
      return false;
    } finally {
      setGuardando(false);
      void cargar();
    }
  };

  const abrirInvitar = () => {
    setAcceso(SIN_ACCESO);
    setNota('');
    setLink('');
    setInvitando(true);
  };
  const funcionDe = (a: Persona): Miembro => ({ ref: a.id, roles: [], competencias: [], inicios: {}, ...funciones.find((f) => f.id === a.id), ...a });
  const editaAdmin = !!editando && admins.some((a) => a.id === editando.id);
  const abrirEditar = (m: Miembro) => {
    setAcceso({ admin: false, roles: m.roles, competencias: m.competencias.map((c) => c._id), inicios: m.inicios });
    setEditando(m);
  };

  const crearLink = async () => {
    setGuardando(true);
    try {
      const { token } = await crearInvitacion(tipo, entidadId, acceso, nota.trim());
      setLink(`${window.location.origin}/invitacion/${token}`);
      void cargar();
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo crear la invitación', message: mensajeDe(e, 'Probá de nuevo.') });
    } finally {
      setGuardando(false);
    }
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      addToast({ type: 'success', title: 'Link copiado' });
    } catch {
      addToast({ type: 'info', title: 'No se pudo copiar', message: 'Mantené apretado el link para copiarlo a mano.' });
    }
  };
  const compartir = `https://wa.me/?text=${encodeURIComponent(`Te sumo al staff de ${entidadNombre} en Overtime. Entrá con este link: ${link}`)}`;

  const guardarEdicion = async () => {
    if (!editando) return;
    const m = editando;
    const ok = await hacer(
      () => (editaAdmin ? guardarFuncion(entidadId, m, acceso) : acceso.admin ? hacerAdmin(tipo, entidadId, m) : guardarRoles(tipo, entidadId, m, acceso)),
      'Roles actualizados',
    );
    if (ok) setEditando(null);
  };

  const pieModal = (texto: string, accion: () => void, cerrar: () => void) => (
    <div className="flex justify-end gap-2 px-4 pb-1 sm:px-5">
      <button type="button" onClick={cerrar} className={BTN_SEC}>Cancelar</button>
      <button type="button" onClick={accion} disabled={guardando || (!editaAdmin && incompleto(acceso))} className={BTN_PRI}>
        {guardando ? 'Guardando…' : texto}
      </button>
    </div>
  );

  const fila = 'flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Staff</h2>
          <p className="text-sm text-slate-500">Cada persona ve sólo lo que le toca según su rol.</p>
        </div>
        <button type="button" onClick={abrirInvitar} className={BTN_PRI}>Invitar</button>
      </div>

      {estado === 'cargando' && <p className="py-6 text-sm text-slate-500" role="status">Cargando staff…</p>}
      {estado === 'error' && (
        <div className="py-6 text-sm text-slate-600" role="alert">
          No pudimos cargar el staff.{' '}
          <button type="button" onClick={() => void cargar()} className="font-semibold text-brand-700 underline">Reintentar</button>
        </div>
      )}

      {estado === 'listo' && (
        <>
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {admins.map((a) => (
              <li key={a.id} className={fila}>
                <Quien persona={a} />
                <div className="flex flex-wrap items-center gap-2">
                  <Etiquetas tipo={tipo} admin roles={funcionDe(a).roles} competencias={[]} />
                  {tipo === 'equipo' && (
                    <button type="button" className={BTN_SEC} onClick={() => abrirEditar(funcionDe(a))}>Qué hace</button>
                  )}
                  {admins.length > 1 && (
                    <button
                      type="button"
                      className={BTN_QUITAR}
                      onClick={() => setQuitando({ persona: a, detalle: 'Deja de administrar y pierde el acceso.', confirmar: async () => {
                        // Primero la función: si quien se quita es uno mismo, después ya no tendría permiso.
                        if (funcionDe(a).roles.length) await quitarMiembro(tipo, entidadId, a.id);
                        await quitarAdmin(tipo, entidadId, a.id);
                      } })}
                    >
                      Quitar
                    </button>
                  )}
                </div>
              </li>
            ))}
            {miembros.map((m) => (
              <li key={m.ref} className={fila}>
                <Quien persona={m} />
                <div className="flex flex-wrap items-center gap-2">
                  <Etiquetas tipo={tipo} roles={m.roles} competencias={m.competencias} />
                  <button type="button" className={BTN_SEC} onClick={() => abrirEditar(m)}>Cambiar roles</button>
                  <button
                    type="button"
                    className={BTN_QUITAR}
                    onClick={() => setQuitando({ persona: m, detalle: 'Pierde el acceso. Podés volver a invitar cuando quieras.', confirmar: () => quitarMiembro(tipo, entidadId, m.ref) })}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {miembros.length === 0 && (
            <p className="py-3 text-sm text-slate-500">Todavía no hay nadie más. Tocá «Invitar» y mandale el link a quien quieras sumar.</p>
          )}

          {invitaciones.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-slate-700">Invitaciones sin aceptar</h3>
              <ul className="mt-1 divide-y divide-slate-100">
                {invitaciones.map((i) => (
                  <li key={i._id} className={fila}>
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm text-slate-800">{i.nota || 'Sin nombre'}</p>
                      <p className="text-xs text-slate-500">Vence el {new Date(i.expiresAt).toLocaleDateString('es-AR')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Etiquetas tipo={tipo} admin={i.admin} roles={i.roles} competencias={i.competencias} />
                      <button type="button" className={BTN_QUITAR} disabled={guardando} onClick={() => void hacer(() => anularInvitacion(i._id), 'Invitación anulada')}>
                        Anular
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {invitando && (
        <ModalBase
          isOpen
          onClose={() => setInvitando(false)}
          title={link ? 'Mandale este link' : 'Invitar al staff'}
          size="md"
          bodyClassName="p-4 sm:p-5"
          footer={link
            ? <div className="flex justify-end px-4 pb-1 sm:px-5"><button type="button" onClick={() => setInvitando(false)} className={BTN_SEC}>Listo</button></div>
            : pieModal('Crear link', () => void crearLink(), () => setInvitando(false))}
        >
          {link ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">Sirve una sola vez y vence en 7 días. Si no tiene cuenta, la crea en el momento. No lo vas a poder ver de nuevo.</p>
              <p className="select-all break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">{link}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void copiar()} className={BTN_PRI}>Copiar link</button>
                <a href={compartir} target="_blank" rel="noopener noreferrer" className={`${BTN_SEC} inline-flex items-center`}>Mandar por WhatsApp</a>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="staff-nota" className="mb-1 block text-sm font-medium text-slate-700">¿Para quién es? (opcional)</label>
                <input
                  id="staff-nota"
                  value={nota}
                  maxLength={80}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder="Nombre, para reconocerla en la lista"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>
              <ElegirAcceso tipo={tipo} valor={acceso} onChange={setAcceso} competencias={competencias} />
            </div>
          )}
        </ModalBase>
      )}

      {editando && (
        <ModalBase
          isOpen
          onClose={() => setEditando(null)}
          title={`${editaAdmin ? 'Qué hace' : 'Roles de'} ${editando.nombre || editando.email}`}
          size="md"
          bodyClassName="p-4 sm:p-5"
          footer={pieModal('Guardar', () => void guardarEdicion(), () => setEditando(null))}
        >
          <ElegirAcceso
            tipo={tipo}
            valor={acceso}
            onChange={setAcceso}
            competencias={competencias}
            soloFuncion={editaAdmin}
            anteriores={editando.roles.filter((r) => !ROLES_STAFF[tipo].some((o) => o.value === r))}
          />
        </ModalBase>
      )}

      <ConfirmModal
        isOpen={!!quitando}
        title="Quitar del staff"
        message={<>Vas a quitar a <span className="font-semibold">{quitando?.persona.nombre || quitando?.persona.email}</span> de {entidadNombre}. {quitando?.detalle}</>}
        confirmLabel="Quitar"
        variant="danger"
        onConfirm={() => {
          const q = quitando;
          setQuitando(null);
          if (q) void hacer(q.confirmar, 'Listo, ya no está en el staff');
        }}
        onCancel={() => setQuitando(null)}
      />
    </section>
  );
};

export default GestionStaff;
