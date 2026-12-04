// Rule-based early warning. Deterministic, explainable and deduplicated.
//
// A critical alert can never be produced from a single unverified source: in
// that case severity is capped and the alert is explicitly marked as such.

import { createHash } from 'node:crypto';
import type { AlertRuleResult, Correlation, IntelRecord } from './types';
import { NOT_CALIBRATED } from './types';

const COOLDOWN_MS = 30 * 60_000;
const emitted = new Map<string, number>();

function dedupeKey(ruleId: string, subject: string): string {
  return createHash('sha256').update(`${ruleId}|${subject.toLowerCase()}`).digest('hex').slice(0, 24);
}

function remember(key: string): boolean {
  const now = Date.now();
  const last = emitted.get(key);
  if (last !== undefined && now - last < COOLDOWN_MS) return false;
  emitted.set(key, now);
  if (emitted.size > 1_000) {
    for (const [k, ts] of emitted) if (now - ts > COOLDOWN_MS) emitted.delete(k);
  }
  return true;
}

function uniqueSources(records: IntelRecord[]): string[] {
  return [...new Set(records.map(r => r.sourceId))];
}

function alert(input: {
  ruleId: string;
  trigger: string;
  subject: string;
  severity: AlertRuleResult['severity'];
  records: IntelRecord[];
  sourceIds?: string[];
  ttlMs: number;
  note: string;
}): AlertRuleResult | null {
  const key = dedupeKey(input.ruleId, input.subject);
  if (!remember(key)) return null;

  const sourceIds = input.sourceIds ?? uniqueSources(input.records);
  const singleSource = sourceIds.length <= 1;
  let severity = input.severity;
  let note = input.note;

  if (singleSource && severity === 'CRITICAL') {
    severity = 'HIGH';
    note += ' Severidad limitada: una única fuente no verificada.';
  }

  const now = new Date();
  return {
    ruleId: input.ruleId,
    trigger: input.trigger,
    severity,
    status: 'OPEN',
    evidenceIds: input.records.map(r => r.id),
    sourceIds,
    confidence: { ...NOT_CALIBRATED },
    singleSource,
    timestamp: now.toISOString(),
    expiresAt: new Date(now.getTime() + input.ttlMs).toISOString(),
    dedupeKey: key,
    note,
  };
}

/** Clear the in-memory cooldown state (used by tests). */
export function resetAlertState(): void {
  emitted.clear();
}

export function generateAlerts(
  records: IntelRecord[],
  correlations: Correlation[] = [],
  sources: { sourceId: string; healthStatus: 'OK' | 'DEGRADED' | 'DOWN' | 'UNKNOWN' }[] = [],
): AlertRuleResult[] {
  const alerts: AlertRuleResult[] = [];
  const now = Date.now();

  // Rule 0: source health transitions. These are operational warnings, not
  // intelligence findings; they never claim a critical severity.
  for (const source of sources) {
    if (source.healthStatus !== 'DOWN' && source.healthStatus !== 'DEGRADED') continue;
    const result = alert({
      ruleId: 'RULE-SOURCE-HEALTH-001',
      trigger: source.healthStatus === 'DOWN' ? 'Fuente no disponible' : 'Fuente degradada',
      subject: source.sourceId,
      severity: source.healthStatus === 'DOWN' ? 'MEDIUM' : 'LOW',
      records: [],
      sourceIds: [source.sourceId],
      ttlMs: 30 * 60_000,
      note: 'Estado observado por el circuit breaker del host. No implica que el contenido previo sea inválido; revisa la fuente antes de usarla.',
    });
    if (result) alerts.push(result);
  }

  // Rule 1: recent strike/attack activity with at least two independent sources.
  const recentStrikes = records.filter(r =>
    r.topics.includes('military_strike') &&
    r.quality.value >= 50 &&
    now - new Date(r.publishedAt ?? r.firstSeenAt).getTime() <= 6 * 60 * 60_000
  );

  const byEntity = new Map<string, IntelRecord[]>();
  for (const record of recentStrikes) {
    const subject = record.entities.find(e => e.type === 'country' || e.type === 'location')?.name ?? 'theater';
    const list = byEntity.get(subject) ?? [];
    list.push(record);
    byEntity.set(subject, list);
  }

  for (const [subject, group] of byEntity) {
    const multi = uniqueSources(group).length >= 2;
    const result = alert({
      ruleId: 'RULE-CONFLICT-ACTIVITY-001',
      trigger: 'Actividad de ataque reciente',
      subject,
      severity: multi ? 'HIGH' : 'MEDIUM',
      records: group,
      ttlMs: 2 * 60 * 60_000,
      note: `${group.length} registro(s) de actividad militar/strike en las últimas 6 h. La corroboración por fuentes independientes es estructural, no una verificación factual.`,
    });
    if (result) alerts.push(result);
  }

  // Rule 2: contradiction candidates surfaced by fusion.
  for (const correlation of correlations.filter(c => c.kind === 'contradiction')) {
    const related = records.filter(r => correlation.evidence.recordIds.includes(r.id));
    if (related.length < 2) continue;
    const result = alert({
      ruleId: 'RULE-CONTRADICTION-001',
      trigger: 'Contradicción informativa',
      subject: correlation.title,
      severity: 'MEDIUM',
      records: related,
      ttlMs: 24 * 60 * 60_000,
      note: 'Afirmaciones incompatibles detectadas automáticamente. Requiere revisión humana; la plataforma no decide cuál es correcta.',
    });
    if (result) alerts.push(result);
  }

  // Rule 3: significant volume change.
  for (const correlation of correlations.filter(c => c.kind === 'trend')) {
    const related = records.filter(r => correlation.evidence.recordIds.includes(r.id));
    if (related.length === 0) continue;
    const result = alert({
      ruleId: 'RULE-TREND-CHANGE-001',
      trigger: 'Variación de volumen informativo',
      subject: correlation.title,
      severity: 'LOW',
      records: related,
      ttlMs: 6 * 60 * 60_000,
      note: 'Aumento de volumen de cobertura. Puede reflejar más atención mediática y no más incidentes.',
    });
    if (result) alerts.push(result);
  }

  // Rule 4: degraded data quality entering the pipeline.
  const lowQuality = records.filter(r => r.quality.value < 30);
  if (lowQuality.length >= 5) {
    const result = alert({
      ruleId: 'RULE-QUALITY-DROP-001',
      trigger: 'Deterioro de calidad de datos',
      subject: 'quality',
      severity: 'LOW',
      records: lowQuality.slice(0, 10),
      ttlMs: 12 * 60 * 60_000,
      note: `${lowQuality.length} registros con puntuación de completitud inferior a 30/100. Revisar fuentes antes de usarlos en informes.`,
    });
    if (result) alerts.push(result);
  }

  return alerts.sort((a, b) => {
    const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    return order[a.severity] - order[b.severity];
  });
}
