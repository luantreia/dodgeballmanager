// Resumen en palabras de una solicitud: qué se pide, sobre qué, y qué pasa si se aprueba.
//
// Existe porque el detalle mostraba `datosPropuestos` crudo (setId, partidoId, en_juego…) y quien
// aprueba no podía saber de qué partido se trataba. El backend manda `contexto` con los nombres
// ya resueltos (services/contextoSolicitudes.js); acá sólo se arma la oración.
//
// Regla para agregar un tipo: el "si aprobás" tiene que describir lo que hace el backend al
// aprobar (routes/solicitudEdicion.js), no lo que uno supone. Si no está claro, mejor no decirlo.
//
// Este archivo es idéntico en las cinco apps que muestran solicitudes.

import React from 'react';

/** Una línea para la lista de pedidos: sobre quién es, sin tener que abrirlo. */
export function deQuienEs(s: { contexto?: ContextoSolicitud | null }): string {
  const c = s.contexto;
  if (!c) return '';
  if (c.sede) {
    const para = (c.organizacion ?? c.equipo)?.nombre;
    return [c.sede.nombre, para && `la pide ${para}`].filter(Boolean).join(' · ');
  }
  const jugadores = c.jugadores?.length ? `${c.jugadores.length} ${c.jugadores.length === 1 ? 'jugador' : 'jugadores'}` : c.jugador?.nombre;
  const temporada = c.temporada ? [c.temporada.competencia, c.temporada.nombre].filter(Boolean).join(' ') : null;
  return [jugadores, c.equipo?.nombre, temporada, c.partido?.nombre].filter(Boolean).join(' · ');
}

export interface ContextoSolicitud {
  partido: { id: string; local: string | null; visitante: string | null; nombre: string | null; fecha: string | null; competencia: string | null } | null;
  set: { numero: number } | null;
  equipo: { id: string; nombre: string } | null;
  jugador: { id: string; nombre: string | null } | null;
  /** Nombres, cuando el pedido es una lista de buena fe. */
  jugadores?: string[];
  organizacion: { id: string; nombre: string } | null;
  temporada?: { id: string; nombre: string | null; competencia: string | null } | null;
  /** Sólo en reclamos de sedes. */
  sede?: { id: string; nombre: string; direccion?: string | null } | null;
  /** Sólo en reclamos de fichas de jugador. */
  reclamo?: {
    disputa: boolean;
    venceEl: string | null;
    escaladaPor: 'sin_respuesta' | 'desacuerdo' | null;
    respuestaDuenio: string | null;
  } | null;
}

interface SolicitudResumible {
  tipo: string;
  datosPropuestos?: Record<string, any>;
  estado?: string;
  creadoPor?: unknown;
  contexto?: ContextoSolicitud | null;
}

const fechaCorta = (f: string | null) =>
  f ? new Date(f).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric', year: 'numeric' }) : null;

/** "Lobos vs Halcones" (+ competencia y fecha en el detalle). */
export function describirPartido(p: ContextoSolicitud['partido']): string | null {
  if (!p) return null;
  if (p.local && p.visitante) return `${p.local} vs ${p.visitante}`;
  return p.nombre || null;
}

const solicitante = (creadoPor: unknown) =>
  (typeof creadoPor === 'object' && creadoPor && 'nombre' in creadoPor && (creadoPor as { nombre?: string }).nombre) || 'Alguien';

const VISIBILIDAD: Record<string, string> = {
  organizacion: 'solo la organización',
  publica: 'cualquiera, también en el portal público',
};

const B = ({ children }: { children: React.ReactNode }) => <strong className="font-semibold text-slate-900">{children}</strong>;

