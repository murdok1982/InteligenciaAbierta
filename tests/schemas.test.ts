import { describe, it, expect } from 'vitest';
import {
  neptunMarkerSchema,
  adsbAircraftSchema,
  tzevaAdomResponseSchema,
  alertsUaSchema,
  polymarketMarketSchema,
  coinGeckoSchema,
  yahooChartSchema,
} from '@/lib/schemas';

describe('neptunMarkerSchema', () => {
  it('acepta un marker válido completo', () => {
    const r = neptunMarkerSchema.safeParse({
      id: 't1', lat: 48.5, lng: 35.0, threat_type: 'shahed',
      positions: [{ lat: 48.4, lng: 34.9 }],
    });
    expect(r.success).toBe(true);
  });

  it('acepta marker vacío (campos opcionales) y rechaza tipos erróneos', () => {
    expect(neptunMarkerSchema.safeParse({}).success).toBe(true);
    expect(neptunMarkerSchema.safeParse({ lat: 'norte' }).success).toBe(false);
    expect(neptunMarkerSchema.safeParse('basura').success).toBe(false);
  });
});

describe('adsbAircraftSchema', () => {
  it('acepta alt_baro numérico o "ground"', () => {
    expect(adsbAircraftSchema.safeParse({ hex: 'ae1234', alt_baro: 35000 }).success).toBe(true);
    expect(adsbAircraftSchema.safeParse({ hex: 'ae1234', alt_baro: 'ground' }).success).toBe(true);
  });
});

describe('tzevaAdomResponseSchema', () => {
  it('valida arrays de alertas y tolera campos ausentes', () => {
    expect(tzevaAdomResponseSchema.safeParse([{ threat: 'x', cities: ['a'] }]).success).toBe(true);
    expect(tzevaAdomResponseSchema.safeParse([{}]).success).toBe(true);
    expect(tzevaAdomResponseSchema.safeParse({ no: 'array' }).success).toBe(false);
  });
});

describe('alertsUaSchema', () => {
  it('extrae states con flag alert', () => {
    const r = alertsUaSchema.safeParse({ states: [{ id: 1, name_en: 'Kyiv', alert: true }] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.states?.[0].alert).toBe(true);
  });
});

describe('polymarketMarketSchema', () => {
  it('rellena defaults en campos ausentes', () => {
    const r = polymarketMarketSchema.safeParse({ id: '1', question: 'Will X happen?' });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.outcomes).toBe('[]');
      expect(r.data.volume24hr).toBe(0);
    }
  });

  it('exige id y question', () => {
    expect(polymarketMarketSchema.safeParse({ id: '1' }).success).toBe(false);
  });
});

describe('coinGeckoSchema', () => {
  it('valida precios por moneda', () => {
    const r = coinGeckoSchema.safeParse({ bitcoin: { usd: 60000, usd_24h_change: 1.5 } });
    expect(r.success).toBe(true);
  });
});

describe('yahooChartSchema', () => {
  it('extrae meta del chart', () => {
    const r = yahooChartSchema.safeParse({
      chart: { result: [{ meta: { regularMarketPrice: 100, chartPreviousClose: 99 } }] },
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.chart.result?.[0]?.meta.regularMarketPrice).toBe(100);
  });

  it('tolera result null', () => {
    expect(yahooChartSchema.safeParse({ chart: { result: null } }).success).toBe(true);
  });
});
