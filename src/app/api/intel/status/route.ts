import { NextResponse } from 'next/server';
import { providerStatus } from '@/lib/ai/provider';
import { registrySummary } from '@/lib/intel/source-registry';
import { storeStats } from '@/lib/intel/store';
import { isCasePersistenceEnabled } from '@/lib/intel/cases';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/intel/status — capability and persistence status. Reports exactly
// what is available; no capability is advertised optimistically.
export async function GET() {
  const [store] = await Promise.all([storeStats()]);

  return NextResponse.json({
    product: 'Inteligencia Abierta (IAO-X)',
    generatedAt: new Date().toISOString(),
    capabilities: {
      evidenceStore: { persistent: store.persistent, mode: store.persistent ? 'jsonl' : 'memory' },
      analystCases: { persistent: isCasePersistenceEnabled() },
      localAI: providerStatus(),
      graph: { enabled: true, projection: 'read-time' },
      fusion: { enabled: true, rules: ['CORR-ENTITY-TEMPORAL-001', 'CORR-CONTRADICTION-001', 'CORR-TREND-001'] },
    },
    registry: registrySummary(),
    store,
  }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
