import { NextResponse } from 'next/server';
import { buildAlertsResponse } from '@/lib/alertProviders';
import { getConflict } from '@/lib/conflicts';

export const dynamic = 'force-dynamic';

// Export OSINT del estado actual del teatro en GeoJSON (o JSON plano).
// GET /api/export?conflict=iran-israel&format=geojson
// Compone alertas (geocodificadas), fuegos FIRMS, drones y buques.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const conflictKey = url.searchParams.get('conflict');
  const format = url.searchParams.get('format') ?? 'geojson';
  const cfg = getConflict(conflictKey);
  const origin = url.origin;

  // Fuentes internas con coordenadas reales (auto-fetch sobre el propio servidor)
  const fetchJson = async (path: string) => {
    try {
      const res = await fetch(`${origin}${path}${path.includes('?') ? '&' : '?'}conflict=${cfg.key}`, {
        signal: AbortSignal.timeout(15000),
        cache: 'no-store',
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  };

  const [alertsData, firesData, dronesData, shipsData] = await Promise.all([
    buildAlertsResponse(conflictKey),
    fetchJson('/api/fires'),
    fetchJson('/api/drones'),
    fetchJson('/api/ships'),
  ]);

  interface Feature {
    type: 'Feature';
    geometry: { type: 'Point'; coordinates: [number, number] };
    properties: Record<string, unknown>;
  }
  const features: Feature[] = [];
  const point = (lat: number, lon: number, properties: Record<string, unknown>): Feature => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lon, lat] },
    properties,
  });

  // Alertas geocodificadas con la tabla del teatro
  for (const alert of alertsData.alerts) {
    for (const loc of alert.locations) {
      const coords = cfg.client.alertCities[loc.toLowerCase().trim()];
      if (coords) {
        features.push(point(coords[0], coords[1], {
          layer: 'alert', type: alert.type, threat: alert.threat, location: loc,
          time: alert.time, active: alert.active, source: alert.source,
        }));
      }
    }
  }

  // Fuegos / anomalías térmicas FIRMS
  for (const e of firesData?.events ?? []) {
    if (typeof e?.lat === 'number' && typeof e?.lon === 'number') {
      features.push(point(e.lat, e.lon, {
        layer: 'fire', intensity: e.intensity, frp: e.frp, brightness: e.brightness,
        possibleExplosion: e.possibleExplosion, datetime: e.datetime, daynight: e.daynight,
      }));
    }
  }

  // Drones / misiles en vuelo
  for (const d of dronesData?.drones ?? []) {
    if (typeof d?.lat === 'number' && typeof d?.lng === 'number') {
      features.push(point(d.lat, d.lng, {
        layer: 'drone', label: d.label, heading: d.heading, count: d.count,
        place: d.place, confidence: d.confidence, time: d.time,
      }));
    }
  }

  // Buques
  for (const s of shipsData?.ships ?? []) {
    if (typeof s?.lat === 'number' && typeof s?.lon === 'number') {
      features.push(point(s.lat, s.lon, {
        layer: 'ship', name: s.name, hull: s.hull, type: s.type, class: s.class,
        navy: s.navy, status: s.status, region: s.region,
      }));
    }
  }

  if (format === 'json') {
    return NextResponse.json({
      conflict: cfg.key,
      exported: new Date().toISOString(),
      alerts: alertsData,
      fires: firesData,
      drones: dronesData,
      ships: shipsData,
    });
  }

  const geojson = {
    type: 'FeatureCollection',
    metadata: {
      conflict: cfg.key,
      exported: new Date().toISOString(),
      source: 'IRONSIGHT — public OSINT aggregation; data belongs to its providers',
      features: features.length,
    },
    features,
  };

  return new Response(JSON.stringify(geojson, null, 2), {
    headers: {
      'Content-Type': 'application/geo+json',
      'Content-Disposition': `attachment; filename="ironsight-${cfg.key}-${Date.now()}.geojson"`,
    },
  });
}
