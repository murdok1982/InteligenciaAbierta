import { NextResponse } from 'next/server';
import { fetchUpstream } from '@/lib/upstream';
import { translateFreeText } from '@/lib/hebrew';
import { getConflictFromRequest } from '@/lib/conflicts';
import { neptunMarkerSchema, type NeptunMarker } from '@/lib/schemas';
import { threatMeta } from '@/lib/classify';
import { TtlCache } from '@/lib/cache';
import { recordHistory } from '@/lib/history';

export const dynamic = 'force-dynamic';

// Real-time drone / missile track tracker.
// Provider: Neptun (neptun.in.ua) — free public JSON, no API key.
// Each track carries a threat_type (shahed, recon, missile...), live position,
// heading, a movement trail, and a confidence score. Ukrainian text is
// translated to English (cached).

interface Drone {
  id: string;
  type: string;      // raw threat_type
  label: string;     // display label, e.g. "Shahed Drone"
  color: string;
  lat: number;
  lng: number;
  heading: number;   // degrees
  count: number;
  place: string;     // translated destination/place
  text: string;      // translated description
  placeOriginal: string;
  textOriginal: string;
  time: string;
  confidence: number; // 0-100
  trail: [number, number][];
}

// Translation cache — Ukrainian place/text strings repeat across polls.
// Acotada (LRU) para no crecer sin límite; solo se cachean éxitos.
const trCache = new TtlCache<string>(5000, 24 * 60 * 60_000);
async function tr(text: string): Promise<string> {
  if (!text) return '';
  const hit = trCache.get(text);
  if (hit !== undefined) return hit;
  // Only hit the translator for Cyrillic text
  if (!/[Ѐ-ӿ]/.test(text)) return text;
  try {
    const out = await translateFreeText(text);
    // Only cache genuine translations — never cache a failure (returns input),
    // so a cold-start timeout retries on the next poll instead of sticking.
    if (out && out !== text) {
      trCache.set(text, out);
      return out;
    }
    return text;
  } catch {
    return text;
  }
}

export async function GET(req: Request) {
  const { key, server } = getConflictFromRequest(req);

  // No drone source for this theater — return empty (panel/layer stays quiet)
  if (server.droneProvider !== 'neptun') {
    return NextResponse.json({ drones: [], count: 0, ballisticThreat: false, source: null, updated: new Date().toISOString() });
  }

  try {
    const res = await fetchUpstream('https://neptun.in.ua/api/data', {
      timeout: 10000,
      headers: { 'User-Agent': 'IronSight/1.0', 'Accept': 'application/json' },
    });
    if (!res.ok) throw new Error(`Neptun HTTP ${res.status}`);
    const data = await res.json();
    const rawMarkers: unknown[] = Array.isArray(data?.markers) ? data.markers
      : Array.isArray(data?.tracks) ? data.tracks : [];

    const markers: NeptunMarker[] = rawMarkers
      .map(m => neptunMarkerSchema.safeParse(m))
      .filter(r => r.success)
      .map(r => r.data);

    const drones: Drone[] = await Promise.all(
      markers
        .filter(m => typeof m.lat === 'number' && typeof m.lng === 'number')
        .map(async (m): Promise<Drone> => {
          const meta = threatMeta(m.threat_type || '', m.text || '');
          const [place, text] = await Promise.all([tr(m.place || ''), tr(m.text || '')]);
          const trail: [number, number][] = Array.isArray(m.positions)
            ? m.positions.filter(p => typeof p.lat === 'number' && typeof p.lng === 'number')
                .slice(-20).map(p => [p.lat, p.lng] as [number, number])
            : [];
          return {
            id: m.id || m.track_id || `${m.lat},${m.lng}`,
            type: m.threat_type || '',
            label: meta.label,
            color: meta.color,
            lat: m.lat as number,
            lng: m.lng as number,
            heading: typeof m.course_bearing === 'number' ? m.course_bearing : 0,
            count: typeof m.count === 'number' ? m.count : 1,
            place,
            text,
            placeOriginal: m.place || '',
            textOriginal: m.text || '',
            time: m.date || new Date().toISOString(),
            confidence: typeof m.confidence_0_100 === 'number' ? m.confidence_0_100 : 0,
            trail,
          };
        })
    );

    if (drones.length > 0) {
      recordHistory('drones', key, drones);
    }

    return NextResponse.json({
      drones,
      count: drones.length,
      ballisticThreat: !!data?.ballistic_threat,
      source: 'Neptun',
      stale: res.headers.get('x-ironsight-stale') === '1',
      updated: new Date().toISOString(),
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=10' },
    });
  } catch (err) {
    console.error('Neptun drone fetch error:', err);
    return NextResponse.json(
      { status: 'degraded', drones: [], count: 0, ballisticThreat: false, source: 'Neptun', error: 'neptun_unavailable', updated: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
