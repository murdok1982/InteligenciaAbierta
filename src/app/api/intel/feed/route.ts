import { NextResponse } from 'next/server';
import { collectTheater } from '@/lib/intel/collect';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/intel/feed?conflict=iran-israel&force=1
// Canonical records + deterministic correlations for the active theater.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const result = await collectTheater(url.searchParams.get('conflict'), url.searchParams.get('force') === '1');

  if (result.degraded && result.records.length === 0) {
    return NextResponse.json({
      status: 'degraded',
      error: 'all_feeds_failed',
      ...result,
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json({
    status: result.degraded || result.storageError ? 'degraded' : 'ok',
    evidencePolicy: 'Cada registro conserva fuente, URL, fecha de publicación y fecha de captura. La calidad mide completitud, no veracidad.',
    ...result,
  }, {
    headers: {
      'Cache-Control': 'no-store',
      ...(result.degraded || result.storageError ? { 'x-intel-degraded': '1' } : {}),
    },
  });
}
