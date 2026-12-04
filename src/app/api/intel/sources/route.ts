import { NextResponse } from 'next/server';
import { listSources, registrySummary } from '@/lib/intel/source-registry';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/intel/sources — declarative source contracts + health.
export async function GET() {
  return NextResponse.json({
    summary: registrySummary(),
    sources: listSources(),
    generatedAt: new Date().toISOString(),
  }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
