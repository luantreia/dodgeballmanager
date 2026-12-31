const SAFE_FALLBACK = 'Sin fecha';

const parseDate = (isoDate: string): Date | null => {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDateTime = (isoDate: string, locale: string = 'es-AR'): string => {
  const date = parseDate(isoDate);
  if (!date) return SAFE_FALLBACK;

  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

/** Día de un contrato (se guarda sólo el día, en UTC): "01/12/2026", o "—". */
export const formatDia = (isoDate?: string | null): string => {
  const date = parseDate(isoDate ?? '');
  return date ? date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }) : '—';
};

const pad = (valor: number): string => String(valor).padStart(2, '0');

/** Parte local `YYYY-MM-DD` de un ISO. Ojo: `iso.split('T')[0]` devuelve el día EN UTC. */
export const toLocalDatePart = (isoDate?: string | null): string => {
  const date = parseDate(isoDate ?? '');
  if (!date) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
