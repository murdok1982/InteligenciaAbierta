import { NextResponse } from 'next/server';
import { queryRecords } from '@/lib/intel/store';
import type { IntelRecord } from '@/lib/intel/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const KINDS = new Set<IntelRecord['kind']>(['document', 'article', 'event', 'claim']);

// GET /api/intel/records?q=&kind=&sourceId=&hours=&limit=
export async function GET(req: Request) {
  const url = new URL(req.url);
  const qRaw = url.searchParams.get('q');
  const kindRaw = url.searchParams.get('kind');
  const sourceIdRaw = url.searchParams.get('sourceId');

  if (kindRaw && !KINDS.has(kindRaw as IntelRecord['kind'])) {
    return NextResponse.json({ error: 'invalid_kind', allowed: [...KINDS] }, { status: 400 });
  }
  if (qRaw && qRaw.length > 200) {
    return NextResponse.json({ error: 'query_too_long', max: 200 }, { status: 400 });
  }
  if (sourceIdRaw && !/^[a-z0-9][a-z0-9-]{2,80}$/.test(sourceIdRaw)) {
    return NextResponse.json({ error: 'invalid_source_id' }, { status: 400 });
  }

  const q = qRaw?.trim() || undefined;
  const kind = kindRaw ? (kindRaw as IntelRecord['kind']) : undefined;
  const sourceId = sourceIdRaw ?? undefined;
  const hours = Math.min(Math.max(Number(url.searchParams.get('hours') ?? '48') || 48, 1), 24 * 30);
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? '200') || 200, 1), 1_000);

  const records = await queryRecords({
    q,
    kind,
    sourceId,
    fromMs: Date.now() - hours * 60 * 60_000,
    limit,
  });

  return NextResponse.json({
    records,
    count: records.length,
    windowHours: hours,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
