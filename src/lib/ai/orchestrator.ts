// AI orchestration: evidence-only analysis with abstention, citation
// verification and a full audit envelope. The model never sees the whole
// store, only the evidence explicitly selected by the analyst.

import { getProvider, providerStatus } from './provider';
import { LLMUnavailableError } from './types';
import { getAgent, type AgentId } from './agents';
import { PROMPT_VERSION, SYSTEM_PROMPT, buildPrompt, guardEvidence, validateAIOutput, type AIOutput } from './prompt-guard';
import { getRecord } from '@/lib/intel/store';

const MAX_EVIDENCE = 12;

export interface AIAudit {
  providerId: string;
  modelId: string;
  promptVersion: string;
  agentId: AgentId;
  timestamp: string;
  inputRefs: string[];
  evidenceRefs: string[];
  durationMs: number;
  injectionSuspected: string[];
  processingStatus: 'COMPLETED' | 'ABSTAINED' | 'REJECTED' | 'UNAVAILABLE';
}

export type AnalysisResult =
  | { status: 'ok'; output: AIOutput; audit: AIAudit }
  | { status: 'abstained'; reason: string; audit: AIAudit }
  | { status: 'rejected'; reason: string; inventedCitations: string[]; audit: AIAudit }
  | { status: 'unavailable'; reason: string; provider: ReturnType<typeof providerStatus> };

export async function analyzeWithLocalAI(input: {
  question: string;
  evidenceIds: string[];
  agentId?: AgentId;
}): Promise<AnalysisResult> {
  const started = Date.now();
  const provider = getProvider();
  const agent = getAgent(input.agentId ?? 'REPORT-ANALYST');
  const evidenceIds = [...new Set(input.evidenceIds)].slice(0, MAX_EVIDENCE);

  const baseAudit: AIAudit = {
    providerId: provider.id,
    modelId: provider.model || 'unconfigured',
    promptVersion: PROMPT_VERSION,
    agentId: agent.id,
    timestamp: new Date().toISOString(),
    inputRefs: evidenceIds,
    evidenceRefs: evidenceIds,
    durationMs: 0,
    injectionSuspected: [],
    processingStatus: 'ABSTAINED',
  };

  if (!(await provider.available())) {
    return { status: 'unavailable', reason: 'no_local_model', provider: providerStatus() };
  }

  const records = [];
  for (const id of evidenceIds) {
    const record = await getRecord(id);
    if (record) records.push(record);
  }

  if (records.length === 0) {
    return {
      status: 'abstained',
      reason: 'no_evidence',
      audit: { ...baseAudit, evidenceRefs: [], durationMs: Date.now() - started },
    };
  }

  const guarded = records.map(guardEvidence);
  const system = `${SYSTEM_PROMPT}\n\nROL ACTIVO: ${agent.name}. Alcance permitido: ${agent.scope}`;
  const prompt = buildPrompt(input.question, guarded);

  try {
    const response = await provider.generate({
      system,
      prompt,
      format: 'json',
      temperature: 0,
      timeoutMs: 90_000,
    });

    const allowedIds = records.map(r => r.id);
    const validation = validateAIOutput(response.text, allowedIds);

    const audit: AIAudit = {
      ...baseAudit,
      providerId: response.providerId,
      modelId: response.modelId,
      durationMs: Date.now() - started,
      evidenceRefs: allowedIds,
      injectionSuspected: guarded.filter(g => g.injectionSuspected).map(g => g.id),
    };

    if (!validation.ok || !validation.output) {
      return {
        status: 'rejected',
        reason: validation.reason ?? 'invalid_output',
        inventedCitations: validation.inventedCitations,
        audit: { ...audit, processingStatus: 'REJECTED' },
      };
    }

    if (validation.output.status === 'abstained') {
      return {
        status: 'abstained',
        reason: validation.output.answer || 'insufficient_evidence',
        audit: { ...audit, processingStatus: 'ABSTAINED' },
      };
    }

    // The model may never promote its own synthesis to observed fact. Claims
    // it labels as facts are downgraded to source claims; only a human analyst
    // can promote evidence after independent verification.
    const output: AIOutput = {
      ...validation.output,
      claims: validation.output.claims.map(claim =>
        claim.classification === 'OBSERVED_FACT'
          ? { ...claim, classification: 'SOURCE_CLAIM' as const }
          : claim,
      ),
      limitations: [
        ...validation.output.limitations,
        ...(validation.output.claims.some(c => c.classification === 'OBSERVED_FACT')
          ? ['Las etiquetas "OBSERVED_FACT" generadas por el modelo se han degradado a "SOURCE_CLAIM".']
          : []),
      ],
    };

    return {
      status: 'ok',
      output,
      audit: { ...audit, processingStatus: 'COMPLETED' },
    };
  } catch (err) {
    const reason = err instanceof LLMUnavailableError ? 'llm_unavailable' : 'llm_error';
    return {
      status: 'unavailable',
      reason,
      provider: providerStatus(),
    };
  }
}
