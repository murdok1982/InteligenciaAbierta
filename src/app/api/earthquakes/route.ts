import { NextResponse } from 'next/server';
import { fetchUpstream } from '@/lib/upstream';
import { getConflictFromRequest } from '@/lib/conflicts';
import { geoJsonCollectionSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

// USGS earthquake feed — M4.5+ del último día, GeoJSON, gratuito y sin clave.
// Marca los sismos dentro del bounding box del teatro (posible correlación con
// alertas tipo EARTHQUAKE y con explosiones grandes detectadas por FIRMS).
export async function GET(req: Request) {
  const { server } = getConflictFromRequest(req);
  const bbox = server.firesBBox;
  try {
    const res = await fetchUpstream('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson', {
      timeout: 12000,
      headers: { 'User-Agent': 'IronSight/1.0', 'Accept': 'application/json' },
      staleTtlMs: 60 * 60_000,
    });
    if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);

    const raw: unknown = await res.json();
    const parsed = geoJsonCollectionSchema.safeParse(raw);
    if (!parsed.success) throw new Error('Invalid USGS payload');

    const events = parsed.data.features
      .filter(f => f.geometry.type === 'Point' && f.geometry.coordinates.length >= 3)
      .map((f, i) => {
        const props = (f.properties ?? {}) as Record<string, unknown>;
        const lon = f.geometry.coordinates[0];
        const lat = f.geometry.coordinates[1];
        const inTheater = lat >= bbox.latMin && lat <= bbox.latMax && lon >= bbox.lonMin && lon <= bbox.lonMax;
        return {
          id: String(props.id ?? `eq-${i}`),
          mag: typeof props.mag === 'number' ? props.mag : parseFloat(String(props.mag ?? '0')) || 0,
          place: String(props.place ?? 'Unknown'),
          lat,
          lon,
          depth: f.geometry.coordinates[2],
          time: typeof props.time === 'number' ? new Date(props.time).toISOString() : new Date().toISOString(),
          url: String(props.url ?? ''),
          inTheater,
        };
      })
      .sort((a, b) => b.mag - a.mag);

    return NextResponse.json({
      events,
      count: events.length,
      inTheaterCount: events.filter(e => e.inTheater).length,
      source: 'USGS',
      updated: new Date().toISOString(),
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=120' },
    });
  } catch (err) {
    console.error('USGS fetch error:', err);
    return NextResponse.json({ status: 'degraded', events: [], count: 0, inTheaterCount: 0, source: 'USGS', error: 'usgs_unavailable', updated: new Date().toISOString() }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
