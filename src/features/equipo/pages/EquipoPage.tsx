import { useEffect, useState } from 'react';
import EquipoCard from '../../../shared/components/EquipoCard/EquipoCard';
import SeccionPlantel from '../../jugadores/components/SeccionPlantel';
import SeccionSedes from '../components/SeccionSedes';
import { useEquipo } from '../../../app/providers/EquipoContext';
import { usePermisos } from '../../../app/hooks/usePermisos';
import GestionStaff from '../../../shared/features/staff/GestionStaff';
import GestionAfiliaciones from '../../../shared/features/afiliaciones/GestionAfiliaciones';
import { actualizarEquipo, getEquipo } from '../services/equipoService';
import type { Equipo } from '../../../shared/utils/types/types';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { Input, Textarea } from '../../../shared/components/ui';
import { Tabs } from 'overtime-kit';

type PestanaEquipo = 'plantel' | 'staff' | 'sedes' | 'datos';

/**
 * Plantel primero: es lo que el DT viene a ver. El staff se toca cuando entra alguien nuevo y
 * los datos del club, casi nunca — pero ninguno de los dos merece ser un destino aparte del
 * menú, que es lo que eran.
 */
const PESTANAS: Array<{ id: PestanaEquipo; label: string }> = [
  { id: 'plantel', label: 'Plantel' },
  { id: 'staff', label: 'Staff' },
  { id: 'sedes', label: 'Sedes' },
  { id: 'datos', label: 'Datos' },
];

