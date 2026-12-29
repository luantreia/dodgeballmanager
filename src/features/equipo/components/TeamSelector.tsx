import { Link } from 'react-router-dom';
import { useEquipo } from '../../../app/providers/EquipoContext';
import SelectorBarra, { SelectorBarraCargando } from '../../../shared/components/SelectorBarra';

const TeamSelector = () => {
  const { equipos, equipoSeleccionado, seleccionarEquipo, loading } = useEquipo();

  if (loading) return <SelectorBarraCargando etiqueta="Cargando equipos" />;

  if (!equipos.length) {
    return (
      <Link
        to="/onboarding"
        className="rounded-lg border border-dashed border-brand-300 bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-100"
      >
        + Crear o sumarme a un equipo
      </Link>
    );
  }

  return (
    <SelectorBarra
      etiqueta="Equipo"
      valor={equipoSeleccionado?.id ?? ''}
      texto={equipoSeleccionado?.nombre ?? 'Seleccionar equipo'}
      opciones={equipos.map((e) => ({ valor: e.id, texto: e.nombre }))}
      onCambiar={seleccionarEquipo}
    />
  );
};

export default TeamSelector;
