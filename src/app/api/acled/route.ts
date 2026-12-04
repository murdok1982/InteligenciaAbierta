import { NextResponse } from 'next/server';
import { fetchUpstream } from '@/lib/upstream';
import { getConflictFromRequest } from '@/lib/conflicts';
import { acledResponseSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

// ACLED — eventos de conflicto curados por analistas (batallas, explosiones,
// violencia contra civiles, protestas). API gratuita con registro.
// Requiere ACLED_API_KEY y ACLED_EMAIL en el entorno; sin ellas devuelve
// { enabled: false } y la capa del mapa permanece oculta.
export async function GET(req: Request) {
  const { server } = getConflictFromRequest(req);
  const key = process.env.ACLED_API_KEY;
  const email = process.env.ACLED_EMAIL;
  const countries = server.acledCountries ?? [];

  if (!key || !email || countries.length === 0) {
    return NextResponse.json({ enabled: false, events: [], count: 0, source: 'ACLED', updated: new Date().toISOString() });
  }

  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60_000).toISOString().slice(0, 10);
    const params = new URLSearchParams({
      key,
      email,
      country: countries.join('|'),
      event_date: since,
      event_date_where: 'AFTER',
      limit: '300',
      fields: 'event_id_cnty|event_date|event_type|sub_event_type|actor1|country|location|latitude|longitude|fatalities|notes|source',
    });
    const res = await fetchUpstream(`https://api.acleddata.com/acled/read?${params}`, {
      timeout: 15000,
      headers: { 'Accept': 'application/json' },
      breakerKey: 'api.acleddata.com',
    });
    if (!res.ok) throw new Error(`ACLED HTTP ${res.status}`);

    const raw: unknown = await res.json();
    const parsed = acledResponseSchema.safeParse(raw);
    if (!parsed.success) throw new Error('Invalid ACLED payload');

    const events = parsed.data.data
      .map(e => {
        const lat = typeof e.latitude === 'number' ? e.latitude : parseFloat(String(e.latitude ?? ''));
        const lon = typeof e.longitude === 'number' ? e.longitude : parseFloat(String(e.longitude ?? ''));
        const fatalities = typeof e.fatalities === 'number' ? e.fatalities : parseInt(String(e.fatalities ?? '0')) || 0;
        if (isNaN(lat) || isNaN(lon)) return null;
        return {
          id: e.event_id_cnty ?? `${lat},${lon},${e.event_date}`,
          date: e.event_date ?? '',
          type: e.event_type ?? 'Unknown',
          subType: e.sub_event_type ?? '',
          actor: e.actor1 ?? '',
          country: e.country ?? '',
          location: e.location ?? '',
          lat,
          lon,
          fatalities,
          notes: (e.notes ?? '').slice(0, 300),
          source: e.source ?? '',
        };
      })
      .filter(Boolean)
      .sort((a, b) => (b!.fatalities - a!.fatalities) || b!.date.localeCompare(a!.date));

    return NextResponse.json({
      enabled: true,
      events,
      count: events.length,
      source: 'ACLED',
      updated: new Date().toISOString(),
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=600' },
    });
  } catch (err) {
    console.error('ACLED fetch error:', err);
    return NextResponse.json(
      { status: 'degraded', enabled: true, events: [], count: 0, source: 'ACLED', error: 'acled_unavailable', updated: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
