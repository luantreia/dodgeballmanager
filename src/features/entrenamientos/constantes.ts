import type { DiaSemana, EntrenamientoTipo } from './services/entrenamientoService';

export const TIPOS: Array<{ valor: EntrenamientoTipo; label: string }> = [
  { valor: 'general', label: 'General' },
  { valor: 'fisico', label: 'Físico' },
  { valor: 'tactico', label: 'Táctico' },
  { valor: 'tecnico', label: 'Técnico' },
  { valor: 'amistoso_interno', label: 'Amistoso interno' },
  { valor: 'otro', label: 'Otro' },
];
export const nombreDeTipo = (tipo: EntrenamientoTipo) => TIPOS.find((t) => t.valor === tipo)?.label ?? tipo;

export const porcentaje = (valor: number | null) => (valor === null ? '—' : `${Math.round(valor * 100)}%`);

/** Semáforo del porcentaje de asistencia. Un número suelto no dice si está bien o mal. */
export const claseAsistencia = (valor: number | null): string => {
  if (valor === null) return 'text-muted';
  if (valor >= 0.85) return 'text-emerald-700';
  if (valor >= 0.6) return 'text-amber-700';
  return 'text-rose-700';
};

/** De lunes a domingo; `js` es el número de `Date.getDay()`. */
export const DIAS: Array<{ valor: DiaSemana; corto: string; label: string; plural: string; js: number }> = [
  { valor: 'lunes', corto: 'Lun', label: 'Lunes', plural: 'Los lunes', js: 1 },
  { valor: 'martes', corto: 'Mar', label: 'Martes', plural: 'Los martes', js: 2 },
  { valor: 'miercoles', corto: 'Mié', label: 'Miércoles', plural: 'Los miércoles', js: 3 },
  { valor: 'jueves', corto: 'Jue', label: 'Jueves', plural: 'Los jueves', js: 4 },
  { valor: 'viernes', corto: 'Vie', label: 'Viernes', plural: 'Los viernes', js: 5 },
  { valor: 'sabado', corto: 'Sáb', label: 'Sábado', plural: 'Los sábados', js: 6 },
  { valor: 'domingo', corto: 'Dom', label: 'Domingo', plural: 'Los domingos', js: 0 },
];
export const infoDia = (dia: DiaSemana) => DIAS.find((d) => d.valor === dia) ?? DIAS[0];
