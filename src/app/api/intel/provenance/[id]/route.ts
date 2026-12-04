import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRecord, isPersistent } from '@/lib/intel/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface Context {
  params: Promise<{ id: string }>;
}

// GET /api/intel/provenance/:id — canonical record + provenance + integrity.
export async function GET(_req: Request, context: Context) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  }

  const record = await getRecord(id);
  if (!record) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  return NextResponse.json({
    record,
    provenance: record.provenance,
    integrity: {
      contentHash: record.contentHash,
      algorithm: 'sha256',
      storage: isPersistent() ? 'jsonl' : 'memory',
      firstSeenAt: record.firstSeenAt,
      ingestedAt: record.ingestedAt,
      note: 'El hash identifica el contenido normalizado para deduplicación; no es una firma criptográfica del original.',
    },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
