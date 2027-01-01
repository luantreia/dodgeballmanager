import { useCallback, useEffect, useState } from 'react';
import ModalBase from '../../components/ModalBase/ModalBase';
import ConfirmModal from '../../components/ConfirmModal/ConfirmModal';
import { useToast } from '../../components/Toast/ToastProvider';
import { FilasPedidos } from './PedidosAfiliacion';
import QueSeMuestra, { resumenVisible } from './QueSeMuestra';
import {
  cambiarGestion,
  guardarVisibilidad,
  listarAfiliaciones,
  listarSugerencias,
  opcionesPara,
  pedirAfiliacion,
  terminarAfiliacion,
  type Afiliacion,
  type Afiliaciones,
  type Lado,
  type Opcion,
  type Sugerencia,
  type TipoEntidad,
} from './afiliacionesService';

type Props = { tipo: TipoEntidad; entidadId: string; entidadNombre: string };

const BTN_PRI = 'min-h-[44px] rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50';
const BTN_SEC = 'min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const BTN_QUITAR = 'min-h-[44px] shrink-0 rounded-lg px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50';
const TOPE = 30;

const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Elegir a quién invitar o a quién sumarse. */
function Elegir({ lado, entidadId, excluir, enviando, onElegir }: { lado: Lado; entidadId: string; excluir: Set<string>; enviando: boolean; onElegir: (o: Opcion) => void }) {
  const [opciones, setOpciones] = useState<Opcion[] | null>(null);
  const [error, setError] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const cargar = useCallback(() => {
    setError(false);
    opcionesPara(lado).then(setOpciones).catch(() => setError(true));
  }, [lado]);
  useEffect(cargar, [cargar]);
  // Son una ayuda: si fallan, queda el buscador.
  const [sugeridas, setSugeridas] = useState<Sugerencia[]>([]);
  useEffect(() => {
    if (lado !== 'organizacion') return undefined;
    let vigente = true;
    listarSugerencias(entidadId).then((s) => { if (vigente) setSugeridas(s); }).catch(() => {});
    return () => { vigente = false; };
  }, [lado, entidadId]);
  const grupos = [
    { titulo: 'Organizaciones con equipos en tus ligas', items: sugeridas.filter((s) => s.tipo === 'organizacion') },
    { titulo: 'Equipos de tus ligas', items: sugeridas.filter((s) => s.tipo === 'equipo') },
  ].filter((g) => g.items.length);

  const termino = plano(busqueda);
  const encontradas = (opciones ?? []).filter((o) => !excluir.has(o._id) && plano(o.nombre).includes(termino));
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        {lado === 'organizacion'
          ? 'Le llega la invitación y tiene 30 días para aceptar. Un equipo afiliado entra directo cuando lo sumás a una liga.'
          : 'Le llega el pedido y tiene 30 días para aceptarlo.'}
      </p>
      <label htmlFor="afiliacion-buscar" className="block text-sm font-medium text-slate-700">
        {lado === 'organizacion' ? 'Equipo u organización' : 'Organización'}
      </label>
      <input
        id="afiliacion-buscar"
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar por nombre"
        className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-base text-slate-900"
      />
      {!termino && grupos.map((g) => (
        <div key={g.titulo}>
          <h3 className="text-sm font-semibold text-slate-700">{g.titulo}</h3>
          <ul aria-label={g.titulo} className="mt-1 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {g.items.map((o) => (
              <li key={o._id}>
                <button type="button" disabled={enviando} onClick={() => onElegir(o)} className="min-h-[48px] w-full px-3 py-1.5 text-left hover:bg-slate-50 disabled:opacity-50">
                  <span className="block text-sm font-semibold text-slate-900">{o.nombre}</span>
                  {o.relacion.length ? <span className="block text-xs text-slate-600">{o.tipo === 'equipo' ? 'Pertenece a' : 'Con'} {o.relacion.join(', ')}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!termino && grupos.length ? <p className="text-xs text-slate-600">Para invitar a alguien más, buscalo por nombre.</p> : error ? (
        <p role="alert" className="text-sm text-slate-700">
          No pudimos traer la lista.{' '}
          <button type="button" onClick={cargar} className="min-h-[44px] font-semibold text-brand-700 underline">Reintentar</button>
        </p>
      ) : !opciones ? <p role="status" className="text-sm text-slate-600">Cargando…</p> : (
        <>
          <ul aria-label="Resultados" className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {encontradas.slice(0, TOPE).map((o) => (
              <li key={o._id}>
                <button type="button" disabled={enviando} onClick={() => onElegir(o)} className="flex min-h-[48px] w-full items-center justify-between gap-3 px-3 text-left hover:bg-slate-50 disabled:opacity-50">
                  <span className="min-w-0 truncate text-sm font-semibold text-slate-900">{o.nombre}</span>
                  <span className="shrink-0 text-xs text-slate-600">{o.tipo === 'equipo' ? 'Equipo' : 'Organización'}</span>
                </button>
              </li>
            ))}
            {encontradas.length === 0 ? <li className="p-3 text-sm text-slate-600">No hay nadie con ese nombre.</li> : null}
          </ul>
          {encontradas.length > TOPE ? <p className="text-xs text-slate-600">Hay más: escribí el nombre para encontrarlo.</p> : null}
        </>
      )}
    </div>
  );
}

function Lista({ titulo, items, detalle, accion, onAccion, visible, onVisible, onGestion }: {
  titulo: string;
  items: Afiliacion[];
  detalle: (a: Afiliacion) => string;
  accion: string;
  onAccion: (a: Afiliacion) => void;
  /** Qué se ve en las páginas públicas; al tocarlo se cambia. */
  visible?: (a: Afiliacion) => string;
  onVisible?: (a: Afiliacion) => void;
  onGestion?: (a: Afiliacion) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold text-slate-700">{titulo}</h3>
      <ul className="mt-1 divide-y divide-slate-100">
        {items.map((a) => (
          <li key={a._id} className="flex items-center justify-between gap-3 py-1.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{a.otro.nombre}</p>
              <p className="text-xs text-slate-600">{detalle(a)}</p>
              {visible && onVisible ? (
                <button type="button" onClick={() => onVisible(a)} className="min-h-[44px] text-left text-xs text-slate-600">
                  {visible(a)}. <span className="font-semibold text-brand-700 underline">Cambiar<span className="sr-only"> qué se muestra con {a.otro.nombre}</span></span>
                </button>
              ) : null}
              {onGestion && (a.lado === 'afiliado' ? a.gestiona !== undefined : a.gestiona) ? (
                <button type="button" onClick={() => onGestion(a)} className="block min-h-[44px] text-left text-xs text-slate-600">
                  {a.lado === 'organizacion' ? 'Administrás este equipo' : a.gestiona ? 'Puede administrar tu equipo' : 'No administra tu equipo'}.{' '}
                  <span className="font-semibold text-brand-700 underline">{a.lado === 'organizacion' ? 'Dejar de hacerlo' : 'Cambiar'}<span className="sr-only"> si {a.lado === 'organizacion' ? `administrás ${a.otro.nombre}` : `${a.otro.nombre} administra tu equipo`}</span></span>
                </button>
              ) : null}
            </div>
            <button type="button" className={BTN_QUITAR} aria-label={`${accion}: ${a.otro.nombre}`} onClick={() => onAccion(a)}>{accion}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR');
const VACIO: Afiliaciones = { recibidas: [], enviadas: [], activas: [] };

/** A quién pertenece un equipo o una organización y, si es una organización, quiénes le pertenecen. */
export default function GestionAfiliaciones({ tipo, entidadId, entidadNombre }: Props) {
  const { addToast } = useToast();
  const [datos, setDatos] = useState<Afiliaciones>(VACIO);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando');
  const [eligiendo, setEligiendo] = useState<Lado | null>(null);
  const [cortando, setCortando] = useState<Afiliacion | null>(null);
  const [viendo, setViendo] = useState<Afiliacion | null>(null);
  const [gestion, setGestion] = useState<Afiliacion | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setDatos(await listarAfiliaciones(tipo, entidadId));
      setEstado('listo');
    } catch {
      setEstado('error');
    }
  }, [tipo, entidadId]);
  useEffect(() => {
    setEstado('cargando');
    void cargar();
  }, [cargar]);

  const hacer = async (accion: () => Promise<unknown>, listo: (r: unknown) => string) => {
    setEnviando(true);
    try {
      addToast({ type: 'success', title: listo(await accion()) });
      setEligiendo(null);
      setViendo(null);
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: (e as Error)?.message || 'Probá de nuevo.' });
    } finally {
      setEnviando(false);
      void cargar();
    }
  };
  const pedir = (o: Opcion) => eligiendo && hacer(
    () => pedirAfiliacion(eligiendo, { tipo, id: entidadId }, o),
    // Si el otro lado ya lo había pedido (o es de la misma persona), queda lista en el momento.
    (r) => ((r as { estado: string }).estado === 'activa' ? `Afiliación con ${o.nombre} lista` : eligiendo === 'organizacion' ? `Invitación enviada a ${o.nombre}` : `Pedido enviado a ${o.nombre}`),
  );

  const afiliados = datos.activas.filter((a) => a.lado === 'organizacion');
  const afiliadaA = datos.activas.filter((a) => a.lado === 'afiliado');
  const visible = (a: Afiliacion) => resumenVisible(tipo, a);
  const excluir = new Set([entidadId, ...Object.values(datos).flat().map((a) => a.otro._id)]);
  const desde = (a: Afiliacion) => `${a.lado === 'organizacion' ? `${a.otro.tipo === 'equipo' ? 'Equipo' : 'Organización'} · ` : ''}Desde el ${fecha(a.desde)}`;

  return (
    <section aria-labelledby="titulo-afiliaciones" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-6">
      <h2 id="titulo-afiliaciones" className="text-lg font-semibold text-slate-900">Afiliaciones</h2>
      <p className="text-sm text-slate-600">
        {tipo === 'equipo'
          ? 'El club o la asociación a la que pertenece el equipo. Cuando te suman a una liga entrás directo, y podés bajarte hasta que empiece.'
          : 'Los equipos y organizaciones que forman parte de la tuya, y a quién pertenece ella.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {tipo === 'organizacion' ? <button type="button" className={BTN_PRI} onClick={() => setEligiendo('organizacion')}>Invitar</button> : null}
        <button type="button" className={tipo === 'equipo' ? BTN_PRI : BTN_SEC} onClick={() => setEligiendo('afiliado')}>
          {tipo === 'equipo' ? 'Afiliarse' : 'Afiliarse a otra'}
        </button>
      </div>

      {estado === 'cargando' ? <p role="status" className="py-4 text-sm text-slate-600">Cargando afiliaciones…</p> : null}
      {estado === 'error' ? (
        <p role="alert" className="py-4 text-sm text-slate-700">
          No pudimos cargar las afiliaciones.{' '}
          <button type="button" onClick={() => void cargar()} className="min-h-[44px] font-semibold text-brand-700 underline">Reintentar</button>
        </p>
      ) : null}
      {estado === 'listo' ? (
        <>
          {datos.recibidas.length ? (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-slate-700">Esperan tu respuesta</h3>
              <FilasPedidos pedidos={datos.recibidas} onRespondido={() => void cargar()} />
            </div>
          ) : null}
          <Lista titulo={tipo === 'equipo' ? 'Afiliado a' : 'Afiliada a'} items={afiliadaA} detalle={desde} accion="Cortar" onAccion={setCortando} visible={visible} onVisible={setViendo} onGestion={setGestion} />
          <Lista titulo={`Afiliados (${afiliados.length})`} items={afiliados} detalle={desde} accion="Cortar" onAccion={setCortando} visible={visible} onVisible={setViendo} onGestion={setGestion} />
          <Lista
            titulo="Sin responder"
            items={datos.enviadas}
            detalle={(a) => `${a.lado === 'organizacion' ? 'Invitación' : 'Pedido'} · Vence el ${fecha(a.vence)}`}
            accion="Retirar"
            onAccion={(a) => void hacer(() => terminarAfiliacion(a), () => 'Pedido retirado')}
          />
          {Object.values(datos).every((l) => l.length === 0) ? <p className="py-4 text-sm text-slate-600">Todavía no hay afiliaciones.</p> : null}
        </>
      ) : null}

      {eligiendo ? (
        <ModalBase isOpen onClose={() => setEligiendo(null)} title={eligiendo === 'organizacion' ? 'Invitar a afiliarse' : 'Afiliarse a una organización'} size="md" bodyClassName="p-4 sm:p-5">
          <Elegir lado={eligiendo} entidadId={entidadId} excluir={excluir} enviando={enviando} onElegir={(o) => void pedir(o)} />
        </ModalBase>
      ) : null}

      {viendo ? (
        <QueSeMuestra
          tipo={tipo}
          afiliacion={viendo}
          guardando={enviando}
          onGuardar={(o) => void hacer(() => guardarVisibilidad(viendo, o), () => 'Guardado')}
          onCerrar={() => setViendo(null)}
        />
      ) : null}

      <ConfirmModal
        isOpen={!!gestion}
        title={gestion?.lado === 'organizacion' ? 'Dejar de administrar el equipo' : gestion?.gestiona ? 'Sacarle el permiso' : 'Dejar que administre tu equipo'}
        message={gestion?.lado === 'organizacion'
          ? <>Ya no vas a poder cambiar los datos, el plantel ni los entrenamientos de <strong>{gestion.otro.nombre}</strong>. Sigue afiliado. Para volver a administrarlo te tiene que dar permiso el equipo.</>
          : gestion?.gestiona
            ? <><strong>{gestion.otro.nombre}</strong> ya no va a poder cambiar nada de {entidadNombre}. Lo que cargó queda, y la afiliación sigue.</>
            : <><strong>{gestion?.otro.nombre}</strong> va a poder cambiar los datos de {entidadNombre}, sumar y dar de baja jugadores, anotarlos en las ligas y cargar entrenamientos. No ve tus estadísticas privadas ni lo que anota tu staff, no carga alineaciones ni confirma resultados, y no puede borrar el equipo. Se lo sacás cuando quieras.</>}
        confirmLabel={gestion?.lado === 'organizacion' ? 'Dejar de administrar' : gestion?.gestiona ? 'Sacar permiso' : 'Dar permiso'}
        variant={gestion?.gestiona ? 'danger' : 'primary'}
        onConfirm={() => {
          const a = gestion;
          setGestion(null);
          if (a) void hacer(() => cambiarGestion(a, !a.gestiona), () => (a.gestiona ? 'Permiso terminado' : `${a.otro.nombre} ya puede administrar tu equipo`));
        }}
        onCancel={() => setGestion(null)}
      />

      <ConfirmModal
        isOpen={!!cortando}
        title="Cortar la afiliación"
        message={<>Termina la afiliación entre <strong>{entidadNombre}</strong> y <strong>{cortando?.otro.nombre}</strong>. Las ligas ya inscriptas siguen igual; para las próximas va a hacer falta una invitación.</>}
        confirmLabel="Cortar"
        variant="danger"
        onConfirm={() => {
          const a = cortando;
          setCortando(null);
          if (a) void hacer(() => terminarAfiliacion(a), () => 'Afiliación terminada');
        }}
        onCancel={() => setCortando(null)}
      />
    </section>
  );
}
