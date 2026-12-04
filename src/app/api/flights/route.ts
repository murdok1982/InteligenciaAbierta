import { NextResponse } from 'next/server';

import { fetchUpstream } from '@/lib/upstream';
import { getConflictFromRequest } from '@/lib/conflicts';
import { adsbAircraftSchema, type AdsbAircraft } from '@/lib/schemas';
import {
  classifyAircraft,
  getOriginFromHex,
  isMilitaryCallsign,
  isMilitaryType,
} from '@/lib/classify';

export const dynamic = 'force-dynamic';

// Uses adsb.lol — free, community-run ADS-B aggregator
// Has a military database (dbFlags bit 1) that properly identifies military aircraft
// Much better than OpenSky for mil tracking

export async function GET(req: Request) {
  const { server } = getConflictFromRequest(req);
  const { flightsCenter: center, flightsBBox: bbox } = server;
  try {
    // Fetch all sources in parallel with short timeouts
    const [milResult, regionResult] = await Promise.allSettled([
      fetchUpstream('https://api.adsb.lol/v2/mil', {
        timeout: 8000,
        headers: { 'Accept': 'application/json' },
      }).then(r => r.ok ? r.json() : { ac: [] }),
      fetchUpstream(`https://api.adsb.lol/v2/lat/${center.lat}/lon/${center.lon}/dist/${center.dist}`, {
        timeout: 8000,
        headers: { 'Accept': 'application/json' },
      }).then(r => r.ok ? r.json() : { ac: [] }),
    ]);

    // Both upstreams failing is NOT "zero aircraft": report a degraded source.
    if (milResult.status === 'rejected' && regionResult.status === 'rejected') {
      throw new Error('adsb.lol unavailable on both feeds');
    }

    const milData = milResult.status === 'fulfilled' ? milResult.value : { ac: [] };
    const regionData = regionResult.status === 'fulfilled' ? regionResult.value : { ac: [] };

    // Validate upstream entries; drop anything malformed
    const parseAc = (list: unknown): AdsbAircraft[] =>
      Array.isArray(list)
        ? list.map(a => adsbAircraftSchema.safeParse(a)).filter(r => r.success).map(r => r.data)
        : [];

    const milAc = parseAc(milData.ac);
    const regionAc = parseAc(regionData.ac);

    // Filter mil feed to the active conflict's region
    const milAircraft = milAc.filter(a =>
      a.lat && a.lon && a.lat >= bbox.latMin && a.lat <= bbox.latMax && a.lon >= bbox.lonMin && a.lon <= bbox.lonMax
    );

    // From regional feed, get military flagged + interesting aircraft
    const regionMil = regionAc.filter(a => {
      const flags = a.dbFlags || 0;
      return (flags & 1) || (flags & 2); // military or interesting
    });

    // Also check regional feed for military callsigns, types, or US mil hex with no callsign
    const regionCallsignMil = regionAc.filter(a => {
      const flags = a.dbFlags || 0;
      if ((flags & 1) || (flags & 2)) return false; // already captured above
      const cs = (a.flight || '').trim().toUpperCase();
      const hexStr = (a.hex || '').replace('~', '');
      let hexNum = 0;
      try { hexNum = parseInt(hexStr, 16); } catch { /* skip */ }

      if (isMilitaryCallsign(cs)) return true;
      if (isMilitaryType(a.t || '')) return true;
      // US military ICAO hex range (AE/AF block) with no callsign — likely mil with transponder on
      if (!cs && hexNum >= 0xAE0000 && hexNum <= 0xAFFFFF) return true;
      if (hexNum >= 0xA00000 && hexNum <= 0xAFFFFF && isMilitaryType(a.t || '')) return true;

      return false;
    });

    // Merge and deduplicate by hex
    const seen = new Set<string>();
    const allMil: AdsbAircraft[] = [];

    for (const list of [milAircraft, regionMil, regionCallsignMil]) {
      for (const a of list) {
        const hex = (a.hex || '').trim().replace('~', '');
        if (hex && !seen.has(hex) && a.lat && a.lon) {
          seen.add(hex);
          allMil.push(a);
        }
      }
    }

    const totalRegion = regionAc.length;

    const flights = allMil.map(a => {
      const callsign = (a.flight || '').trim();
      const altitude = typeof a.alt_baro === 'number' ? a.alt_baro :
                       a.alt_baro === 'ground' ? 0 :
                       parseInt(String(a.alt_baro) || '0') || 0;
      const speed = Math.round(a.gs || 0);
      const heading = Math.round(a.track || 0);
      const flags = a.dbFlags || 0;

      return {
        icao24: (a.hex || '').trim(),
        callsign,
        origin: a.ownOp || getOriginFromHex(a.hex || '') || 'Unknown',
        lat: a.lat as number,
        lon: a.lon as number,
        altitude,
        heading,
        speed,
        type: classifyAircraft(callsign, a.t || '', a.desc || '', altitude, speed),
        aircraftType: a.t || '',
        registration: a.r || '',
        description: a.desc || '',
        squawk: a.squawk || '',
        isMilitary: !!(flags & 1),
        isInteresting: !!(flags & 2),
      };
    });

    return NextResponse.json({
      total: totalRegion,
      military: flights.length,
      flights,
      source: 'adsb.lol',
      updated: new Date().toISOString(),
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=10' },
    });
  } catch (err) {
    console.error('Flights fetch error:', err);
    return NextResponse.json({
      status: 'degraded', error: 'flights_unavailable',
      total: 0, military: 0, flights: [],
      source: 'adsb.lol', updated: new Date().toISOString(),
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
