import { NextResponse } from 'next/server';
import { fetchUpstream } from '@/lib/upstream';
import { geoJsonCollectionSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

// GDELT GEO 2.0 API — eventos georreferenciados globales (protestas, disturbios,
// golpes, inestabilidad). Gratuita, sin clave. Contexto fuera del teatro activo.
const QUERY = '(protest OR riot OR unrest OR coup OR demonstration OR clash)';

export async function GET() {
  try {
    const url = `https://api.gdeltproject.org/api/v2/geo/geo?query=${encodeURIComponent(QUERY)}&format=geojson&timespan=24h&maxpoints=250`;
    const res = await fetchUpstream(url, {
      timeout: 15000,
      headers: { 'User-Agent': 'IronSight/1.0', 'Accept': 'application/json' },
      staleTtlMs: 60 * 60_000,
    });
    if (!res.ok) throw new Error(`GDELT HTTP ${res.status}`);

    const raw: unknown = await res.json();
    const parsed = geoJsonCollectionSchema.safeParse(raw);
    if (!parsed.success) throw new Error('Invalid GDELT payload');

    const events = parsed.data.features
      .filter(f => f.geometry.type === 'Point' && f.geometry.coordinates.length >= 2)
      .map((f, i) => {
        const props = (f.properties ?? {}) as Record<string, unknown>;
        return {
          id: `gdelt-${i}`,
          lat: f.geometry.coordinates[1],
          lon: f.geometry.coordinates[0],
          name: String(props.name ?? props.location ?? 'Unknown'),
          country: String(props.country ?? ''),
          count: typeof props.count === 'number' ? props.count : parseInt(String(props.count ?? '1')) || 1,
          url: String(props.url ?? props.shareimage ?? ''),
        };
      })
      .slice(0, 200);

    return NextResponse.json({
      events,
      count: events.length,
      source: 'GDELT Project',
      updated: new Date().toISOString(),
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=300' },
    });
  } catch (err) {
    console.error('GDELT fetch error:', err);
    return NextResponse.json({ status: 'degraded', events: [], count: 0, source: 'GDELT Project', error: 'gdelt_unavailable', updated: new Date().toISOString() }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
