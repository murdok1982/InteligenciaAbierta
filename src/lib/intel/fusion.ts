// Intelligence fusion: semantic deduplication, temporal/entity correlation,
// contradiction candidates and trend detection.
//
// Rules are deterministic and every output carries the evidence records, the
// rule IDs, limitations and alternative explanations. Temporal/geographic
// co-occurrence is NEVER presented as causality. Confidence is left
// uncalibrated (null) until an empirical calibration dataset exists.

import { randomUUID } from 'node:crypto';
import type { Correlation, IntelRecord } from './types';
import { NOT_CALIBRATED } from './types';

const HOUR = 60 * 60_000;
const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'has', 'have', 'are', 'was',
  'were', 'will', 'says', 'said', 'after', 'before', 'into', 'over', 'under', 'about',
  'el', 'la', 'los', 'las', 'de', 'del', 'que', 'en', 'por', 'con', 'una', 'unos',
  'y', 'o', 'al', 'se', 'su', 'sus', 'como', 'más', 'mas', 'pero', 'sin', 'sobre',
]);

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    // Keep numerals: "kills 5" and "kills 9" must not collapse into the same
    // record during semantic deduplication.
    .filter(t => (t.length >= 3 || /\d/.test(t)) && !STOPWORDS.has(t));
}

export function similarity(a: string, b: string): number {
  const setA = new Set(tokens(a));
  const setB = new Set(tokens(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) if (setB.has(token)) intersection += 1;
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface DedupeGroup {
  canonical: IntelRecord;
  duplicates: IntelRecord[];
  similarity: number;
}

export function dedupeSemantic(records: IntelRecord[], threshold = 0.82): DedupeGroup[] {
  const groups: DedupeGroup[] = [];

  for (const record of records) {
    let matched: DedupeGroup | null = null;
    let best = 0;

    // Compare headlines only: two reports with different casualty figures share
    // boilerplate summaries but are NOT duplicates.
    for (const group of groups) {
      const score = similarity(record.title, group.canonical.title);
      if (score >= threshold && score > best) {
        matched = group;
        best = score;
      }
    }

    if (matched) {
      matched.duplicates.push(record);
      if (record.quality.value > matched.canonical.quality.value) {
        matched.canonical = record;
      }
    } else {
      groups.push({ canonical: record, duplicates: [], similarity: 1 });
    }
  }

  return groups;
}

function timeOf(record: IntelRecord): number {
  const raw = record.publishedAt ?? record.firstSeenAt;
  const t = new Date(raw).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function sharedEntities(a: IntelRecord, b: IntelRecord): string[] {
  const namesA = new Set(a.entities.map(e => e.name.toLowerCase()));
  return b.entities.map(e => e.name).filter(name => namesA.has(name.toLowerCase()));
}

function extractNumbers(record: IntelRecord): number[] {
  const text = `${record.title} ${record.summary ?? ''}`;
  // Only numbers followed by casualty/death words are treated as claims.
  const out: number[] = [];
  const afterNumber = /\b(\d{1,4})\s+(?:people\s+)?(?:killed|dead|wounded|injured|casualties|muertos|heridos|fallecidos)\b/gi;
  for (const match of text.matchAll(afterNumber)) out.push(Number(match[1]));

  // "kills 5", "wounded 12", "dejó 7 muertos" (verb before the number)
  const beforeNumber = /\b(?:kills?|killed|wounds?|wounded|injures?|injured|leaves?|dejó|deja)\s+(\d{1,4})\b/gi;
  for (const match of text.matchAll(beforeNumber)) out.push(Number(match[1]));

  return [...new Set(out)];
}

const NEGATION_RE = /\b(denies|denied|no evidence|not responsible|did not|rejects|refutes|negó|niega|sin pruebas|no hubo)\b/i;

export interface FusionResult {
  correlations: Correlation[];
  groups: DedupeGroup[];
  deduplicated: number;
  computedAt: string;
}

export function fuse(records: IntelRecord[], options: { maxCorrelations?: number } = {}): FusionResult {
  const groups = dedupeSemantic(records);
  const canonical = groups.map(g => g.canonical);
  const correlations: Correlation[] = [];
  const maxCorrelations = options.maxCorrelations ?? 100;

  // ---- Entity + temporal correlation (co-occurrence, not causality) ----
  for (let i = 0; i < canonical.length; i++) {
    const a = canonical[i];
    if (a.entities.length === 0) continue;

    const related: IntelRecord[] = [];
    for (let j = i + 1; j < canonical.length; j++) {
      const b = canonical[j];
      const delta = Math.abs(timeOf(a) - timeOf(b));
      if (delta > 24 * HOUR) continue;
      if (sharedEntities(a, b).length > 0) related.push(b);
    }

    if (related.length >= 2) {
      const evidence = [a, ...related];
      const entityNames = [...new Set(evidence.flatMap(r => r.entities.map(e => e.name)))].slice(0, 6);
      correlations.push({
        id: randomUUID(),
        kind: 'entity',
        title: `Co-ocurrencia: ${entityNames.join(', ')}`,
        evidence: {
          recordIds: evidence.map(r => r.id),
          sourceIds: [...new Set(evidence.map(r => r.sourceId))],
          ruleIds: ['CORR-ENTITY-TEMPORAL-001'],
          explanation:
            `${evidence.length} registros de ${new Set(evidence.map(r => r.sourceId)).size} fuente(s) mencionan entidades compartidas dentro de una ventana de 24 h. ` +
            'La proximidad temporal y temática no demuestra relación causal.',
        },
        confidence: { ...NOT_CALIBRATED },
        limitations: [
          'Co-ocurrencia no implica causalidad.',
          'La extracción de entidades es por reglas (regex-v1), no un NER calibrado.',
          'Puede reflejar la misma cobertura mediática replicada.',
        ],
        alternatives: [
          'Ambos registros describen el mismo acontecimiento desde ángulos distintos.',
          'Ambos repiten una única fuente original no identificada.',
        ],
        computedAt: new Date().toISOString(),
      });
    }
  }

  // ---- Contradiction candidates ----
  for (let i = 0; i < canonical.length; i++) {
    const a = canonical[i];
    const numbersA = extractNumbers(a);
    const textA = `${a.title} ${a.summary ?? ''}`;

    for (let j = i + 1; j < canonical.length; j++) {
      const b = canonical[j];
      if (sharedEntities(a, b).length === 0) continue;
      if (Math.abs(timeOf(a) - timeOf(b)) > 72 * HOUR) continue;

      const textB = `${b.title} ${b.summary ?? ''}`;
      const numbersB = extractNumbers(b);
      const disagreement =
        numbersA.length > 0 &&
        numbersB.length > 0 &&
        !numbersA.some(n => numbersB.includes(n));
      const denial = (NEGATION_RE.test(textA) && !NEGATION_RE.test(textB)) ||
        (NEGATION_RE.test(textB) && !NEGATION_RE.test(textA));

      if (!disagreement && !denial) continue;

      correlations.push({
        id: randomUUID(),
        kind: 'contradiction',
        title: `Posible contradicción: ${a.entities[0]?.name ?? 'tema compartido'}`,
        evidence: {
          recordIds: [a.id, b.id],
          sourceIds: [a.sourceId, b.sourceId],
          ruleIds: ['CORR-CONTRADICTION-001'],
          explanation: denial
            ? 'Una fuente niega o rechaza explícitamente lo que la otra afirma. No se determina cuál es correcta.'
            : `Las cifras de bajas difieren (${numbersA.join('/')} frente a ${numbersB.join('/')}). No se determina cuál es correcta.`,
        },
        confidence: { ...NOT_CALIBRATED },
        limitations: [
          'Una contradicción aparente puede deberse a actualizaciones temporales de las cifras.',
          'Las fuentes pueden estar citando ventanas temporales distintas.',
          'No se ha verificado la exactitud de ninguna de las dos afirmaciones.',
        ],
        alternatives: [
          'Ambas cifras son correctas para momentos distintos del mismo incidente.',
          'Una de las fuentes está replicando un comunicado oficial sin verificación independiente.',
        ],
        computedAt: new Date().toISOString(),
      });
    }
  }

  // ---- Trend detection (volume by 6h bucket) ----
  const byTopic = new Map<string, IntelRecord[]>();
  for (const record of canonical) {
    for (const topic of record.topics) {
      const list = byTopic.get(topic) ?? [];
      list.push(record);
      byTopic.set(topic, list);
    }
  }

  const now = Date.now();
  for (const [topic, recordsForTopic] of byTopic) {
    if (recordsForTopic.length < 6) continue;
    const buckets = new Array(8).fill(0);
    for (const record of recordsForTopic) {
      const age = now - timeOf(record);
      if (age < 0 || age > 48 * HOUR) continue;
      buckets[7 - Math.min(7, Math.floor(age / (6 * HOUR)))] += 1;
    }
    const previous = buckets.slice(0, 7);
    const mean = previous.reduce((a, b) => a + b, 0) / previous.length;
    const latest = buckets[7];
    if (latest >= 3 && latest >= mean * 2) {
      const evidence = recordsForTopic.filter(r => now - timeOf(r) <= 6 * HOUR);
      correlations.push({
        id: randomUUID(),
        kind: 'trend',
        title: `Aumento de volumen: ${topic}`,
        evidence: {
          recordIds: evidence.map(r => r.id),
          sourceIds: [...new Set(evidence.map(r => r.sourceId))],
          ruleIds: ['CORR-TREND-001'],
          explanation: `${latest} registros en las últimas 6 h frente a una media de ${mean.toFixed(1)} en las 42 h previas.`,
        },
        confidence: { ...NOT_CALIBRATED },
        limitations: [
          'Un aumento de volumen puede reflejar mayor cobertura mediática, no más incidentes.',
          'La muestra puede estar sesgada por la disponibilidad de las fuentes.',
        ],
        alternatives: [
          'Un acontecimiento único está siendo replicado por muchos medios.',
          'Una fuente ha cambiado su frecuencia de publicación.',
        ],
        computedAt: new Date().toISOString(),
      });
    }
  }

  return {
    correlations: correlations.slice(0, maxCorrelations),
    groups,
    deduplicated: records.length - groups.length,
    computedAt: new Date().toISOString(),
  };
}
