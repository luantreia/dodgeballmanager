/**
 * Fecha y hora de un partido: única puerta de entrada para mostrarlas y para guardarlas.
 *
 * `Partido.fecha` guarda dos cosas distintas (misma regla que Overtime-Public):
 *  - un instante real, en UTC, si el partido tiene hora;
 *  - medianoche UTC exacta si se cargó sólo el día. Ahí no hay hora para mostrar, y el día es
 *    el UTC: pasarlo a hora local lo corre al día anterior a las 21:00.
 *
 * Sólo para partidos: un entrenamiento de las 21:00 también cae en medianoche UTC exacta.
 */
type Fecha = string | null | undefined;

const SOLO_DIA = /^\d{4}-\d{2}-\d{2}(T00:00(:00(\.0+)?)?(Z|\+00:00))?$/;
const dos = (n: number): string => String(n).padStart(2, '0');

export const esSoloDia = (fecha: Fecha): boolean => !!fecha && SOLO_DIA.test(fecha);

/** El momento del partido, para ordenar y comparar. Sin hora, es el arranque de ese día. */
export const fechaDePartido = (fecha: Fecha): Date | null => {
  if (!fecha) return null;
  const d = new Date(esSoloDia(fecha) ? `${fecha.slice(0, 10)}T00:00:00` : fecha);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** `YYYY-MM-DD` del día en que se juega. */
export const diaPartido = (fecha: Fecha): string => {
  const d = fechaDePartido(fecha);
  return d ? `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}` : '';
};

/** `HH:mm`, o `undefined` si el partido no tiene hora cargada. */
export const horaPartido = (fecha: Fecha): string | undefined => {
  const d = esSoloDia(fecha) ? null : fechaDePartido(fecha);
  return d ? `${dos(d.getHours())}:${dos(d.getMinutes())}` : undefined;
};

/** "21 nov, 21:00", o "21 nov" sin hora. Suma el año si no es el actual. */
export const formatFechaPartido = (fecha: Fecha, opciones: Intl.DateTimeFormatOptions = {}): string => {
  const d = fechaDePartido(fecha);
  if (!d) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
    ...(esSoloDia(fecha) ? {} : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    ...opciones,
  }).format(d);
};

/** Día y hora locales → lo que se guarda. Sin hora, queda sólo el día. */
export const fechaParaGuardar = (dia: string, hora?: string | null): string => {
  if (!hora) return dia;
  const d = new Date(`${dia}T${hora}`);
  if (Number.isNaN(d.getTime())) return dia;
  // Las 21:00 de Argentina son medianoche UTC exacta: sin este segundo se leería "sin hora".
  if (d.getTime() % 86_400_000 === 0) d.setSeconds(1);
  return d.toISOString();
};

/** Valor para un `<input type="datetime-local">`. Sin hora cargada, muestra 00:00. */
export const valorInputPartido = (fecha: Fecha): string =>
  fechaDePartido(fecha) ? `${diaPartido(fecha)}T${horaPartido(fecha) ?? '00:00'}` : '';

/**
 * Inversa de `valorInputPartido`. Devuelve `undefined` si no se tocó, para que guardar otro dato
 * no le invente una hora. Un partido sin hora al que sólo se le cambia el día sigue sin hora.
 */
export const fechaDesdeInput = (valor: string, original: Fecha): string | undefined => {
  if (!valor || valor === valorInputPartido(original)) return undefined;
  const [dia, hora] = valor.split('T');
  return fechaParaGuardar(dia, esSoloDia(original) && hora === '00:00' ? undefined : hora);
};
