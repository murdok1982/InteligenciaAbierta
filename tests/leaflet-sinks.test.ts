import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Regression scan for the Leaflet HTML sinks that previously interpolated
// untrusted feed text directly. This is intentionally conservative: it flags
// the exact field access patterns used by popups/tooltips/divIcons unless they
// are wrapped in esc().

const files = [
  'src/components/map/ConflictMap.tsx',
  'src/app/replay/page.tsx',
] as const;

const RISKY_FIELDS = [
  'city.name',
  'city.country',
  's.type',
  's.description',
  's.source',
  'f.callsign',
  'f.icao24',
  'f.type',
  'f.aircraftType',
  'f.registration',
  'f.origin',
  'f.squawk',
  'ship.name',
  'ship.hull',
  'ship.class',
  'ship.type',
  'ship.navy',
  'ship.status',
  'ship.region',
  'ship.group',
  'd.color',
  'd.label',
  'd.text',
  'e.name',
  'e.country',
  'e.place',
  'e.type',
  'e.subType',
  'e.actor',
  'e.notes',
  'alert.type',
  'alert.threat',
  'loc',
  'event.type',
  'event.title',
  'event.source',
  'geo.place',
  'layer.label',
] as const;

describe('sumideros HTML de Leaflet', () => {
  for (const file of files) {
    const source = readFileSync(file, 'utf8');

    it(`${file}: no usa dangerouslySetInnerHTML`, () => {
      expect(source).not.toContain('dangerouslySetInnerHTML');
      expect(source).not.toContain('innerHTML =');
    });

    it(`${file}: no interpola campos externos sin esc()`, () => {
      const unescaped: string[] = [];
      for (const field of RISKY_FIELDS) {
        const literal = `\${${field}}`;
        let index = source.indexOf(literal);
        while (index !== -1) {
          const prefix = source.slice(Math.max(0, index - 5), index);
          const wrapped = /esc\($/.test(prefix);
          if (!wrapped) unescaped.push(`${field} @ ${source.slice(0, index).split('\n').length}`);
          index = source.indexOf(literal, index + literal.length);
        }
      }
      expect(unescaped, `Interpolaciones sin esc(): ${unescaped.join(', ')}`).toEqual([]);
    });
  }
});
