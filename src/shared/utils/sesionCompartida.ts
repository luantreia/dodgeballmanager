/**
 * Sesión compartida entre las apps de overtimedodgeball.com: se entra en una y las demás ya están
 * adentro; se cierra en una y se cierra en todas.
 *
 * Cada app sigue usando sus tokens del localStorage. Esto sólo los sincroniza con una cookie que
 * maneja el backend (`/api/sesion`) y que ningún script puede leer. Fuera del dominio propio
 * (localhost, vercel.app) no hace nada y el login funciona como siempre.
 *
 * Mismo archivo en cada app: si se cambia acá, cambiarlo en las demás.
 */
const TOKEN = 'overtime_token';
const REFRESH = 'overtime_refresh_token';
/** Esta app ya participa: si la cookie desaparece, es que se cerró sesión en otra app. */
const UNIDA = 'overtime_sesion_compartida';
/** La cookie quedó vieja (se cerró sesión o se cambió de cuenta) y el servidor aún no lo sabe: borrarla antes de leerla. */
const CIERRE_PENDIENTE = 'overtime_cierre_pendiente';

const URL_SESION = 'https://api.overtimedodgeball.com/api/sesion';
const ESPERA_MS = 8000;
const PAUSA_MS = 5 * 1000;
const RENOVAR_ANTES_S = 15 * 24 * 60 * 60;

export type SesionCompartida<U> = { user: U; accessToken: string; refreshToken: string };
export type ResultadoSesion<U> =
  | { tipo: 'igual' }
  | { tipo: 'abierta'; sesion: SesionCompartida<U> }
  | { tipo: 'cerrada' };

const activa = () => /(^|\.)overtimedodgeball\.com$/.test(window.location.hostname);

const pedir = async (method: 'POST' | 'DELETE', body?: object): Promise<Response> => {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ESPERA_MS);
  try {
    return await fetch(URL_SESION, {
      method,
      credentials: 'include',
      keepalive: true, // que llegue aunque se cierre la pestaña
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: corte.signal,
    });
  } finally {
    clearTimeout(reloj);
  }
};

const datosDe = (token: string | null): { sub?: string; exp?: number } => {
  try {
    return JSON.parse(atob((token ?? '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return {};
  }
};

// Los pedidos van de a uno: si un cierre se cruzara con una consulta, la respuesta tardía de la
// consulta volvería a abrir la sesión. `cambios` descarta lo que quedó viejo mientras se esperaba.
let cola: Promise<unknown> = Promise.resolve();
let cambios = 0;
const enCola = <T>(tarea: () => Promise<T>): Promise<T> => {
  const turno = cola.then(tarea, tarea);
  cola = turno.catch(() => undefined);
  return turno;
};

const consultar = async <U>(): Promise<ResultadoSesion<U>> => {
  const alEmpezar = cambios;
  const igual: ResultadoSesion<U> = { tipo: 'igual' };
  try {
    if (localStorage.getItem(CIERRE_PENDIENTE)) {
      if (!(await pedir('DELETE')).ok) return igual;
      localStorage.removeItem(CIERRE_PENDIENTE);
    }

    let resp = await pedir('POST', {});
    if (!resp.ok) return igual;
    let sesion = ((await resp.json()) as { sesion: SesionCompartida<U> | null }).sesion;
    if (cambios !== alEmpezar) return igual;

    if (!sesion) {
      // Sin token local: se cerró en otra pestaña de esta misma app.
      if (localStorage.getItem(UNIDA) || !localStorage.getItem(TOKEN)) {
        [TOKEN, REFRESH, UNIDA].forEach((k) => localStorage.removeItem(k));
        return { tipo: 'cerrada' };
      }
      // Sesión de antes de que existiera la compartida: se la comparte, sin pedir la contraseña.
      const refreshToken = localStorage.getItem(REFRESH);
      if (!refreshToken) return igual;
      resp = await pedir('POST', { refreshToken });
      if (!resp.ok) return igual;
      sesion = ((await resp.json()) as { sesion: SesionCompartida<U> | null }).sesion;
      if (!sesion || cambios !== alEmpezar) return igual;
    }

    localStorage.setItem(UNIDA, '1');
    const local = datosDe(localStorage.getItem(TOKEN));
    const vigente = (local.exp ?? 0) - Date.now() / 1000 > RENOVAR_ANTES_S;
    if (vigente && local.sub === datosDe(sesion.accessToken).sub) return igual;

    localStorage.setItem(TOKEN, sesion.accessToken);
    localStorage.setItem(REFRESH, sesion.refreshToken);
    return { tipo: 'abierta', sesion };
  } catch {
    return igual; // sin conexión o servidor caído: no prueba nada sobre la sesión
  }
};

/** Consulta la sesión del dominio y deja los tokens locales al día. Nunca falla. */
export const sincronizarSesion = <U>(): Promise<ResultadoSesion<U>> =>
  activa() ? enCola(() => consultar<U>()) : Promise.resolve({ tipo: 'igual' });

/** Para la app que borra todo su localStorage al cambiar de cuenta: vuelve a dejar la marca. */
export const marcarSesionCompartida = (): void => localStorage.setItem(UNIDA, '1');

/** Después de iniciar sesión o crear la cuenta en esta app. */
export const compartirSesion = (refreshToken?: string | null): void => {
  if (!activa()) return;
  cambios += 1;
  localStorage.removeItem(UNIDA);
  localStorage.setItem(CIERRE_PENDIENTE, '1');
  void enCola(async () => {
    // Sin refresh token no hay qué compartir, pero sí hay que soltar la sesión de otra persona.
    const resp = refreshToken ? await pedir('POST', { refreshToken }) : await pedir('DELETE');
    if (!resp.ok) return;
    localStorage.removeItem(CIERRE_PENDIENTE);
    if (refreshToken && localStorage.getItem(REFRESH) === refreshToken) localStorage.setItem(UNIDA, '1');
  }).catch(() => undefined);
};

/** Al cerrar sesión: la cierra en todas las apps. */
export const cerrarSesionCompartida = (): void => {
  if (!activa()) return;
  cambios += 1;
  localStorage.removeItem(UNIDA);
  localStorage.setItem(CIERRE_PENDIENTE, '1');
  void enCola(async () => {
    if ((await pedir('DELETE')).ok) localStorage.removeItem(CIERRE_PENDIENTE);
  }).catch(() => undefined);
};

/** De quién son los tokens guardados en esta app. */
export const cuentaGuardada = (): string | null => datosDe(localStorage.getItem(TOKEN)).sub ?? null;

/**
 * Si la pantalla muestra una cuenta y los tokens ya son de otra, empieza de cero: así no queda en
 * memoria ningún dato de la persona anterior, ni vuelve con una respuesta que estaba en camino.
 */
export const reiniciarSiCambioLaCuenta = (enPantalla: string | null): boolean => {
  const guardada = cuentaGuardada();
  if (!activa() || !enPantalla || !guardada || guardada === enPantalla) return false;
  window.location.reload();
  return true;
};

/** Avisa cuando se vuelve a mirar la app: pudo haberse entrado o salido en otra pestaña. */
export const alVolverALaApp = (avisar: () => void): (() => void) => {
  if (!activa()) return () => undefined;
  let ultima = Date.now();
  const alCambiar = () => {
    if (document.visibilityState !== 'visible' || Date.now() - ultima < PAUSA_MS) return;
    ultima = Date.now();
    avisar();
  };
  document.addEventListener('visibilitychange', alCambiar);
  return () => document.removeEventListener('visibilitychange', alCambiar);
};
