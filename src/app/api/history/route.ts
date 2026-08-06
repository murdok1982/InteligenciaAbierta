import { NextResponse } from 'next/server';
import { readHistory, historyEnabled, type HistoryType } from '@/lib/history';

export const dynamic = 'force-dynamic';

const VALID_TYPES: HistoryType[] = ['alerts', 'strikes', 'drones', 'fires'];
const MAX_HOURS = 24 * 7;

// Historial persistido para replay y análisis.
// GET /api/history?type=strikes&hours=24&conflict=iran-israel
export async function GET(req: Request) {
  const url = new URL(req.url);
  const type = url.searchParams.get('type') as HistoryType | null;
  const conflict = url.searchParams.get('conflict') ?? undefined;
  const hours = Math.min(Math.max(parseFloat(url.searchParams.get('hours') ?? '24') || 24, 0.25), MAX_HOURS);

  if (!type || !VALID_TYPES.includes(type)) {
    return NextResponse.json(
      { error: `type requerido (${VALID_TYPES.join(' | ')})` },
      { status: 400 }
    );
  }

  const toMs = Date.now();
  const fromMs = toMs - hours * 60 * 60_000;
  const records = await readHistory(type, fromMs, toMs, conflict);

  return NextResponse.json({
    enabled: historyEnabled(),
    type,
    conflict: conflict ?? 'all',
    hours,
    count: records.length,
    records,
  }, {
    headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=15' },
  });
}
