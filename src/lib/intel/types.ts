// Canonical intelligence model.
//
// Every object that enters the platform is traceable back to a public source.
// Published time, first-seen time and ingestion time are DISTINCT and stored
// in UTC. AI output is never mixed with observed facts: `claimClass` and
// `confidence.calibrated` make the epistemic status explicit.

export type RecordKind = 'document' | 'article' | 'event' | 'claim';

export type ProcessingStatus =
  | 'RAW'
  | 'NORMALIZED'
  | 'ENRICHED'
  | 'QUARANTINED'
  | 'FAILED';

export type ClaimClass =
  | 'OBSERVED_FACT'
  | 'SOURCE_CLAIM'
  | 'ANALYST_ASSESSMENT'
  | 'AI_HYPOTHESIS'
  | 'UNVERIFIED'
  | 'CONTRADICTED';

export type Classification = 'UNCLASSIFIED' | 'PUBLIC' | 'SENSITIVE_AGGREGATED';

export interface Provenance {
  sourceId: string;
  provider: string;
  sourceUrl: string | null;
  attribution: string;
  license: string;
  termsUrl: string;
  collectionMethod: 'rss' | 'json_api' | 'html_embed' | 'csv' | 'analyst_input' | 'manual';
  /** When the platform collected the item (UTC ISO-8601). */
  collectedAt: string;
  /** Source-declared publication time, null when absent/invalid. Never invented. */
  publishedAt: string | null;
  originalLanguage: string | null;
}

export interface Confidence {
  /** Null means "not calibrated": no percentage is shown to the analyst. */
  value: number | null;
  basis: string;
  calibrated: boolean;
  /** Optional sample size behind a calibrated score. */
  sampleSize?: number;
}

export interface QualityScore {
  value: number; // 0..100, rubric-based completeness check (not truth)
  rubricVersion: string;
  factors: string[];
}

export interface EntityRef {
  name: string;
  type: 'organization' | 'person' | 'location' | 'country' | 'topic' | 'unknown';
  method: 'regex-v1' | 'source-metadata' | 'analyst';
}

export interface GeoPoint {
  lat: number;
  lon: number;
  /** Configured place reference, not a measured incident location. */
  place: string;
  precisionKm: number | null;
  aggregation: 'point_reference' | 'city' | 'region' | 'country';
}

export interface IntelRecord {
  id: string;
  kind: RecordKind;
  sourceId: string;
  sourceUrl: string | null;
  publishedAt: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  ingestedAt: string;
  language: string | null;
  title: string;
  summary: string | null;
  /** SHA-256 of the normalized title + source URL; used for deduplication. */
  contentHash: string;
  provenance: Provenance;
  classification: Classification;
  processingStatus: ProcessingStatus;
  claimClass: ClaimClass;
  quality: QualityScore;
  confidence: Confidence;
  entities: EntityRef[];
  topics: string[];
  geo: GeoPoint | null;
  /** IDs of records that support/contradict this one. */
  relations: { type: 'SUPPORTS' | 'CONTRADICTS' | 'RELATED_TO'; targetId: string }[];
}

export interface CorrelationEvidence {
  recordIds: string[];
  sourceIds: string[];
  ruleIds: string[];
  explanation: string;
}

export interface Correlation {
  id: string;
  kind: 'temporal' | 'entity' | 'contradiction' | 'trend';
  title: string;
  evidence: CorrelationEvidence;
  confidence: Confidence;
  limitations: string[];
  alternatives: string[];
  computedAt: string;
}

export interface AlertRuleResult {
  ruleId: string;
  trigger: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'EXPIRED';
  evidenceIds: string[];
  sourceIds: string[];
  confidence: Confidence;
  singleSource: boolean;
  timestamp: string;
  expiresAt: string;
  dedupeKey: string;
  note: string;
}

export const NOT_CALIBRATED: Confidence = {
  value: null,
  basis: 'Sin evaluación empírica de calibración (v1). No se muestran porcentajes.',
  calibrated: false,
};
