import { NextResponse } from 'next/server';
import { buildGraph } from '@/lib/intel/graph';
import { queryRecords } from '@/lib/intel/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/intel/graph?q=Iran&hours=168
export async function GET(req: Request) {
  const url = new URL(req.url);
  const qRaw = url.searchParams.get('q');
  if (qRaw && qRaw.length > 200) {
    return NextResponse.json({ error: 'query_too_long', max: 200 }, { status: 400 });
  }
  const q = qRaw?.trim() || undefined;
  const hours = Math.min(Math.max(Number(url.searchParams.get('hours') ?? '168') || 168, 1), 24 * 30);

  const records = await queryRecords({
    fromMs: Date.now() - hours * 60 * 60_000,
    limit: 800,
  });

  const graph = buildGraph(records, { q });

  return NextResponse.json({
    ...graph,
    windowHours: hours,
    query: q ?? null,
    note: 'Toda arista deriva de al menos un registro de evidencia. RELATED_TO indica co-ocurrencia, no causalidad.',
  });
}
