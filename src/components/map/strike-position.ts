// Strike geocoding uses a configured PLACE REFERENCE, never an invented
// incident coordinate. The marker is explicitly labelled approximate and the
// coordinate is not perturbed (no random jitter).

import type * as Leaflet from 'leaflet';
import { esc } from '@/lib/escapeHtml';

export interface StrikeGeo {
  coords: [number, number];
  place: string;
}

const STRIKE_WORDS = [
  'strike', 'struck', 'hit', 'attack', 'bomb', 'missile', 'rocket',
  'drone', 'uav', 'target', 'destroy', 'intercept', 'fire', 'launch',
  'blast', 'explosion', 'damage', 'killed', 'wounded', 'casualties', 'impact',
];

/** Resolve a reported strike to a configured place reference, not an incident location. */
export function geocodeStrike(
  description: string,
  location: string,
  targets: [string, string][],
  strikeLocations: Record<string, [number, number]>,
): StrikeGeo | null {
  const text = `${description} ${location}`.toLowerCase();

  // Require a strike-indicating word to avoid pins for unrelated place mentions.
  if (!STRIKE_WORDS.some(w => text.includes(w))) return null;

  for (const [key, place] of targets) {
    if (text.includes(key) && strikeLocations[key]) {
      return { coords: strikeLocations[key], place };
    }
  }

  return null;
}

/** Place a strike marker at the configured reference coordinate, unmodified. */
export function addStrikeMarker(
  leaflet: Pick<typeof import('leaflet'), 'marker'>,
  layer: Leaflet.LayerGroup,
  geo: StrikeGeo,
  icon: Leaflet.DivIcon | Leaflet.Icon,
  popupHtml: string,
): Leaflet.Marker {
  const marker = leaflet.marker(geo.coords, { icon }).addTo(layer);
  marker.bindTooltip(`Approximate place reference: ${esc(geo.place)}`);
  marker.bindPopup(popupHtml);
  return marker;
}
