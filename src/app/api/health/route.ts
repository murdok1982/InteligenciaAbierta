import { NextResponse } from 'next/server';

import { fetchWithTimeout } from '@/lib/fetcher';
import { getBreakerStates } from '@/lib/upstream';
import { checkUpstreamUrl } from '@/lib/security/upstream-policy';

export const dynamic = 'force-dynamic';

// Sondeo ligero de cada fuente upstream. HEAD cuando el cuerpo es grande.
const PROBES: { name: string; url: string; method?: 'GET' | 'HEAD' }[] = [
  { name: 'yahoo-finance', url: 'https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&range=1d' },
  { name: 'coingecko', url: 'https://api.coingecko.com/api/v3/ping' },
  { name: 'polymarket', url: 'https://gamma-api.polymarket.com/markets?limit=1' },
  { name: 'nasa-firms', url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv', method: 'HEAD' },
  { name: 'adsb.lol', url: 'https://api.adsb.lol/v2/lat/0/lon/0/dist/1' },
  { name: 'tzevaadom', url: 'https://api.tzevaadom.co.il/notifications' },
  { name: 'alerts.com.ua', url: 'https://alerts.com.ua/api/states' },
  { name: 'neptun', url: 'https://neptun.in.ua/api/data' },
  { name: 'google-news-rss', url: 'https://news.google.com/rss/search?q=test&hl=en-US&gl=US&ceid=US:en' },
  { name: 'telegram-embed', url: 'https://t.me/telegram/3?embed=1&mode=tme' },
  { name: 'google-translate', url: 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=test' },
  { name: 'bbc-rss', url: 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml' },
];

const PROBE_TIMEOUT = 4_000;

export async function GET() {
  const results = await Promise.all(
    PROBES.map(async (probe) => {
      const start = Date.now();
      // Probes are constants, but apply the same SSRF policy for consistency.
      if (!checkUpstreamUrl(probe.url).ok) {
        return { name: probe.name, ok: false, status: 0, ms: 0, error: 'blocked_by_upstream_policy' };
      }
      try {
        const res = await fetchWithTimeout(probe.url, {
          timeout: PROBE_TIMEOUT,
          method: probe.method ?? 'GET',
          headers: { 'User-Agent': 'IronSight/1.0 health-check' },
        });
        return {
          name: probe.name,
          ok: res.ok,
          status: res.status,
          ms: Date.now() - start,
        };
      } catch (err) {
        return {
          name: probe.name,
          ok: false,
          status: 0,
          ms: Date.now() - start,
          error: err instanceof Error ? err.message : 'unknown',
        };
      }
    })
  );

  const down = results.filter(r => !r.ok);

  return NextResponse.json({
    status: down.length === 0 ? 'ok' : down.length <= 2 ? 'degraded' : 'down',
    sources: results,
    circuitBreakers: getBreakerStates(),
    checked: new Date().toISOString(),
  }, {
    status: 200,
    headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' },
  });
}
