import { NextResponse } from 'next/server';
import { fetchUpstream } from '@/lib/upstream';
import { getConflictFromRequest } from '@/lib/conflicts';
import { geoJsonCollectionSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

// NOTAMs vía FAA External API (registro gratuito). Cierres de espacio aéreo,
// zonas restringidas y áreas de peligro como señal de escalada.
// Requiere FAA_NOTAM_CLIENT_ID y FAA_NOTAM_CLIENT_SECRET; sin ellas
// devuelve { enabled: false }.
const CLOSURE_RE = /closed|clsd|airspace|prohibited|restricted|danger|military|activation|tempo(rary)?\s*flight\s*restriction/i;

export async function GET(req: Request) {
  const { server } = getConflictFromRequest(req);
  const clientId = process.env.FAA_NOTAM_CLIENT_ID;
  const clientSecret = process.env.FAA_NOTAM_CLIENT_SECRET;
  const locations = server.notamLocations ?? [];

  if (!clientId || !clientSecret || locations.length === 0) {
    return NextResponse.json({ enabled: false, notams: [], closures: 0, source: 'FAA NOTAM API', updated: new Date().toISOString() });
  }

  try {
    const results = await Promise.allSettled(
      locations.map(async (loc) => {
        const res = await fetchUpstream(
          `https://external-api.faa.gov/notamapi/v1/notams?location=${encodeURIComponent(loc)}&responseFormat=geoJson`,
          {
            timeout: 8000,
            headers: { 'client_id': clientId, 'client_secret': clientSecret, 'Accept': 'application/json' },
            breakerKey: 'external-api.faa.gov',
          }
        );
        if (!res.ok) return [];
        const raw: unknown = await res.json();
        const parsed = geoJsonCollectionSchema.safeParse(raw);
        if (!parsed.success) return [];

        const out: { location: string; id: string; text: string; effective: string; expires: string }[] = [];
        for (const f of parsed.data.features) {
          const props = (f.properties ?? {}) as Record<string, unknown>;
          const text = String(props.text ?? props.notamText ?? props.message ?? '');
          if (!text || !CLOSURE_RE.test(text)) continue;
          out.push({
            location: loc,
            id: String(props.id ?? props.notamNumber ?? `${loc}-${text.slice(0, 24)}`),
            text: text.slice(0, 400),
            effective: String(props.effectiveStart ?? props.startDate ?? ''),
            expires: String(props.effectiveEnd ?? props.endDate ?? ''),
          });
        }
        return out;
      })
    );

    const notams = results
      .filter((r): r is PromiseFulfilledResult<{ location: string; id: string; text: string; effective: string; expires: string }[]> => r.status === 'fulfilled')
      .flatMap(r => r.value);

    return NextResponse.json({
      enabled: true,
      notams,
      closures: notams.length,
      source: 'FAA NOTAM API',
      updated: new Date().toISOString(),
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=300' },
    });
  } catch (err) {
    console.error('NOTAM fetch error:', err);
    return NextResponse.json(
      { status: 'degraded', enabled: true, notams: [], closures: 0, source: 'FAA NOTAM API', error: 'notam_unavailable', updated: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