/** Contacto que deja quien pide crear una organización, como links para escribirle directo. */
const Contacto = ({ c }: { c?: { email?: string; whatsapp?: string; instagram?: string; otro?: string } }) => {
  if (!c || !Object.values(c).some(Boolean)) return null;
  const ig = (c.instagram || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '');
  const link = 'font-medium text-brand-700 underline';
  return (
    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
      <span className="text-slate-500">Contacto:</span>
      {c.whatsapp ? <a className={link} href={`https://wa.me/${c.whatsapp.replace(/[^\d]/g, '')}`} target="_blank" rel="noreferrer">WhatsApp {c.whatsapp}</a> : null}
      {c.email ? <a className={link} href={`mailto:${c.email}`}>{c.email}</a> : null}
      {ig ? <a className={link} href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer">@{ig}</a> : null}
      {c.otro ? <span>{c.otro}</span> : null}
    </span>
  );
};

/** Aprobar una disputa le saca la ficha a su dueño: se confirma antes. */
export function confirmarSiCambiaDuenio(solicitudes: unknown[]): boolean {
  const nombres = (solicitudes as SolicitudResumible[])
    .filter((s) => s.tipo === 'jugador-claim' && s.contexto?.reclamo?.disputa)
    .map((s) => s.contexto?.jugador?.nombre || 'este jugador');
  if (!nombres.length) return true;
  return window.confirm(
    `Si aprobás, el perfil de ${nombres.join(', ')} pasa a la cuenta de quien lo reclama y el dueño actual deja de administrarlo. ¿Aprobar?`,
  );
}

/** Reclamo de una ficha: qué motivo dieron y en manos de quién está. */
const EstadoReclamo = ({ s }: { s: SolicitudResumible }) => {
  const r = s.contexto?.reclamo;
  const motivo = s.datosPropuestos?.motivo;
  const pendiente = !s.estado || s.estado === 'pendiente';
  return (
    <>
      {motivo ? <span className="mt-1 block">Motivo: “{motivo}”</span> : null}
      {r?.respuestaDuenio ? <span className="mt-1 block">El dueño actual respondió: “{r.respuestaDuenio}”</span> : null}
      {r && pendiente ? (
        <span className="mt-1 block font-medium text-amber-800">
          {r.escaladaPor === 'desacuerdo'
            ? 'El dueño actual no está de acuerdo: lo decide un administrador de Overtime.'
            : r.escaladaPor === 'sin_respuesta'
              ? 'Nadie respondió a tiempo: lo decide un administrador de Overtime.'
              : r.venceEl
                ? `${r.disputa ? 'Primero responde el dueño actual' : 'Primero responde quien administra la ficha'}, hasta el ${fechaCorta(r.venceEl)}. Si no, lo decide Overtime.`
                : null}
        </span>
      ) : null}
    </>
  );
};

/** `aviso`: el "si aprobás" es una advertencia (aprobar no hace lo que uno esperaría). */
type Resumen = { que: React.ReactNode; siAprobas?: React.ReactNode; aviso?: boolean };

/**
 * Tipos que al aprobarse no aplican ningún cambio: no tienen rama en el PUT de aprobación y caen
 * en el `else` vacío. Ninguna app los crea hoy, pero /opciones los ofrece. Mejor avisarlo que
 * dejar que alguien apruebe creyendo que cambió algo.
 */
const SIN_EFECTO = new Set([
  'contratoEquipoCompetencia',
  'participacion-temporada-actualizar',
  'jugador-temporada-actualizar',
  'resultadoPartido',
  'estadisticasEquipoSet',
]);

const CAMPOS_REPORTE: Record<string, string> = {
  resultado: 'resultado',
  fecha_hora: 'fecha y hora',
  ubicacion: 'ubicación',
  alineacion: 'alineación',
  sets: 'sets',
  estadisticas: 'estadísticas',
  estado: 'estado del partido',
  nombre: 'nombre del partido',
};

function resumir(s: SolicitudResumible): Resumen | null {
  const c = s.contexto ?? null;
  const d = s.datosPropuestos ?? {};
  const quien = solicitante(s.creadoPor);
  const partido = describirPartido(c?.partido ?? null);
  const enPartido = partido ? <> de <B>{partido}</B></> : null;
  const set = c?.set?.numero ?? (Number.isFinite(Number(d.numeroSet)) ? Number(d.numeroSet) : null);
  const delSet = set != null ? <B>set {set}</B> : <>un set</>;
  const visibilidad = VISIBILIDAD[d.visibilidadObjetivo] ?? VISIBILIDAD.organizacion;
  const equipo = c?.equipo?.nombre;
  const jugador = c?.jugador?.nombre;
  const elJugador = jugador ? <B>{jugador}</B> : <>un jugador</>;
  const alEquipo = equipo ? <B>{equipo}</B> : <>el equipo</>;
  const t = c?.temporada;
  const laTemporada = t?.nombre ? <><B>{t.nombre}</B>{t.competencia ? <> de {t.competencia}</> : null}</> : <>la temporada</>;

  if (SIN_EFECTO.has(s.tipo)) {
    return {
      que: <>{quien} envió una solicitud{partido ? <> sobre <B>{partido}</B></> : null}{equipo && !partido ? <> sobre <B>{equipo}</B></> : null}.</>,
      siAprobas: <>Aprobarla no aplica ningún cambio: este tipo de solicitud todavía no tiene implementación. Si el cambio hace falta, hacelo a mano y aprobala o rechazala para cerrarla.</>,
      aviso: true,
    };
  }

  // `as string`: 'sede-reclamar' todavía no está en los tipos generados (falta `npm run tipos`).
  switch (s.tipo as string) {
    case 'jugador-equipo-crear':
      return {
        que: <>{quien} quiere sumar a {elJugador} a {alEquipo}{d.rol && d.rol !== 'jugador' ? <> como {d.rol}</> : null}{d.numeroCamiseta ? <> con la camiseta {d.numeroCamiseta}</> : null}.</>,
        siAprobas: <>Se crea el contrato{d.fechaInicio ? <> desde el {fechaCorta(d.fechaInicio)}</> : null}. Si ya tiene un contrato con ese equipo que se superpone en fechas, la aprobación falla.</>,
      };
    case 'jugador-equipo-eliminar':
      return { que: <>{quien} quiere dar de baja a {elJugador} de {alEquipo}.</>, siAprobas: <>El contrato queda en baja con fecha de hoy.</> };
    case 'jugador-equipo-editar':
      return { que: <>{quien} quiere cambiar el contrato de {elJugador} en {alEquipo}.</>, siAprobas: <>Se aplican los cambios propuestos (rol, fechas, estado o foto).</> };
    case 'participacion-temporada-crear':
      return { que: <>{quien} quiere inscribir a {alEquipo} en {laTemporada}.</>, siAprobas: <>El equipo queda inscripto en esa temporada.</> };
    case 'participacion-temporada-eliminar':
      return { que: <>{quien} quiere dar de baja a {alEquipo} de {laTemporada}.</>, siAprobas: <>La inscripción del equipo queda en baja.</> };
    case 'jugador-temporada-crear':
      if (Array.isArray(d.jugadorEquipoIds)) {
        const nombres: string[] = s.contexto?.jugadores ?? [];
        return {
          que: <>{quien} mandó la lista de {alEquipo} para {laTemporada}: <B>{d.jugadorEquipoIds.length} {d.jugadorEquipoIds.length === 1 ? 'jugador' : 'jugadores'}</B>{nombres.length ? <> ({nombres.join(', ')})</> : null}.</>,
          siAprobas: <>Quedan todos anotados en esa temporada.</>,
        };
      }
      return { que: <>{quien} quiere sumar a {elJugador} a la lista de {alEquipo} en {laTemporada}.</>, siAprobas: <>El jugador queda en la lista de esa temporada.</> };
    case 'jugador-temporada-eliminar':
      return { que: <>{quien} quiere sacar a {elJugador} de la lista de {alEquipo} en {laTemporada}.</>, siAprobas: <>Queda en baja en esa lista.</> };
    case 'estadisticasJugadorPartido':
      return { que: <>{quien} quiere publicar las estadísticas de {elJugador}{enPartido}.</>, siAprobas: <>Pasan a ser oficiales y las ve {visibilidad}.</> };
    case 'estadisticasEquipoPartido':
      return { que: <>{quien} quiere publicar las estadísticas de {alEquipo}{enPartido}.</>, siAprobas: <>Pasan a ser oficiales y las ve {visibilidad}.</> };
    case 'editarPartidoCompetencia': {
      const campos = Array.isArray(d.camposSolicitados)
        ? d.camposSolicitados.map((k: string) => CAMPOS_REPORTE[k] ?? k).join(', ')
        : null;
      return {
        que: (
          <>
            {quien} reporta un problema{enPartido}{campos ? <> en: <B>{campos}</B></> : null}
            {d.prioridad ? <> (prioridad {d.prioridad})</> : null}.
            {d.mensaje ? <span className="mt-1 block border-l-2 border-slate-300 pl-2 italic text-slate-600">“{d.mensaje}”</span> : null}
          </>
        ),
        siAprobas: <>No cambia nada en el partido: marca el reporte como atendido. La corrección la hacés vos desde el partido.</>,
      };
    }
    case 'estadisticasJugadorSet-lote':
    case 'estadisticasJugadorSet':
      return {
        que: <>{quien} quiere publicar las estadísticas{equipo ? <> de <B>{equipo}</B></> : null} en el {delSet}{enPartido}.</>,
        siAprobas: <>Esas estadísticas pasan a ser oficiales y las ve {visibilidad}.</>,
      };
    case 'estadisticas-set-propuesta':
      return {
        que: <>{quien} propone estadísticas para el {delSet}{enPartido}.</>,
        siAprobas: <>Los números propuestos se cargan como oficiales (todavía no existen) y los ve {visibilidad}.</>,
      };
    case 'estadisticas-partido-propuesta':
      return {
        que: <>{quien} propone los totales de estadísticas{enPartido}, cargados a mano y sin sets.</>,
        siAprobas: <>Esos totales se cargan como oficiales y los ve {visibilidad}.</>,
      };
    case 'resultadoSet': {
      const accion = d.accion;
      if (accion === 'crear') {
        return {
          que: <>{quien} quiere crear el {delSet}{enPartido}.</>,
          siAprobas: <>El set se crea en el partido{d.ganadorSet && d.ganadorSet !== 'pendiente' ? <> con ganador <B>{d.ganadorSet}</B></> : <>, todavía sin ganador</>}.</>,
        };
      }
      if (accion === 'actualizar') {
        return { que: <>{quien} quiere cambiar el {delSet}{enPartido}.</>, siAprobas: <>El set queda con los valores propuestos (ganador, estado o número).</> };
      }
      if (accion === 'eliminar') {
        return { que: <>{quien} quiere borrar el {delSet}{enPartido}.</>, siAprobas: <>El set se elimina del partido.</> };
      }
      return { que: <>{quien} propone un cambio en el {delSet}{enPartido}.</> };
    }
    case 'editarPartidoVideo':
      return { que: <>{quien} quiere agregar el video{enPartido}.</>, siAprobas: <>El video queda asociado al partido.</> };
    case 'planilla-equipo-oficializacion':
      return { que: <>{quien} quiere oficializar la planilla{equipo ? <> de <B>{equipo}</B></> : null}{enPartido}.</> };
    case 'usuario-crear-organizacion':
    case 'usuario-crear-equipo':
    case 'usuario-crear-jugador': {
      const que = { 'usuario-crear-organizacion': 'la organización', 'usuario-crear-equipo': 'el equipo', 'usuario-crear-jugador': 'el jugador' }[s.tipo];
      return {
        que: (
          <>
            {d.nombre ? <>{quien} quiere crear {que} <B>{d.nombre}</B>.</> : <>{quien} quiere crear {que}, pero la solicitud no trae nombre.</>}
            {s.tipo === 'usuario-crear-organizacion' ? <Contacto c={d.contacto} /> : null}
          </>
        ),
        siAprobas: d.nombre ? <>Se crea y {quien} queda como administrador.</> : <>No se puede aprobar sin nombre: rechazala y pedí que la vuelva a cargar.</>,
      };
    }
    case 'usuario-solicitar-admin-equipo':
      return { que: <>{quien} quiere administrar el equipo {equipo ? <B>{equipo}</B> : null}.</>, siAprobas: <>Pasa a ser administrador del equipo.</> };
    case 'usuario-solicitar-admin-jugador':
      return { que: <>{quien} quiere administrar el perfil de {c?.jugador?.nombre ? <B>{c.jugador.nombre}</B> : 'un jugador'}.<EstadoReclamo s={s} /></>, siAprobas: <>Pasa a ser administrador de ese perfil. El dueño no cambia.</> };
    case 'usuario-solicitar-admin-organizacion':
      return { que: <>{quien} quiere administrar la organización {c?.organizacion?.nombre ? <B>{c.organizacion.nombre}</B> : null}.</>, siAprobas: <>Pasa a ser administrador de la organización.</> };
    case 'jugador-claim':
      return {
        que: <>{quien} dice que el perfil de {c?.jugador?.nombre ? <B>{c.jugador.nombre}</B> : 'este jugador'} es suyo{c?.reclamo?.disputa ? ', pero ya tiene dueño' : ''}.<EstadoReclamo s={s} /></>,
        siAprobas: c?.reclamo?.disputa
          ? <>El perfil pasa a su cuenta y el dueño actual deja de administrarlo.</>
          : <>El perfil queda vinculado a su cuenta.</>,
      };
    case 'sede-reclamar': {
      const sede = c?.sede?.nombre;
      const para = d.reclamaPara === 'equipo' ? c?.equipo?.nombre : c?.organizacion?.nombre;
      return {
        que: <>{quien} pide que la sede {sede ? <B>{sede}</B> : null} sea de {para ? <B>{para}</B> : d.reclamaPara === 'equipo' ? 'su equipo' : 'su organización'}.</>,
        siAprobas: <>Pasa a ser el dueño de la sede (reemplaza al actual, si tenía) y {quien} queda como administrador.</>,
      };
    }
    default:
      return null;
  }
}

/** Datos de ubicación que acompañan al resumen: competencia y fecha del partido. */
function ubicacion(c: ContextoSolicitud | null | undefined): string | null {
  const p = c?.partido;
  if (!p) return null;
  return [p.competencia, fechaCorta(p.fecha)].filter(Boolean).join(' · ') || null;
}

export const ResumenSolicitud: React.FC<{ solicitud: SolicitudResumible }> = ({ solicitud }) => {
  const r = resumir(solicitud);
  if (!r) return null;
  const donde = ubicacion(solicitud.contexto);
  return (
    <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
      <p>{r.que}</p>
      {donde ? <p className="text-xs text-slate-500">{donde}</p> : null}
      {r.siAprobas ? (
        r.aviso ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-sm text-amber-900">
            <span className="font-semibold">Ojo: </span>
            {r.siAprobas}
          </p>
        ) : (
          <p className="text-sm">
            <span className="font-semibold text-emerald-800">Si aprobás: </span>
            {r.siAprobas}
          </p>
        )
      ) : null}
    </div>
  );
};

