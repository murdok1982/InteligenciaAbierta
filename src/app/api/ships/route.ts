import { NextResponse } from 'next/server';

import { getConflictFromRequest } from '@/lib/conflicts';
import { ensureAisStream, getLiveVessels } from '@/lib/ais';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { server } = getConflictFromRequest(req);
  try {
    // Curated known naval positions from public OSINT / Navy reports.
    // If AISSTREAM_API_KEY is set, live AIS military vessels are merged in.
    const now = new Date().toISOString();
    const ships: NavalVessel[] = server.ships.map(s => ({ ...s, lastReported: now, live: false }));
    const regions = server.shipRegions.map(name => ({ name }));

    const aisEnabled = ensureAisStream();
    let liveCount = 0;
    if (aisEnabled) {
      const live = getLiveVessels(server.flightsBBox);
      liveCount = live.length;
      for (const v of live) {
        ships.push({
          name: v.name || `MMSI ${v.mmsi}`,
          hull: v.mmsi,
          type: v.shipType === 35 ? 'Military Vessel (AIS live)' : 'Law Enforcement / SAR (AIS live)',
          class: '—',
          navy: 'AIS Live',
          lat: v.lat,
          lon: v.lon,
          status: `${Math.round(v.speed)} kts · hdg ${Math.round(v.course)}°`,
          region: 'Live AIS',
          lastReported: new Date(v.updated).toISOString(),
          live: true,
        });
      }
    }

    return NextResponse.json({
      regions,
      totalTracked: ships.length,
      ships,
      source: aisEnabled ? 'OSINT / Public Naval Reports + aisstream.io (live)' : 'OSINT / Public Naval Reports',
      aisLive: aisEnabled,
      aisLiveCount: liveCount,
      updated: now,
      note: 'Static positions approximate - based on last known public reports. Live entries come from AIS.',
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=120' },
    });
  } catch (err) {
    console.error('Naval tracking error:', err);
    return NextResponse.json(
      { status: 'degraded', error: 'naval_unavailable', totalTracked: 0, ships: [], updated: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

interface NavalVessel {
  name: string;
  hull: string;
  type: string;
  class: string;
  navy: string;
  lat: number;
  lon: number;
  status: string;
  region: string;
  lastReported: string;
  group?: string;
  live?: boolean;
}
