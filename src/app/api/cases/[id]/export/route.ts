import { NextResponse } from 'next/server';
import { CaseIdSchema } from '@/lib/intel/case-schema';
import { getCase } from '@/lib/intel/cases';
import { getRecord } from '@/lib/intel/store';
import { buildReport, reportToCsv, reportToGeoJson, reportToMarkdown } from '@/lib/intel/report';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const FORMATS = new Set(['markdown', 'md', 'json', 'csv', 'geojson']);

interface Context {
  params: Promise<{ id: string }>;
}

// GET /api/cases/:id/export?format=markdown|json|csv|geojson
export async function GET(req: Request, context: Context) {
  const { id } = await context.params;
  if (!CaseIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  }

  const url = new URL(req.url);
  const format = url.searchParams.get('format') ?? 'markdown';
  if (!FORMATS.has(format)) {
    return NextResponse.json({ error: 'format debe ser markdown | json | csv | geojson' }, { status: 400 });
  }

  const item = await getCase(id);
  if (!item) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const records = (await Promise.all(item.evidenceIds.map(evidenceId => getRecord(evidenceId))))
    .filter((r): r is NonNullable<typeof r> => r !== null);

  if (records.length === 0) {
    return NextResponse.json({
      error: 'no_evidence',
      message: 'El caso no tiene evidencia asociada. Añade registros antes de exportar.',
    }, { status: 409 });
  }

  const report = buildReport(item, records);
  const base = `iao-case-${id.slice(0, 8)}`;

  if (format === 'json') {
    return NextResponse.json({ case: item, report }, {
      headers: {
        'Content-Disposition': `attachment; filename="${base}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  if (format === 'csv') {
    return new Response(reportToCsv(report, records), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${base}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  if (format === 'geojson') {
    const geojson = reportToGeoJson(records);
    return new Response(JSON.stringify(geojson, null, 2), {
      headers: {
        'Content-Type': 'application/geo+json',
        'Content-Disposition': `attachment; filename="${base}.geojson"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  return new Response(reportToMarkdown(report), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${base}.md"`,
      'Cache-Control': 'no-store',
    },
  });
}