/** ¿Este campo de datosPropuestos es un id o lista de ids? No le dice nada a quien aprueba. */
export const esCampoTecnico = (clave: string, valor: unknown) =>
  /(^|[a-z])Id$|Ids$|^_id$|^__v$/.test(clave) ||
  (typeof valor === 'string' && /^[0-9a-f]{24}$/i.test(valor)) ||
  (Array.isArray(valor) && valor.every((v) => typeof v === 'string' && /^[0-9a-f]{24}$/i.test(v)));

const VALORES: Record<string, string> = {
  en_juego: 'En juego',
  finalizado: 'Finalizado',
  suspendido: 'Suspendido',
  pendiente: 'Pendiente',
  programado: 'Programado',
  cancelado: 'Cancelado',
  organizacion: 'Solo la organización',
  publica: 'Pública',
  crear: 'Crear',
  actualizar: 'Actualizar',
  eliminar: 'Eliminar',
  local: 'Local',
  visitante: 'Visitante',
};

/** "visibilidadObjetivo" → "Visibilidad objetivo"; "captura-estadistica" → "Captura estadistica". */
export const humanizar = (s: string) => {
  const t = s.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export const valorLegible = (v: string) => VALORES[v] ?? (/^[a-z]+([_-][a-z]+)+$/.test(v) ? humanizar(v) : v);
