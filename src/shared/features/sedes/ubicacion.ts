/** Ubicación de una sede: búsqueda en OpenStreetMap (gratis, sin clave) y lectura de lo que se pega de Google Maps. */

export type Punto = { lat: number; lng: number };
export type Lugar = Punto & { id: string; nombre: string; detalle: string; direccion: string };

const valido = (lat: number, lng: number): Punto | null =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) }
    : null;

const N = '(-?\\d{1,3}(?:\\.\\d+)?)';

/** Punto dentro de un texto pegado: "-34.58, -58.49" o un enlace largo de Google Maps. */
export const leerPunto = (texto: string): Punto | null => {
  const t = texto.trim();
  const par = t.match(new RegExp(`^\\(?${N}\\s*[,;\\s]\\s*${N}\\)?$`));
  if (par) return valido(Number(par[1]), Number(par[2]));
  if (!/^https?:\/\//i.test(t)) return null;
  let url = t;
  try {
    url = decodeURIComponent(t);
  } catch {
    // Enlace con un % suelto: se lee como vino.
  }
  // !3d…!4d… es el lugar elegido; @… es sólo el centro de la pantalla, por eso va último.
  const m =
    url.match(new RegExp(`!3d${N}!4d${N}`)) ??
    url.match(new RegExp(`[?&](?:q|query|ll|destination)=(?:loc:)?${N},\\s*${N}`)) ??
    url.match(new RegExp(`@${N},${N}`));
  return m ? valido(Number(m[1]), Number(m[2])) : null;
};

export const esEnlace = (texto: string) => /^https?:\/\//i.test(texto.trim());

const direccionCorta = (a: Record<string, string> = {}) => {
  const calle = [a.road, a.house_number].filter(Boolean).join(' ');
  const zona = a.suburb || a.neighbourhood;
  const ciudad = a.city || a.town || a.village || a.municipality || a.state;
  return [calle, zona, ciudad].filter((x, i, xs) => x && xs.indexOf(x) === i).join(', ');
};

/** Busca un lugar o una dirección. Sólo a pedido (nunca mientras se escribe): lo exige el servicio. */
export const buscarLugares = async (texto: string, cerca: Punto): Promise<Lugar[]> => {
  const params = new URLSearchParams({
    q: texto.trim(),
    format: 'jsonv2',
    limit: '5',
    addressdetails: '1',
    'accept-language': 'es',
    // Prioriza lo cercano sin descartar el resto del mundo.
    viewbox: [cerca.lng - 1, cerca.lat + 1, cerca.lng + 1, cerca.lat - 1].join(','),
  });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
  if (!res.ok) throw new Error('La búsqueda no está disponible');
  const datos: any[] = await res.json();
  return datos.flatMap((d) => {
    const p = valido(Number(d.lat), Number(d.lon));
    if (!p) return [];
    const direccion = direccionCorta(d.address);
    return [{ ...p, id: String(d.place_id), nombre: d.name || direccion || d.display_name, detalle: d.display_name, direccion }];
  });
};

const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** ¿Conviene reemplazar la dirección escrita? Sólo si está vacía o es más vaga (ej. "Buenos Aires"). */
export const mejoraDireccion = (actual: string, lugar: Lugar) =>
  !!lugar.direccion && (!actual.trim() || (!/\d/.test(actual) && simple(lugar.detalle).includes(simple(actual))));
