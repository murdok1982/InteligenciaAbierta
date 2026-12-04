import { NextResponse } from 'next/server';
import { generateAlerts } from '@/lib/intel/alerts-rules';
import { fuse } from '@/lib/intel/fusion';
import { queryRecords } from '@/lib/intel/store';
import { listSources } from '@/lib/intel/source-registry';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/intel/alerts — rule-based early warning over the last 48 h.
export async function GET() {
  const records = await queryRecords({ fromMs: Date.now() - 48 * 60 * 60_000, limit: 800 });
  const fusion = fuse(records);
  const alerts = generateAlerts(
    records,
    fusion.correlations,
    listSources().map(s => ({ sourceId: s.sourceId, healthStatus: s.healthStatus })),
  );

  return NextResponse.json({
    status: 'ok',
    alerts,
    rules: [
      { id: 'RULE-SOURCE-HEALTH-001', description: 'Cambio de estado de una fuente' },
      { id: 'RULE-CONFLICT-ACTIVITY-001', description: 'Actividad de ataque reciente (6 h)' },
      { id: 'RULE-CONTRADICTION-001', description: 'Contradicción informativa' },
      { id: 'RULE-TREND-CHANGE-001', description: 'Variación de volumen informativo' },
      { id: 'RULE-QUALITY-DROP-001', description: 'Deterioro de calidad de datos' },
    ],
    evidenceCount: records.length,
    confidencePolicy: 'Sin calibración empírica no se muestran porcentajes. Toda alerta incluye evidencia y limitaciones.',
    generatedAt: new Date().toISOString(),
  }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
