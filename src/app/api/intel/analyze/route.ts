import { NextResponse } from 'next/server';
import { z } from 'zod';
import { analyzeWithLocalAI } from '@/lib/ai/orchestrator';
import { AGENTS, type AgentId } from '@/lib/ai/agents';
import { recordAIAudit } from '@/lib/ai/audit-log';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const AGENT_IDS = AGENTS.map(a => a.id) as [AgentId, ...AgentId[]];

const AnalyzeSchema = z.object({
  question: z.string().trim().min(5).max(2_000),
  evidenceIds: z.array(z.string().uuid()).min(1).max(12),
  agentId: z.enum(AGENT_IDS).optional(),
}).strict();

// POST /api/intel/analyze
// Local-first, evidence-only analysis. Fails closed when no local model is
// available; never returns a fabricated answer.
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsed = AnalyzeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({
      error: 'validation_failed',
      fields: parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message })),
    }, { status: 400 });
  }

  const result = await analyzeWithLocalAI(parsed.data);
  await recordAIAudit(parsed.data.question, result);

  if (result.status === 'unavailable') {
    return NextResponse.json(result, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  if (result.status === 'rejected') {
    return NextResponse.json(result, { status: 422, headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
