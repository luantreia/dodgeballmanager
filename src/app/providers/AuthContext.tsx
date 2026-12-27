import type { ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  login as loginRequest,
  register as registerRequest,
  getProfile,
} from '../../features/auth/services/authService';
import type { Usuario } from '../../shared/utils/types/types';
import { identificarUsuario } from '../../shared/observabilidad/sentry';
import {
  alVolverALaApp,
  cerrarSesionCompartida,
  compartirSesion,
  cuentaGuardada,
  marcarSesionCompartida,
  reiniciarSiCambioLaCuenta,
  sincronizarSesion,
} from '../../shared/utils/sesionCompartida';

type AuthContextValue = {
  user: Usuario | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (nombre: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_STORAGE_KEY = 'overtime_token';
const REFRESH_TOKEN_STORAGE_KEY = 'overtime_refresh_token';

/** Los tokens que acaba de dejar la sesión compartida: al cambiar de cuenta se borra todo lo demás. */
const limpiarDatosDeOtraCuenta = () => {
  const tokens = [getStoredToken(), getStoredRefreshToken()];
  limpiarSesionPersistida();
  setStoredToken(tokens[0]);
  setStoredRefreshToken(tokens[1]);
  marcarSesionCompartida();
};

/**
 * Todo lo que la app persiste por sesión vive bajo este prefijo y se borra junto con los
 * tokens. Es un panel que rota entre DTs del mismo club en un celular compartido: si al
 * cerrar sesión queda el equipo seleccionado del usuario anterior, el siguiente entra
 * mirando —y editando— datos que no son suyos.
 */
const SESSION_STORAGE_PREFIX = 'overtime_';

const limpiarSesionPersistida = () => {
  const claves: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const clave = localStorage.key(i);
    if (clave?.startsWith(SESSION_STORAGE_PREFIX)) claves.push(clave);
  }
  claves.forEach((clave) => localStorage.removeItem(clave));
};

const getStoredToken = () => localStorage.getItem(TOKEN_STORAGE_KEY);
const getStoredRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);

const setStoredToken = (token: string | null) => {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    return;
  }
  localStorage.removeItem(TOKEN_STORAGE_KEY);
};

const setStoredRefreshToken = (token: string | null) => {
  if (token) {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
    return;
  }
  localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
};

type AuthProviderProps = {
  children: ReactNode;
};

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [, setRefreshToken] = useState<string | null>(() => getStoredRefreshToken());
  // Al abrir se espera a saber de quién es la sesión: pudo cambiar la cuenta en otra app, y mostrar
  // la guardada acá dejaría ver los datos de la persona anterior.
  const [buscandoSesion, setBuscandoSesion] = useState<boolean>(true);
  const usuarioActual = useRef<string | null>(null);
  usuarioActual.current = user?.id ?? null;

  const handleProfileLoad = useCallback(async () => {
    try {
      setLoading(true);
      const profile = await getProfile();
      setUser(profile);
      setError(null);
    } catch (err) {
      console.error(err);
      // Solo un rechazo de credenciales cierra la sesión. El backend vive en el plan free de
      // Render: un cold start devuelve 502/504 o directamente corta la conexión, y tratar eso
      // como "token inválido" expulsaba al usuario cada vez que abría la app tras un rato.
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 403) {
        limpiarSesionPersistida();
        setUser(null);
        setToken(null);
        setRefreshToken(null);
      } else {
        setError('No pudimos verificar tu sesión. Revisá tu conexión y reintentá.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (buscandoSesion) return;
    if (token) {
      void handleProfileLoad();
    } else {
      setLoading(false);
    }
  }, [handleProfileLoad, token, buscandoSesion]);

  /** Toma la sesión abierta (o cerrada) desde otra app de Overtime. */
  useEffect(() => {
    const sincronizar = async () => {
      const cuentaAnterior = cuentaGuardada();
      const resultado = await sincronizarSesion<Usuario>();
      if (cuentaAnterior && resultado.tipo === 'abierta' && cuentaAnterior !== cuentaGuardada()) limpiarDatosDeOtraCuenta();
      if (reiniciarSiCambioLaCuenta(usuarioActual.current)) return;
      // Misma cuenta: sólo se renovaron los tokens guardados. Tocar el estado recargaría la pantalla
      // y se perdería lo que se esté cargando.
      if (resultado.tipo === 'abierta' && resultado.sesion.user.id !== usuarioActual.current) {
        const { sesion } = resultado;
        setToken(sesion.accessToken);
        setRefreshToken(sesion.refreshToken);
        setUser(sesion.user);
        setError(null);
      }
      if (resultado.tipo === 'cerrada') {
        limpiarSesionPersistida();
        setUser(null);
        setToken(null);
        setRefreshToken(null);
      }
    };
    void sincronizar().finally(() => setBuscandoSesion(false));
    return alVolverALaApp(() => void sincronizar());
  }, []);

  /**
   * Un efecto que sigue al estado, en vez de avisarle a Sentry en cada uno de los siete lugares
   * donde `user` cambia (login, registro, carga de perfil, logout y los tres catch). Una sola
   * fuente no se puede desincronizar: si mañana aparece otra transición, esta queda cubierta.
   */
  useEffect(() => {
    identificarUsuario(user ? { id: user.id, rol: user.rol } : null);
  }, [user]);

  const login = useCallback(async (email: string, password: string) => {
    try {
      setLoading(true);
      const { accessToken, refreshToken: rt, user } = await loginRequest({ email, password });
      setStoredToken(accessToken);
      setStoredRefreshToken(rt);
      compartirSesion(rt);
      setToken(accessToken);
      setRefreshToken(rt ?? null);
      setUser(user);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Credenciales inválidas o servicio no disponible');
      limpiarSesionPersistida();
      setUser(null);
      setToken(null);
      setRefreshToken(null);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (nombre: string, email: string, password: string) => {
    try {
      setLoading(true);
      const { accessToken, refreshToken: rt, user } = await registerRequest({ nombre, email, password });
      setStoredToken(accessToken);
      setStoredRefreshToken(rt);
      compartirSesion(rt);
      setToken(accessToken);
      setRefreshToken(rt ?? null);
      setUser(user);
      setError(null);
    } catch (err) {
      console.error(err);
      limpiarSesionPersistida();
      setUser(null);
      setToken(null);
      setRefreshToken(null);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    limpiarSesionPersistida();
    cerrarSesionCompartida(); // después de limpiar: guarda si quedó pendiente avisarle al servidor
    setUser(null);
    setToken(null);
    setRefreshToken(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await handleProfileLoad();
  }, [handleProfileLoad]);

  const value = useMemo(
    () => ({
      user,
      loading: loading || buscandoSesion,
      error,
      isAuthenticated: Boolean(user),
      token: buscandoSesion ? null : token,
      login,
      register,
      logout,
      refreshProfile,
    }),
    [user, loading, buscandoSesion, error, token, login, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
};

export const useToken = () => {
  const { token } = useAuth();
  return token;
};
