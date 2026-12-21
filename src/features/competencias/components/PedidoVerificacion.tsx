import { useState } from 'react';
import { useEquipo } from '../../../app/providers/EquipoContext';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { solicitarVerificacionEquipo, type ContactoVerificacion } from '../../equipo/services/equipoService';

const CAMPOS: Array<{ id: keyof ContactoVerificacion; label: string; placeholder: string; type: string }> = [
  { id: 'whatsapp', label: 'WhatsApp', placeholder: '+54 9 11 1234-5678', type: 'tel' },
  { id: 'email', label: 'Email', placeholder: 'dt@miequipo.com', type: 'email' },
  { id: 'instagram', label: 'Instagram', placeholder: '@miequipo', type: 'text' },
  { id: 'otro', label: 'Otro', placeholder: 'Telegram, Facebook, web…', type: 'text' },
];

/**
 * Aviso de equipo sin verificar + formulario para pedir la verificación dejando un contacto.
 * El contacto lo ve sólo el Super Admin (Overtime-Admin, Equipos → pedidos de verificación).
 */
const PedidoVerificacion = ({ equipoId, nombre, solicitadaEn }: { equipoId: string; nombre: string; solicitadaEn?: string | null }) => {
  const { addToast } = useToast();
  const { recargarEquipos } = useEquipo();
  const [contacto, setContacto] = useState<ContactoVerificacion>({});
  const [enviando, setEnviando] = useState(false);
  const [editando, setEditando] = useState(!solicitadaEn);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!CAMPOS.some((c) => contacto[c.id]?.trim())) {
      setError('Dejá al menos una forma de contacto.');
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      await solicitarVerificacionEquipo(equipoId, contacto);
      addToast({ type: 'success', title: 'Pedido enviado', message: 'Te vamos a contactar para verificar el equipo.' });
      setEditando(false);
      await recargarEquipos();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar el pedido. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
      <h2 className="text-lg font-semibold text-amber-900">Equipo pendiente de verificación</h2>
      <p className="mt-2 text-sm text-amber-800">
        {nombre} todavía no fue verificado por Overtime, así que no puede inscribirse a competencias.
        Mientras tanto podés cargar la plantilla, organizar amistosos y registrar estadísticas con normalidad.
      </p>

      {!editando && solicitadaEn ? (
        <div className="mt-4 rounded-xl bg-white/70 p-4 text-sm text-amber-900">
          <p className="font-medium">Ya pediste la verificación el {new Date(solicitadaEn).toLocaleDateString('es-AR')}.</p>
          <p className="mt-1 text-amber-800">Un administrador de Overtime te va a contactar por los medios que dejaste.</p>
          <button type="button" onClick={() => setEditando(true)} className="mt-2 font-semibold text-amber-900 underline">
            Cambiar mis datos de contacto
          </button>
        </div>
      ) : (
        <form onSubmit={enviar} className="mt-4 space-y-3" noValidate>
          <p className="text-sm font-medium text-amber-900">
            Pedí la verificación: dejanos cómo contactarte (al menos uno). Sólo lo ve el equipo de Overtime.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {CAMPOS.map((c) => (
              <div key={c.id}>
                <label htmlFor={`verif-${c.id}`} className="mb-1 block text-sm font-medium text-amber-900">{c.label}</label>
                <input
                  id={`verif-${c.id}`}
                  type={c.type}
                  maxLength={200}
                  placeholder={c.placeholder}
                  value={contacto[c.id] ?? ''}
                  onChange={(e) => setContacto((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
          {error ? <p role="alert" className="text-sm font-medium text-red-700">{error}</p> : null}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={enviando}
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {enviando ? 'Enviando…' : 'Pedir verificación'}
            </button>
            {solicitadaEn ? (
              <button type="button" onClick={() => setEditando(false)} className="text-sm font-medium text-amber-900">
                Cancelar
              </button>
            ) : null}
          </div>
        </form>
      )}
    </section>
  );
};

export default PedidoVerificacion;
