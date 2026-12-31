import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { socket } from '../../../shared/services/socket';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { useToken } from '../../../app/providers/AuthContext';
import {
  listarAvisos,
  marcarAvisoLeido,
  marcarTodosLeidos,
  type Aviso,
} from '../services/avisosService';

/** Evento de Overtime para un aviso nuevo, emitido al room del usuario. */
const EVENTO_NUEVO = 'notificacion:nueva';
const CANTIDAD_EN_PANEL = 10;

type Oyente = (aviso: Aviso) => void;

type AvisosValue = {
  avisos: Aviso[];
  noLeidas: number;
  /** Vuelve a pedir la lista: los pedidos que ya resolvió otro dejan de aparecer. */
  refrescar: () => Promise<void>;
  marcarLeido: (id: string) => Promise<void>;
  marcarTodos: () => Promise<void>;
  /** Llama a `fn` por cada aviso nuevo en vivo. Devuelve la función para dejar de escuchar. */
  suscribir: (fn: Oyente) => () => void;
};

const AvisosContext = createContext<AvisosValue | undefined>(undefined);

/**
 * Dueño de la conexión de avisos. Hay UNA sola conexión de socket para toda la app (la
 * compartida de `shared/services/socket`): este provider la conecta con el token en el handshake
 * y la corta en logout. Los demás componentes leen de acá en vez de abrir la suya.
 */
export const AvisosProvider = ({ children }: { children: ReactNode }) => {
  const token = useToken();
  const { addToast } = useToast();
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const oyentes = useRef(new Set<Oyente>());

  // addToast puede cambiar de identidad entre renders; el socket no debe reengancharse por eso.
  const toastRef = useRef(addToast);
  useEffect(() => {
    toastRef.current = addToast;
  }, [addToast]);

  const cargar = useCallback(async () => {
    try {
      const r = await listarAvisos(CANTIDAD_EN_PANEL);
      setAvisos(r.items);
      setNoLeidas(r.noLeidas);
    } catch {
      // Sin red la campana queda con lo último que tenía; no hay nada que avisar.
    }
  }, []);

  useEffect(() => {
    if (!token) {
      socket.disconnect();
      setAvisos([]);
      setNoLeidas(0);
      return;
    }

    // Con cada token nuevo se reconecta: el handshake sólo mira el token al conectar.
    socket.auth = { token };
    if (socket.connected) socket.disconnect();

    // Al (re)conectar se pide la lista de nuevo: lo que llegó mientras estaba caída se recupera.
    const alConectar = () => {
      void cargar();
    };

    const alNuevo = (aviso: Aviso) => {
      setAvisos((prev) => [aviso, ...prev.filter((a) => a._id !== aviso._id)].slice(0, CANTIDAD_EN_PANEL));
      setNoLeidas((n) => n + 1);
      oyentes.current.forEach((fn) => fn(aviso));
      toastRef.current({
        type: aviso.tipo === 'entrenamiento-respuesta' ? 'warning' : 'info',
        title: aviso.titulo,
        message: aviso.mensaje,
      });
    };

    socket.on('connect', alConectar);
    socket.on(EVENTO_NUEVO, alNuevo);
    void cargar();
    socket.connect();

    return () => {
      socket.off('connect', alConectar);
      socket.off(EVENTO_NUEVO, alNuevo);
    };
  }, [token, cargar]);

  const marcarLeido = useCallback(
    async (id: string) => {
      let eraNoLeida = false;
      setAvisos((prev) =>
        prev.map((a) => {
          if (a._id === id && !a.leida) eraNoLeida = true;
          return a._id === id ? { ...a, leida: true } : a;
        })
      );
      if (eraNoLeida) setNoLeidas((n) => Math.max(0, n - 1));
      try {
        await marcarAvisoLeido(id);
      } catch {
        void cargar();
      }
    },
    [cargar]
  );

  const marcarTodos = useCallback(async () => {
    setAvisos((prev) => prev.map((a) => ({ ...a, leida: true })));
    setNoLeidas(0);
    try {
      await marcarTodosLeidos();
    } catch {
      void cargar();
    }
  }, [cargar]);

  const suscribir = useCallback((fn: Oyente) => {
    oyentes.current.add(fn);
    return () => {
      oyentes.current.delete(fn);
    };
  }, []);

  const value = useMemo(
    () => ({ avisos, noLeidas, refrescar: cargar, marcarLeido, marcarTodos, suscribir }),
    [avisos, noLeidas, cargar, marcarLeido, marcarTodos, suscribir]
  );

  return <AvisosContext.Provider value={value}>{children}</AvisosContext.Provider>;
};

export const useAvisos = (): AvisosValue => {
  const ctx = useContext(AvisosContext);
  if (!ctx) throw new Error('useAvisos debe usarse dentro de AvisosProvider');
  return ctx;
};

/**
 * Escucha los avisos nuevos mientras el componente está montado. Sirve para refrescar la pantalla
 * que muestra algo afectado (por ejemplo, las respuestas de un entrenamiento).
 */
export const useAvisoNuevoListener = (fn: Oyente) => {
  const { suscribir } = useAvisos();
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);
  useEffect(() => suscribir((aviso) => fnRef.current(aviso)), [suscribir]);
};