const EquipoPage = () => {
  const [pestanaElegida, setPestana] = useState<PestanaEquipo>('plantel');
  // El staff, las sedes y los datos del club los maneja sólo quien administra.
  const { esAdmin } = usePermisos();
  const pestana = esAdmin ? pestanaElegida : 'plantel';
  const { addToast } = useToast();
  const { equipoSeleccionado, recargarEquipos } = useEquipo();
  const [detalleEquipo, setDetalleEquipo] = useState<Equipo | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    nombre: '',
    descripcion: '',
    logoUrl: '',
    redesSociales: {
      instagram: '',
      facebook: '',
      twitter: '',
      tiktok: '',
      youtube: '',
    },
  });
  /** La URL del escudo no cargó como imagen: se avisa al lado de la vista previa. */
  const [logoInvalido, setLogoInvalido] = useState(false);

  useEffect(() => {
    const equipoId = equipoSeleccionado?.id;
    if (!equipoId) {
      setDetalleEquipo(null);
      setFormData({
        nombre: '',
        descripcion: '',
        logoUrl: '',
        redesSociales: { instagram: '', facebook: '', twitter: '', tiktok: '', youtube: '' },
      });
      return;
    }

    let isCancelled = false;

    const fetchEquipo = async () => {
      try {
        setLoading(true);
        const equipo = await getEquipo(equipoId);
        if (isCancelled) return;
        setDetalleEquipo(equipo);
        setFormData({
          nombre: equipo.nombre,
          descripcion: equipo.descripcion ?? '',
          logoUrl: equipo.logoUrl ?? '',
          redesSociales: {
            instagram: equipo.redesSociales?.instagram ?? '',
            facebook: equipo.redesSociales?.facebook ?? '',
            twitter: equipo.redesSociales?.twitter ?? '',
            tiktok: equipo.redesSociales?.tiktok ?? '',
            youtube: equipo.redesSociales?.youtube ?? '',
          },
        });
      } catch (error) {
        console.error(error);
        if (!isCancelled) {
          addToast({ type: 'error', title: 'Error', message: 'No pudimos cargar los datos del equipo.' });
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchEquipo();

    return () => {
      isCancelled = true;
    };
  }, [equipoSeleccionado?.id, addToast]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleRedSocialChange = (red: keyof typeof formData.redesSociales, value: string) => {
    setFormData((prev) => ({ ...prev, redesSociales: { ...prev.redesSociales, [red]: value } }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!equipoSeleccionado) return;

    try {
      setSaving(true);
      await actualizarEquipo(equipoSeleccionado.id, formData);
      addToast({ type: 'success', title: 'Guardado', message: 'Datos del equipo actualizados' });
      await recargarEquipos();
    } catch (error) {
      console.error(error);
      addToast({ type: 'error', title: 'Error al guardar', message: 'No pudimos guardar los cambios' });
    } finally {
      setSaving(false);
    }
  };

  if (!equipoSeleccionado) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
        <h1 className="text-xl font-semibold text-slate-900">No hay equipo seleccionado</h1>
        <p className="mt-2 text-sm text-slate-500">
          Elegí un equipo desde el selector superior para ver y editar la información.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Equipo</h1>
        <p className="mt-1 text-sm text-slate-500">{esAdmin ? 'Tu plantel, tu staff, y en Datos la información y las afiliaciones.' : 'El plantel del equipo.'}</p>
      </header>

      {detalleEquipo ? <EquipoCard equipo={detalleEquipo} /> : null}

      {/* Se monta sólo la pestaña activa: ver el plantel no pide el staff ni las sedes. */}
      {esAdmin ? (
        <Tabs aria-label="Secciones del equipo" variante="segmentado" fullWidth items={PESTANAS} value={pestana} onChange={setPestana} />
      ) : null}

      {pestana === 'plantel' && <SeccionPlantel />}

      {pestana === 'sedes' && <SeccionSedes equipoId={equipoSeleccionado.id} equipoNombre={equipoSeleccionado.nombre} />}

      {pestana === 'datos' && (
        <GestionAfiliaciones tipo="equipo" entidadId={equipoSeleccionado.id} entidadNombre={equipoSeleccionado.nombre} />
      )}

      {pestana === 'datos' && (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="text-lg font-semibold text-slate-900">Detalles del equipo</h2>
        <p className="mt-1 text-sm text-slate-500">
          Estos datos se muestran a tus jugadores y organizadores de competencias.
        </p>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          <Input
            id="nombre"
            name="nombre"
            label="Nombre del equipo"
            type="text"
            required
            value={formData.nombre}
            onChange={handleChange as any}
            placeholder="Overtime Tigers"
          />

          <Textarea
            id="descripcion"
            name="descripcion"
            label="Descripción"
            rows={3}
            value={formData.descripcion}
            onChange={handleChange as any}
            placeholder="Resumen del equipo, logros o estilo de juego"
          />

          {/* Todavía no hay subida de archivos: el backend no tiene endpoint de upload ni storage
              configurado (Render borra el disco en cada deploy, así que hace falta decidir un
              proveedor). Mientras tanto, al menos la vista previa evita el caso peor de este
              flujo: pegar un link que no es una imagen —la página de postimages en vez del
              "Direct link"— y enterarse recién cuando el escudo sale roto en las tarjetas. */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="flex-1">
              <Input
                id="logoUrl"
                name="logoUrl"
                label="URL del escudo"
                type="url"
                value={formData.logoUrl}
                onChange={handleChange as any}
                placeholder="https://..."
                helperText={
                  <>
                    Subí la imagen a{' '}
                    <a href="https://postimages.org/" target="_blank" rel="noopener noreferrer" className="underline">
                      postimages.org
                    </a>{' '}
                    y pegá el link "Direct link" (el que termina en .jpg o .png). Usá una imagen
                    cuadrada y de buena resolución para que se vea bien en las tarjetas
                    compartibles.
                  </>
                }
              />
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs font-medium text-slate-500">Vista previa</span>
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {formData.logoUrl ? (
                  <img
                    src={formData.logoUrl}
                    alt="Vista previa del escudo"
                    className="h-full w-full object-contain"
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                      setLogoInvalido(true);
                    }}
                    onLoad={(event) => {
                      event.currentTarget.style.display = '';
                      setLogoInvalido(false);
                    }}
                  />
                ) : (
                  <span className="text-xs text-muted">Sin escudo</span>
                )}
              </div>
              {logoInvalido && formData.logoUrl ? (
                <span className="max-w-[8rem] text-center text-[11px] text-rose-600">
                  Ese link no carga como imagen
                </span>
              ) : null}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">Redes sociales</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                id="instagram"
                name="instagram"
                label="Instagram"
                type="url"
                value={formData.redesSociales.instagram}
                onChange={(event) => handleRedSocialChange('instagram', event.target.value)}
                placeholder="https://instagram.com/..."
              />
              <Input
                id="facebook"
                name="facebook"
                label="Facebook"
                type="url"
                value={formData.redesSociales.facebook}
                onChange={(event) => handleRedSocialChange('facebook', event.target.value)}
                placeholder="https://facebook.com/..."
              />
              <Input
                id="twitter"
                name="twitter"
                label="X / Twitter"
                type="url"
                value={formData.redesSociales.twitter}
                onChange={(event) => handleRedSocialChange('twitter', event.target.value)}
                placeholder="https://x.com/..."
              />
              <Input
                id="tiktok"
                name="tiktok"
                label="TikTok"
                type="url"
                value={formData.redesSociales.tiktok}
                onChange={(event) => handleRedSocialChange('tiktok', event.target.value)}
                placeholder="https://tiktok.com/@..."
              />
              <Input
                id="youtube"
                name="youtube"
                label="YouTube"
                type="url"
                value={formData.redesSociales.youtube}
                onChange={(event) => handleRedSocialChange('youtube', event.target.value)}
                placeholder="https://youtube.com/..."
              />
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-brand-400"
            >
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </section>
      )}

      {pestana === 'staff' && (
        <GestionStaff tipo="equipo" entidadId={equipoSeleccionado.id} entidadNombre={equipoSeleccionado.nombre} />
      )}

      {loading ? <p className="text-sm text-slate-500">Actualizando información…</p> : null}
    </div>
  );
};

export default EquipoPage;
