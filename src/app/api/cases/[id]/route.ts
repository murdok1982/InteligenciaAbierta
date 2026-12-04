import { NextResponse } from 'next/server';
import { CaseIdSchema, CaseUpdateSchema } from '@/lib/intel/case-schema';
import { getCase, updateCase } from '@/lib/intel/cases';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, context: Context) {
  const { id } = await context.params;
  if (!CaseIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  }

  const item = await getCase(id);
  if (!item) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ case: item }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(req: Request, context: Context) {
  const { id } = await context.params;
  if (!CaseIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsed = CaseUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({
      error: 'validation_failed',
      fields: parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message })),
    }, { status: 400 });
  }

  try {
    const item = await updateCase(id, parsed.data);
    if (!item) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    return NextResponse.json({ case: item }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json(
      { error: 'storage_unavailable', message: 'No se pudo persistir la actualización.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
