// UI-side mirrors of the JSON contracts exposed by /api/intel/* and
// /api/cases/*. Canonical domain types are imported (type-only) from
// src/lib/intel/types.ts; the remaining shapes are response envelopes that
// only the workbench consumes.

import type { AlertRuleResult, Correlation, IntelRecord } from '@/lib/intel/types';

export type { AlertRuleResult, Correlation, IntelRecord };

export interface IntelStatusResponse {
  product: string;
  generatedAt: string;
  capabilities: {
    evidenceStore: { persistent: boolean; mode: string };
    analystCases: { persistent: boolean };
    localAI: { id: string; model: string | null; configured: boolean; localFirst: boolean };
    graph: { enabled: boolean; projection: string };
    fusion: { enabled: boolean; rules: string[] };
  };
  registry: RegistrySummary;
  store: StoreStats;
}

export interface RegistrySummary {
  total: number;
  byType: Record<string, number>;
  down: number;
  degraded: number;
  conflicts: string[];
  generatedAt: string;
}

export interface StoreStats {
  persistent: boolean;
  retentionDays: number;
  records: number;
  byKind: Record<string, number>;
  byStatus: Record<string, number>;
  inMemory: number;
  newest: string | null;
  oldest: string | null;
}

export interface FailedFeed {
  url: string;
  source: string;
  reason: string;
}

export interface FeedResponse {
  status: string;
  records: IntelRecord[];
  correlations: Correlation[];
  deduplicated: number;
  persisted: number;
  duplicates: number;
  failedFeeds: FailedFeed[];
  degraded: boolean;
  collectedAt: string;
  evidencePolicy: string;
  conflict: string;
  error?: string;
}

export interface AlertsResponse {
  status: string;
  alerts: AlertRuleResult[];
  rules: { id: string; description: string }[];
  evidenceCount: number;
  confidencePolicy: string;
  generatedAt: string;
}

export interface SourceContractRow {
  sourceId: string;
  provider: string;
  sourceType: string;
  endpoint: string | null;
  collectionMethod: string;
  license: string;
  termsUrl: string;
  attribution: string;
  enabled: boolean;
  pollingIntervalMs: number;
  timeoutMs: number;
  retryPolicy: { maxAttempts: number; backoff: string; jitter: boolean };
  rateLimit: { requests: number; windowMs: number } | null;
  parser: string;
  schema: string;
  healthHost: string | null;
  healthStatus: 'OK' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
  conflicts: string[];
}

export interface SourcesResponse {
  summary: RegistrySummary;
  sources: SourceContractRow[];
  generatedAt: string;
}

export type GraphNodeType = 'record' | 'entity' | 'source';

export interface GraphNodeRow {
  id: string;
  label: string;
  type: GraphNodeType;
  meta: Record<string, string | number | boolean | null>;
}

export interface GraphEdgeRow {
  id: string;
  source: string;
  target: string;
  type: string;
  evidenceIds: string[];
  ruleId: string;
}

export interface GraphResponse {
  nodes: GraphNodeRow[];
  edges: GraphEdgeRow[];
  stats: { records: number; entities: number; sources: number; edges: number; truncated: boolean };
  generatedAt: string;
  windowHours: number;
  query: string | null;
  note: string;
}

export interface RecordsResponse {
  records: IntelRecord[];
  count: number;
  windowHours: number;
}

export interface CaseNoteRow {
  id: string;
  kind: 'note' | 'hypothesis' | 'assessment';
  text: string;
  createdAt: string;
}

export interface AnalystCaseRow {
  id: string;
  title: string;
  question: string;
  status: 'OPEN' | 'MONITORING' | 'CLOSED';
  tags: string[];
  evidenceIds: string[];
  notes: CaseNoteRow[];
  createdAt: string;
  updatedAt: string;
  revision: number;
  history: { at: string; action: 'created' | 'updated'; summary: string }[];
}

export interface CasesListResponse {
  cases: AnalystCaseRow[];
  count: number;
  persistent: boolean;
  warning: string | null;
}

export interface CaseResponse {
  case: AnalystCaseRow;
}

export interface CreateCaseResponse {
  case: AnalystCaseRow;
  persistent: boolean;
}

export interface AIAuditRow {
  providerId: string;
  modelId: string;
  promptVersion: string;
  agentId: string;
  timestamp: string;
  inputRefs: string[];
  evidenceRefs: string[];
  durationMs: number;
  injectionSuspected: string[];
  processingStatus: string;
}

export interface AIClaimRow {
  text: string;
  classification: string;
  evidenceIds: string[];
}

export interface AIOutputRow {
  status: 'ok' | 'abstained';
  answer: string;
  claims: AIClaimRow[];
  limitations: string[];
  usedEvidence: string[];
}

export interface AIProviderStatusRow {
  id: string;
  model: string | null;
  configured: boolean;
  localFirst: boolean;
}

export type AnalyzeResponse =
  | { status: 'ok'; output: AIOutputRow; audit: AIAuditRow }
  | { status: 'abstained'; reason: string; audit: AIAuditRow }
  | { status: 'rejected'; reason: string; inventedCitations: string[]; audit: AIAuditRow }
  | { status: 'unavailable'; reason: string; provider: AIProviderStatusRow };

export interface ApiErrorBody {
  error?: unknown;
  message?: unknown;
  fields?: unknown;
}
