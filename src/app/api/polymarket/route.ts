import { NextResponse } from 'next/server';
import { fetchUpstream } from '@/lib/upstream';
import { getConflictFromRequest } from '@/lib/conflicts';
import { polymarketMarketSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { server } = getConflictFromRequest(req);
  const KEYWORDS = server.polymarketKeywords;
  const EXCLUDE = server.polymarketExclude;
  try {
    const res = await fetchUpstream(
      'https://gamma-api.polymarket.com/markets?limit=500&closed=false&active=true&order=volume24hr&ascending=false',
      {
        timeout: 10000,
        headers: { 'User-Agent': 'IronSight/1.0' },
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { status: 'degraded', markets: [], error: 'polymarket_unavailable' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const raw: unknown = await res.json();
    if (!Array.isArray(raw)) {
      return NextResponse.json(
        { status: 'degraded', markets: [], error: 'invalid_payload' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    const data = raw
      .map(m => polymarketMarketSchema.safeParse(m))
      .filter(r => r.success)
      .map(r => r.data);

    const filtered = data
      .filter(m => KEYWORDS.test(m.question) && !EXCLUDE.test(m.question))
      .map(m => {
        let outcomes: string[] = [];
        let prices: string[] = [];
        try {
          outcomes = JSON.parse(m.outcomes) as string[];
          prices = JSON.parse(m.outcomePrices) as string[];
        } catch { /* malformed JSON fields — leave empty */ }

        return {
          id: m.id,
          question: m.question,
          slug: m.slug,
          outcomes: outcomes.map((o, i) => ({
            label: o,
            price: Math.round(parseFloat(prices[i] ?? '0') * 100),
          })),
          volume24hr: m.volume24hr,
          volumeTotal: parseFloat(m.volume) || 0,
          liquidity: parseFloat(m.liquidity) || 0,
          endDate: m.endDate,
          oneDayPriceChange: m.oneDayPriceChange,
          image: m.image,
        };
      })
      .sort((a, b) => {
        const aYes = a.outcomes.find(o => o.label === 'Yes')?.price ?? a.outcomes[0]?.price ?? 0;
        const bYes = b.outcomes.find(o => o.label === 'Yes')?.price ?? b.outcomes[0]?.price ?? 0;
        return bYes - aYes;
      })
      .slice(0, 20);

    return NextResponse.json({
      markets: filtered,
      count: filtered.length,
      updated: new Date().toISOString(),
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60' },
    });
  } catch {
    return NextResponse.json(
      { status: 'degraded', markets: [], error: 'polymarket_unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
