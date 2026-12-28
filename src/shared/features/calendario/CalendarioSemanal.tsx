/** Semana con entrenamientos y partidos. Archivo idéntico en DT y Manager. */

export type EventoCalendario = {
  id: string;
  inicio: Date;
  /** Se cargó sólo el día. */
  sinHora?: boolean;
  titulo: string;
  detalle?: string;
  tono: 'entrenamiento' | 'partido';
  /** Se repite todas las semanas. */
  semanal?: boolean;
  cancelado?: boolean;
  /** Todavía no está agendado: sale del horario fijo. */
  previsto?: boolean;
  /** Dato corto al pie: «Vas», «8 van»… */
  marca?: { texto: string; tono: 'bien' | 'mal' | 'pendiente' };
  onClick?: () => void;
};

type Props = {
  /** Lunes de la semana que se muestra. */
  semana: Date;
  onSemana: (lunes: Date) => void;
  eventos: EventoCalendario[];
  cargando?: boolean;
  /** Si está, cada día desde hoy tiene un botón para agregar. */
  onAgregar?: (dia: Date) => void;
  vacio?: string;
};

export const sumarDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** El lunes de esa semana, a las 0 hora local. */
export const lunesDe = (d: Date) => sumarDias(d, -((d.getDay() + 6) % 7));
const mismoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const hora = (d: Date) => d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const rango = (lunes: Date) => {
  const domingo = sumarDias(lunes, 6);
  const mes = (d: Date) => d.toLocaleDateString('es-AR', { month: 'long' });
  return lunes.getMonth() === domingo.getMonth()
    ? `${lunes.getDate()} al ${domingo.getDate()} de ${mes(lunes)}`
    : `${lunes.getDate()} de ${mes(lunes)} al ${domingo.getDate()} de ${mes(domingo)}`;
};

const TONO = {
  entrenamiento: 'border-l-brand-500 bg-brand-50 text-brand-950 hover:bg-brand-100',
  partido: 'border-l-amber-500 bg-amber-50 text-amber-950 hover:bg-amber-100',
};
const MARCA = { bien: 'text-emerald-800', mal: 'text-rose-800', pendiente: 'text-slate-600' };
const FLECHA = 'inline-flex h-11 w-11 items-center justify-center rounded-lg text-xl text-slate-600 hover:bg-slate-100';

const Evento = ({ e }: { e: EventoCalendario }) => {
  const contenido = (
    <>
      <span className="flex items-center gap-1 text-xs font-bold tabular-nums">
        {e.sinHora ? 'Sin hora' : hora(e.inicio)}
        {e.semanal && <span title="Se repite todas las semanas" aria-label="Se repite todas las semanas" role="img">↻</span>}
      </span>
      <span className={`block text-sm font-medium leading-snug ${e.cancelado ? 'line-through' : ''}`}>{e.titulo}</span>
      {e.detalle && <span className="block truncate text-xs text-slate-600">{e.detalle}</span>}
      {e.cancelado
        ? <span className="block text-xs font-semibold text-slate-600">Cancelado</span>
        : e.marca && <span className={`block text-xs font-semibold ${MARCA[e.marca.tono]}`}>{e.marca.texto}</span>}
    </>
  );
  const clase = `block w-full min-w-0 rounded-md border-l-4 px-2 py-1.5 text-left transition ${
    e.cancelado || e.previsto ? 'border-l-slate-300 bg-slate-50 text-slate-600' : TONO[e.tono]
  } ${e.previsto ? 'border border-dashed border-slate-300' : ''}`;
  return e.onClick
    ? <button type="button" onClick={e.onClick} className={`${clase} min-h-[44px]`}>{contenido}</button>
    : <div className={clase}>{contenido}</div>;
};

/** Siete columnas en computadora; en el celular, una lista con los días que tienen algo. */
const CalendarioSemanal = ({ semana, onSemana, eventos, cargando = false, onAgregar, vacio = 'No hay nada esta semana.' }: Props) => {
  const hoy = new Date();
  const inicioDeHoy = sumarDias(hoy, 0);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(semana, i));
  const delDia = (dia: Date) =>
    eventos.filter((e) => mismoDia(e.inicio, dia)).sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
  const sinNada = !cargando && dias.every((d) => delDia(d).length === 0);
  const esEstaSemana = mismoDia(semana, lunesDe(hoy));

  return (
    <div>
      <div className="mb-2 flex items-center gap-1">
        <button type="button" onClick={() => onSemana(sumarDias(semana, -7))} className={FLECHA} aria-label="Semana anterior">‹</button>
        <p className="min-w-0 flex-1 text-center text-sm font-semibold text-slate-900 sm:flex-none sm:px-2" aria-live="polite">{rango(semana)}</p>
        <button type="button" onClick={() => onSemana(sumarDias(semana, 7))} className={FLECHA} aria-label="Semana siguiente">›</button>
        {!esEstaSemana && (
          <button type="button" onClick={() => onSemana(lunesDe(new Date()))} className="min-h-[44px] rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
            Hoy
          </button>
        )}
      </div>

      <ul className={`grid gap-2 md:grid-cols-7 md:gap-1 ${cargando ? 'animate-pulse' : ''}`} aria-busy={cargando}>
        {dias.map((dia) => {
          const lista = delDia(dia);
          const esHoy = mismoDia(dia, hoy);
          const nombre = dia.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
          return (
            <li
              key={dia.toISOString()}
              className={`min-w-0 gap-3 rounded-lg p-2 md:flex md:min-h-[9rem] md:flex-col md:gap-1.5 md:p-1.5 ${
                lista.length ? 'flex' : 'hidden'
              } ${esHoy ? 'bg-brand-50/60 ring-1 ring-brand-300' : 'bg-slate-50'}`}
            >
              <p className="w-11 shrink-0 text-center md:w-auto" aria-label={nombre}>
                <span className={`block text-xs font-semibold capitalize ${esHoy ? 'text-brand-700' : 'text-slate-600'}`}>
                  {dia.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '')}
                </span>
                <span className={`block text-lg font-bold leading-tight tabular-nums ${esHoy ? 'text-brand-700' : 'text-slate-900'}`}>{dia.getDate()}</span>
              </p>
              <div className="min-w-0 flex-1 space-y-1">
                {lista.map((e) => <Evento key={e.id} e={e} />)}
              </div>
              {onAgregar && dia >= inicioDeHoy && (
                <button
                  type="button"
                  onClick={() => onAgregar(dia)}
                  aria-label={`Agregar el ${nombre}`}
                  className="hidden min-h-[32px] w-full rounded-md text-lg leading-none text-slate-500 hover:bg-slate-200 hover:text-slate-800 md:block"
                >
                  +
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {cargando && <p className="py-4 text-center text-sm text-slate-500 md:hidden" role="status">Cargando…</p>}
      {sinNada && <p className="py-4 text-center text-sm text-slate-500">{vacio}</p>}
    </div>
  );
};

export default CalendarioSemanal;
