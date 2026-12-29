import { useCallback, useEffect, useState } from 'react';
import { Tabs } from 'overtime-kit';
import ModalBase from '../../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../../shared/components/Toast/ToastProvider';
import { formatDateTime } from '../../../../shared/utils/formatDate';
import { ETIQUETAS, NIVELES } from '../../../entrenamientos/services/seguimientoService';
import {
  enviarConvocatoria,
  getConvocatoria,
  guardarConvocatoria,
  pasarAAlineacion,
  recordarConvocatoria,
  responderPorJugador,
  type Convocatoria,
  type DatosConvocatoria,
  type FilaConvocatoria,
  type Respuesta,
} from '../../services/convocatoriaService';
import PanelRival from '../convocatoria/PanelRival';

type Props = { equipoId: string; partidoId: string; puedeEditar: boolean; onClose: () => void };

const BTN = 'min-h-[44px] rounded-lg px-4 text-sm font-semibold transition disabled:opacity-50';
const PRI = `${BTN} bg-brand-600 text-white hover:bg-brand-700`;
const SEC = `${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;

const RESPUESTA: Record<Respuesta, { label: string; clase: string }> = {
  voy: { label: 'Va', clase: 'bg-emerald-100 text-emerald-800' },
  no_voy: { label: 'No va', clase: 'bg-rose-100 text-rose-800' },
  sin_respuesta: { label: 'Sin responder', clase: 'bg-slate-100 text-slate-700' },
};

const ids = (c: Convocatoria | null, lugar: FilaConvocatoria['lugar']) =>
  (c?.jugadores ?? []).filter((j) => j.lugar === lugar).map((j) => j.jugadorId);

/** A quién cita el DT, quién contestó y cómo viene el rival. Privado del equipo. */
const ModalConvocatoria = ({ equipoId, partidoId, puedeEditar, onClose }: Props) => {
  const { addToast } = useToast();
  const [datos, setDatos] = useState<DatosConvocatoria | null>(null);
  const [error, setError] = useState(false);
  const [pestana, setPestana] = useState<'lista' | 'rival'>('lista');
  const [convocados, setConvocados] = useState<string[]>([]);
  const [espera, setEspera] = useState<string[]>([]);
  const [indicaciones, setIndicaciones] = useState('');
  const [compartirRival, setCompartirRival] = useState(false);
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const mostrar = useCallback((c: Convocatoria | null) => {
    setDatos((prev) => (prev ? { ...prev, convocatoria: c } : prev));
    setConvocados(ids(c, 'convocado'));
    setEspera(ids(c, 'espera'));
    setIndicaciones(c?.indicaciones ?? '');
    setCompartirRival(c?.compartirRival ?? false);
    setSucio(false);
  }, []);

  useEffect(() => {
    let cancelado = false;
    getConvocatoria({ equipo: equipoId, partido: partidoId })
      .then((d) => {
        if (cancelado) return;
        setDatos(d);
        mostrar(d.convocatoria);
      })
      .catch(() => !cancelado && setError(true));
    return () => {
      cancelado = true;
    };
  }, [equipoId, partidoId, mostrar]);

  const clave = { equipo: equipoId, partido: partidoId };
  const conv = datos?.convocatoria ?? null;
  const enviada = conv?.estado === 'enviada';
  const pendiente = datos?.partido.estado === 'programado' && new Date(datos.partido.fecha).getTime() > Date.now();
  const editable = puedeEditar && Boolean(pendiente);
  const filaDe = new Map((conv?.jugadores ?? []).map((j) => [j.jugadorId, j]));
  const plantel = new Map((datos?.plantel ?? []).map((j) => [j.jugadorId, j]));
  const nombre = (id: string) => plantel.get(id)?.jugador ?? 'Ya no está en el plantel';
  const van = convocados.filter((id) => filaDe.get(id)?.respuesta === 'voy').length;
  const faltan = convocados.filter((id) => (filaDe.get(id)?.respuesta ?? 'sin_respuesta') === 'sin_respuesta').length;

  const hacer = async (tarea: () => Promise<string>) => {
    setOcupado(true);
    try {
      addToast({ type: 'success', title: 'Listo', message: await tarea() });
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: e instanceof Error ? e.message : 'Probá de nuevo en un momento.' });
    } finally {
      setOcupado(false);
    }
  };

  const mandarLista = (lista = convocados, enEspera = espera) =>
    guardarConvocatoria({ ...clave, convocados: lista, espera: enEspera, indicaciones, compartirRival });

  const guardar = () => hacer(async () => {
    mostrar(await mandarLista());
    return enviada ? 'Avisamos a quienes entraron o salieron de la lista.' : 'Quedó en borrador: todavía no le avisamos a nadie.';
  });
  const enviar = () => hacer(async () => {
    mostrar(await mandarLista());
    mostrar(await enviarConvocatoria(clave));
    return 'Les avisamos a los convocados que tienen cuenta.';
  });
  const reemplazar = (sale: string, entra: string) => hacer(async () => {
    mostrar(await mandarLista(convocados.map((id) => (id === sale ? entra : id)), espera.filter((id) => id !== entra)));
    return `${nombre(entra)} entra por ${nombre(sale)}.`;
  });
  const responder = (jugador: string, respuesta: Respuesta) => hacer(async () => {
    const nueva = await responderPorJugador({ ...clave, jugador, respuesta });
    // Sólo cambian las respuestas: la lista que el DT esté armando no se toca.
    setDatos((prev) => (prev ? { ...prev, convocatoria: nueva } : prev));
    return `Respuesta de ${nombre(jugador)} guardada.`;
  });

  const poner = (id: string, lugar: 'convocado' | 'espera' | null) => {
    setSucio(true);
    setConvocados((prev) => [...prev.filter((x) => x !== id), ...(lugar === 'convocado' ? [id] : [])]);
    setEspera((prev) => [...prev.filter((x) => x !== id), ...(lugar === 'espera' ? [id] : [])]);
  };

  const libres = (datos?.plantel ?? []).filter((j) => !convocados.includes(j.jugadorId) && !espera.includes(j.jugadorId));

  const senales = (id: string) => {
    const j = plantel.get(id);
    if (!j) return null;
    return (
      <span className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
        {j.estadoFisico && (
          <span className="inline-flex items-center gap-1">
            <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${NIVELES[j.estadoFisico.nivel].punto}`} />
            {j.estadoFisico.nota || NIVELES[j.estadoFisico.nivel].label}
          </span>
        )}
        {j.asistencia !== null && <span>Entrena {Math.round(j.asistencia * 100)}%</span>}
        {j.etiquetas.length > 0 && <span>{j.etiquetas.map((e) => ETIQUETAS[e]).join(', ')}</span>}
        {!j.tieneCuenta && <span>Sin cuenta: avisale vos</span>}
      </span>
    );
  };

  return (
    <ModalBase
      isOpen
      onClose={onClose}
      size="lg"
      title={`Convocatoria${datos?.partido.rival ? ` vs ${datos.partido.rival}` : ''}`}
      subtitle={datos ? [formatDateTime(datos.partido.fecha), datos.partido.lugar].filter(Boolean).join(' · ') : undefined}
      hasUnsavedChanges={sucio}
      unsavedMessage="Cambiaste la convocatoria y no la guardaste. ¿Cerrar y perder los cambios?"
      footer={
        datos && editable && pestana === 'lista' ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {!enviada && (
              <button type="button" className={SEC} disabled={ocupado || !sucio} onClick={() => void guardar()}>Guardar borrador</button>
            )}
            {enviada ? (
              <button type="button" className={PRI} disabled={ocupado || !sucio || convocados.length === 0} onClick={() => void guardar()}>Guardar cambios</button>
            ) : (
              <button
                type="button"
                className={PRI}
                disabled={ocupado || convocados.length === 0 || !datos.partido.fechaConfirmada}
                onClick={() => void enviar()}
              >
                Enviar a {convocados.length}
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      {error ? (
        <p role="alert" className="py-8 text-center text-sm text-rose-700">No pudimos cargar la convocatoria. Cerrá y probá de nuevo.</p>
      ) : !datos ? (
        <p className="py-8 text-center text-sm text-slate-500">Cargando…</p>
      ) : (
        <div className="space-y-4">
          <Tabs
            aria-label="Secciones de la convocatoria"
            variante="segmentado"
            fullWidth
            items={[{ id: 'lista', label: 'Lista' }, { id: 'rival', label: 'Rival' }]}
            value={pestana}
            onChange={setPestana}
            className="[&>button]:min-h-[44px]"
          />

          {pestana === 'rival' ? (
            <PanelRival equipoId={equipoId} rival={datos.rival} puedeEditar={puedeEditar} />
          ) : (
            <>
              {conv?.estado === 'cerrada' && (
                <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">El partido se canceló o suspendió: la convocatoria quedó cerrada.</p>
              )}
              {!datos.partido.fechaConfirmada && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  El partido no tiene fecha confirmada. Podés armar la lista, pero no enviarla todavía.
                </p>
              )}
              {enviada && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  <span><strong>{van}</strong> van · <strong>{faltan}</strong> sin responder</span>
                  {editable && (
                    <span className="flex flex-wrap gap-2">
                      {faltan > 0 && (
                        <button type="button" className={SEC} disabled={ocupado} onClick={() => void hacer(async () => {
                          const { enviados } = await recordarConvocatoria(clave);
                          return enviados > 0 ? `Avisamos a ${enviados}.` : 'Los que faltan no tienen cuenta: avisales vos.';
                        })}>
                          Recordarles
                        </button>
                      )}
                      {!datos.partido.esCompetencia && van > 0 && (
                        <button type="button" className={SEC} disabled={ocupado} onClick={() => void hacer(async () => {
                          const { agregados } = await pasarAAlineacion(clave);
                          return agregados > 0 ? `${agregados} pasaron a la alineación.` : 'Ya estaban todos en la alineación.';
                        })}>
                          Pasar a la alineación
                        </button>
                      )}
                    </span>
                  )}
                </div>
              )}

              <section aria-label="Convocados">
                <h3 className="mb-1 text-sm font-semibold text-slate-900">Convocados ({convocados.length})</h3>
                {convocados.length === 0 ? (
                  <p className="text-sm text-slate-500">Todavía no elegiste a nadie.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {convocados.map((id) => {
                      const fila = filaDe.get(id);
                      const respuesta = fila?.lugar === 'convocado' ? fila.respuesta : 'sin_respuesta';
                      return (
                        <li key={id} className="flex flex-wrap items-center gap-2 py-2">
                          <div className="min-w-0 flex-1 [@media(max-width:359px)]:basis-full">
                            <p className="text-sm font-medium text-slate-900">{nombre(id)}</p>
                            {senales(id)}
                            {fila?.motivo ? <p className="text-xs text-slate-600">Motivo: {fila.motivo}</p> : null}
                            {fila?.porStaff ? <p className="text-xs text-slate-500">Cargado por el staff</p> : null}
                            {fila?.respuestaPrevia && respuesta === 'sin_respuesta' ? (
                              <p className="text-xs text-slate-500">Antes del cambio de fecha: {RESPUESTA[fila.respuestaPrevia].label.toLowerCase()}</p>
                            ) : null}
                          </div>
                          {enviada && fila?.lugar === 'convocado' && (editable ? (
                            <select
                              aria-label={`Respuesta de ${nombre(id)}`}
                              value={respuesta}
                              disabled={ocupado}
                              onChange={(e) => void responder(id, e.target.value as Respuesta)}
                              className={`min-h-[44px] rounded-lg border-0 pl-3 pr-9 text-sm font-semibold ${RESPUESTA[respuesta].clase}`}
                            >
                              {(Object.keys(RESPUESTA) as Respuesta[]).map((r) => <option key={r} value={r}>{RESPUESTA[r].label}</option>)}
                            </select>
                          ) : (
                            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${RESPUESTA[respuesta].clase}`}>{RESPUESTA[respuesta].label}</span>
                          ))}
                          {editable && (
                            <button type="button" onClick={() => poner(id, null)} aria-label={`Sacar a ${nombre(id)}`} className="min-h-[44px] rounded-lg px-3 text-sm font-medium text-rose-700 hover:bg-rose-50">
                              Sacar
                            </button>
                          )}
                          {editable && enviada && respuesta === 'no_voy' && espera.length > 0 && (
                            <button type="button" disabled={ocupado} onClick={() => void reemplazar(id, espera[0])} className={`${PRI} w-full`}>
                              Convocar a {nombre(espera[0])} en su lugar
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {(editable || espera.length > 0) && (
                <section aria-label="Lista de espera">
                  <h3 className="text-sm font-semibold text-slate-900">En espera ({espera.length})</h3>
                  <p className="mb-1 text-xs text-slate-500">Opcional y en orden. Ellos no se enteran hasta que los convoques.</p>
                  <ol className="divide-y divide-slate-100">
                    {espera.map((id, i) => (
                      <li key={id} className="flex flex-wrap items-center gap-2 py-2">
                        <div className="min-w-0 flex-1 [@media(max-width:359px)]:basis-full">
                          <p className="text-sm font-medium text-slate-900">{i + 1}. {nombre(id)}</p>
                          {senales(id)}
                        </div>
                        {editable && (
                          <>
                            <button type="button" className={SEC} onClick={() => poner(id, 'convocado')}>Convocar</button>
                            <button type="button" onClick={() => poner(id, null)} aria-label={`Sacar a ${nombre(id)} de la espera`} className="min-h-[44px] rounded-lg px-3 text-sm font-medium text-rose-700 hover:bg-rose-50">Sacar</button>
                          </>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {editable && libres.length > 0 && (
                <section aria-label="Resto del plantel">
                  <h3 className="mb-1 text-sm font-semibold text-slate-900">Resto del plantel ({libres.length})</h3>
                  <ul className="divide-y divide-slate-100">
                    {libres.map((j) => (
                      <li key={j.jugadorId} className="flex flex-wrap items-center gap-2 py-2">
                        <div className="min-w-0 flex-1 [@media(max-width:359px)]:basis-full">
                          <p className="text-sm font-medium text-slate-900">{j.jugador}</p>
                          {senales(j.jugadorId)}
                        </div>
                        <button type="button" className={SEC} aria-label={`Convocar a ${j.jugador}`} onClick={() => poner(j.jugadorId, 'convocado')}>Convocar</button>
                        <button type="button" className={SEC} aria-label={`Poner en espera a ${j.jugador}`} onClick={() => poner(j.jugadorId, 'espera')}>Espera</button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <label className="block text-sm font-semibold text-slate-900">
                Indicaciones para los convocados
                <textarea
                  rows={3}
                  maxLength={1000}
                  readOnly={!editable}
                  value={indicaciones}
                  placeholder="Ej.: llegar 18:30 con la camiseta negra"
                  onChange={(e) => {
                    setSucio(true);
                    setIndicaciones(e.target.value);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={compartirRival}
                  disabled={!editable}
                  onChange={(e) => {
                    setSucio(true);
                    setCompartirRival(e.target.checked);
                  }}
                  className="h-5 w-5"
                />
                Compartir el resumen del rival con los convocados (tus notas no se comparten)
              </label>
            </>
          )}
        </div>
      )}
    </ModalBase>
  );
};

export default ModalConvocatoria;
