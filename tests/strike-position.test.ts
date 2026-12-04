import { describe, expect, it } from 'vitest';
import { addStrikeMarker, geocodeStrike } from '@/components/map/strike-position';

const targets: [string, string][] = [['kyiv', 'Kyiv']];
const locations = { kyiv: [50.45, 30.52] as [number, number] };

describe('strike place references', () => {
  it('devuelve la coordenada configurada sin jitter', () => {
    const originalRandom = Math.random;
    try {
      for (const random of [() => 0, () => 0.999999, () => { throw new Error('randomness used'); }]) {
        Math.random = random;
        expect(geocodeStrike('Missile strike reported in Kyiv', '', targets, locations))
          .toEqual({ coords: [50.45, 30.52], place: 'Kyiv' });
      }
    } finally {
      Math.random = originalRandom;
    }
  });

  it('no crea marcadores por menciones no relacionadas con ataques', () => {
    expect(geocodeStrike('Kyiv city guide', '', targets, locations)).toBeNull();
  });

  it('etiqueta el marcador como referencia aproximada y usa la coordenada intacta', () => {
    const geo = geocodeStrike('Missile strike reported in Kyiv', '', targets, locations);
    expect(geo).not.toBeNull();

    const positions: [number, number][] = [];
    const tooltips: string[] = [];
    const leaflet = {
      marker(coords: [number, number]) {
        positions.push([...coords] as [number, number]);
        return {
          addTo() { return this; },
          bindTooltip(label: string) { tooltips.push(label); return this; },
          bindPopup() { return this; },
        };
      },
    };

    addStrikeMarker(leaflet as never, {} as never, geo!, {} as never, '<p>test</p>');
    expect(positions).toEqual([[50.45, 30.52]]);
    expect(tooltips[0]).toContain('Approximate place reference: Kyiv');
  });
});
