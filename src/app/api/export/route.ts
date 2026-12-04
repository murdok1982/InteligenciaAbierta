import { NextResponse } from 'next/server';
import { buildAlertsResponse } from '@/lib/alertProviders';
import { getConflict } from '@/lib/conflicts';

export const dynamic = 'force-dynamic';

// Export OSINT del estado actual del teatro en GeoJSON (o JSON plano).
// GET /api/export?conflict=iran-israel&format=geojson
// Compone alertas (geocodificadas), fuegos FIRMS, drones y buques.
const FORMATS = new Set(['geojson', 'json']);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const conflictKey = url.searchParams.get('conflict');
  const format = url.searchParams.get('format') ?? 'geojson';
  const cfg = getConflict(conflictKey);

  if (!FORMATS.has(format)) {
    return NextResponse.json({ error: 'format debe ser geojson | json' }, { status: 400 });
  }

  // Internal calls use a fixed loopback base. Never derive this from the
  // request URL/Host header: that would allow SSRF.
  const internalBase =
    process.env.INTERNAL_BASE_URL?.replace(/\/$/, '') ??
    `http://127.0.0.1:${process.env.PORT ?? 3000}`;

  // Internal sources with real coordinates (same-server API).
  const fetchJson = async (path: string) => {
    try {
      const res = await fetch(`${internalBase}${path}${path.includes('?') ? '&' : '?'}conflict=${cfg.key}`, {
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
          claimClass: 'SOURCE_CLAIM', geoMethod: 'PLACE_REFERENCE',
        }));
      }
    }
  }

  // Fuegos / anomalías térmicas FIRMS
  const fireEvents = Array.isArray(firesData?.events) ? firesData.events : [];
  for (const e of fireEvents) {
    if (typeof e?.lat === 'number' && typeof e?.lon === 'number') {
      features.push(point(e.lat, e.lon, {
        layer: 'fire', intensity: e.intensity, frp: e.frp, brightness: e.brightness,
        possibleExplosion: e.possibleExplosion, datetime: e.datetime, daynight: e.daynight,
        source: 'NASA FIRMS', claimClass: 'OBSERVED_FACT', geoMethod: 'SATELLITE_PIXEL',
      }));
    }
  }

  // Drones / misiles en vuelo
  const droneTracks = Array.isArray(dronesData?.drones) ? dronesData.drones : [];
  for (const d of droneTracks) {
    if (typeof d?.lat === 'number' && typeof d?.lng === 'number') {
      features.push(point(d.lat, d.lng, {
        layer: 'drone', label: d.label, heading: d.heading, count: d.count,
        place: d.place, providerConfidence: d.confidence, time: d.time,
        source: 'Neptun', claimClass: 'SOURCE_CLAIM', geoMethod: 'PROVIDER_REPORT',
      }));
    }
  }

  // Buques
  const vessels = Array.isArray(shipsData?.ships) ? shipsData.ships : [];
  for (const s of vessels) {
    if (typeof s?.lat === 'number' && typeof s?.lon === 'number') {
      features.push(point(s.lat, s.lon, {
        layer: 'ship', name: s.name, hull: s.hull, type: s.type, class: s.class,
        navy: s.navy, status: s.status, region: s.region,
        source: s.live ? 'aisstream.io (live AIS)' : 'OSINT public naval reports',
        claimClass: 'SOURCE_CLAIM', geoMethod: s.live ? 'AIS' : 'PLACE_REFERENCE',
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

  const MAX_FEATURES = 10_000;
  const limited = features.slice(0, MAX_FEATURES);

  const geojson = {
    type: 'FeatureCollection',
    schemaVersion: 2,
    metadata: {
      conflict: cfg.key,
      generatedAt: new Date().toISOString(),
      source: 'Inteligencia Abierta (IAO-X) — public OSINT aggregation; data belongs to its providers',
      features: limited.length,
      truncated: features.length > MAX_FEATURES,
      filters: { conflict: cfg.key, format },
      evidencePolicy: 'Coordinates are configured place references or provider-reported positions, not verified incident sites. claimClass distinguishes observed facts from source claims.',
    },
    features: limited,
  };

  return new Response(JSON.stringify(geojson, null, 2), {
    headers: {
      'Content-Type': 'application/geo+json',
      'Content-Disposition': `attachment; filename="ironsight-${cfg.key}-${Date.now()}.geojson"`,
    },
  });
}
