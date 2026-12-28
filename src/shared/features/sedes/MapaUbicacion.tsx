import { useEffect, useMemo } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Punto } from './ubicacion';

/** Mapa para marcar un punto: tocar lo pone, arrastrar el pin lo corrige. Se carga aparte (lazy) por su peso. */

// Pin propio: los íconos de Leaflet no resuelven bien sus imágenes en el build.
const PIN = L.divIcon({
  className: '',
  iconSize: [32, 40],
  iconAnchor: [16, 38],
  html:
    '<svg viewBox="0 0 32 40" width="32" height="40" aria-hidden="true"><path d="M16 38S30 24 30 14A14 14 0 0 0 2 14c0 10 14 24 14 24z" fill="#dc2626" stroke="#fff" stroke-width="2"/><circle cx="16" cy="14" r="5" fill="#fff"/></svg>',
});

const Seguir = ({ punto, onChange }: { punto: Punto | null; onChange: (p: Punto) => void }) => {
  const map = useMap();
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  const lat = punto?.lat;
  const lng = punto?.lng;
  useEffect(() => {
    // Sólo mueve el mapa si el punto quedó fuera de la vista o muy lejos: al ajustar a mano no salta.
    if (lat === undefined || lng === undefined) return;
    if (map.getZoom() < 14 || !map.getBounds().contains([lat, lng])) map.setView([lat, lng], Math.max(map.getZoom(), 16));
  }, [lat, lng, map]);
  return null;
};

type Props = { punto: Punto | null; centro: Punto; onChange: (p: Punto) => void };

const MapaUbicacion = ({ punto, centro, onChange }: Props) => {
  const eventos = useMemo(
    () => ({
      dragend: (e: L.DragEndEvent) => {
        const { lat, lng } = (e.target as L.Marker).getLatLng();
        onChange({ lat, lng });
      },
    }),
    [onChange]
  );
  const inicio = punto ?? centro;
  return (
    <MapContainer center={[inicio.lat, inicio.lng]} zoom={punto ? 16 : 10} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      <Seguir punto={punto} onChange={onChange} />
      {punto && <Marker position={[punto.lat, punto.lng]} icon={PIN} draggable eventHandlers={eventos} title="Ubicación de la sede" alt="Ubicación de la sede" />}
    </MapContainer>
  );
};

export default MapaUbicacion;
