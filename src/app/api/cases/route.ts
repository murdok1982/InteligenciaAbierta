import { NextResponse } from 'next/server';
import { CaseCreateSchema } from '@/lib/intel/case-schema';
import { createCase, isCasePersistenceEnabled, listCases } from '@/lib/intel/cases';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? '50') || 50, 1), 200);
  const cases = await listCases(limit);

  return NextResponse.json({
    cases,
    count: cases.length,
    persistent: isCasePersistenceEnabled(),
    warning: isCasePersistenceEnabled()
      ? null
      : 'DATA_DIR no configurado: los casos viven en memoria y se pierden al reiniciar.',
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsed = CaseCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({
      error: 'validation_failed',
      fields: parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message })),
    }, { status: 400 });
  }

  try {
    const item = await createCase(parsed.data);
    return NextResponse.json({ case: item, persistent: isCasePersistenceEnabled() }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'storage_unavailable', message: 'No se pudo persistir el caso (DATA_DIR no escribible).' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
