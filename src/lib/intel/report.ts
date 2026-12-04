// Traceable report builder. Every section is derived from canonical records;
// "verified" here means provenance is present and complete, never that the
// underlying claim is true. Analyst hypotheses stay clearly separated.

import type { AnalystCase } from './cases';
import type { Correlation, IntelRecord } from './types';
import { NOT_CALIBRATED } from './types';
import { fuse } from './fusion';

export interface ReportSource {
  sourceId: string;
  attribution: string;
  license: string;
  termsUrl: string;
  records: number;
}

export interface IntelReport {
  caseId: string;
  title: string;
  question: string;
  generatedAt: string;
  status: AnalystCase['status'];
  executiveSummary: string;
  keyFindings: { title: string; explanation: string; evidenceIds: string[]; limitations: string[] }[];
  verifiedFacts: { title: string; publishedAt: string | null; sourceUrl: string | null; sourceId: string; quality: number; evidenceId: string }[];
  sourceClaims: { title: string; sourceId: string; publishedAt: string | null; quality: number; evidenceId: string }[];
  contradictions: { title: string; explanation: string; evidenceIds: string[]; limitations: string[] }[];
  confidence: typeof NOT_CALIBRATED;
  limitations: string[];
  timeline: { at: string; title: string; evidenceId: string }[];
  geographicContext: { place: string; lat: number; lon: number; precisionKm: number | null; aggregation: string; evidenceId: string }[];
  sources: ReportSource[];
  analystAssessment: { kind: string; text: string; createdAt: string }[];
  recordCount: number;
}

function escMd(value: string): string {
  return value
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/([\\`*_{}[\]<>#+|])/g, '\\$1');
}

function csvCell(value: unknown): string {
  let text = String(value ?? '');
  // Neutralise spreadsheet formula injection when the CSV is opened in
  // Excel/LibreOffice. The value stays readable, but is no longer executable.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function timeOf(record: IntelRecord): number {
  const t = new Date(record.publishedAt ?? record.firstSeenAt).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export function buildReport(item: AnalystCase, records: IntelRecord[], correlations?: Correlation[]): IntelReport {
  const relevant = records.filter(r => r.id);
  const fusion = correlations ? { correlations } : fuse(relevant);
  const sourcesMap = new Map<string, ReportSource>();

  for (const record of relevant) {
    const existing = sourcesMap.get(record.sourceId);
    if (existing) {
      existing.records += 1;
    } else {
      sourcesMap.set(record.sourceId, {
        sourceId: record.sourceId,
        attribution: record.provenance.attribution,
        license: record.provenance.license,
        termsUrl: record.provenance.termsUrl,
        records: 1,
      });
    }
  }

  const documented = relevant.filter(r => r.sourceUrl && r.quality.value >= 70);
  const contradictions = fusion.correlations.filter(c => c.kind === 'contradiction');

  const findings = fusion.correlations
    .filter(c => c.kind !== 'contradiction')
    .slice(0, 12)
    .map(c => ({
      title: c.title,
      explanation: c.evidence.explanation,
      evidenceIds: c.evidence.recordIds,
      limitations: c.limitations,
    }));

  const limitations = [
    'La puntuación de calidad mide completitud de metadatos, no veracidad.',
    'Las entidades se extraen mediante reglas (regex-v1); pueden faltar o duplicarse.',
    'La confianza no está calibrada empíricamente; no se muestran porcentajes.',
    'La co-ocurrencia temporal o geográfica no demuestra causalidad.',
    'Las traducciones automáticas no sustituyen al texto original.',
    'Fuentes públicas pueden estar sesgadas, retrasadas o replicar un mismo comunicado.',
  ];

  return {
    caseId: item.id,
    title: item.title,
    question: item.question,
    generatedAt: new Date().toISOString(),
    status: item.status,
    executiveSummary:
      `Caso "${item.title}" con ${relevant.length} registro(s) de ${sourcesMap.size} fuente(s). ` +
      `${documented.length} registro(s) tienen procedencia completa. ` +
      `${contradictions.length} posible(s) contradicción(es) detectada(s). ` +
      'Este informe organiza evidencia pública; no sustituye la verificación del analista.',
    keyFindings: findings,
    verifiedFacts: documented.slice(0, 100).map(r => ({
      title: r.title,
      publishedAt: r.publishedAt,
      sourceUrl: r.sourceUrl,
      sourceId: r.sourceId,
      quality: r.quality.value,
      evidenceId: r.id,
    })),
    sourceClaims: relevant.slice(0, 200).map(r => ({
      title: r.title,
      sourceId: r.sourceId,
      publishedAt: r.publishedAt,
      quality: r.quality.value,
      evidenceId: r.id,
    })),
    contradictions: contradictions.map(c => ({
      title: c.title,
      explanation: c.evidence.explanation,
      evidenceIds: c.evidence.recordIds,
      limitations: c.limitations,
    })),
    confidence: { ...NOT_CALIBRATED },
    limitations,
    timeline: relevant
      .slice()
      .sort((a, b) => timeOf(a) - timeOf(b))
      .slice(0, 300)
      .map(r => ({ at: r.publishedAt ?? r.firstSeenAt, title: r.title, evidenceId: r.id })),
    geographicContext: relevant
      .filter(r => r.geo)
      .slice(0, 200)
      .map(r => ({
        place: r.geo!.place,
        lat: r.geo!.lat,
        lon: r.geo!.lon,
        precisionKm: r.geo!.precisionKm,
        aggregation: r.geo!.aggregation,
        evidenceId: r.id,
      })),
    sources: [...sourcesMap.values()].sort((a, b) => b.records - a.records),
    analystAssessment: item.notes
      .filter(n => n.kind === 'assessment' || n.kind === 'hypothesis')
      .map(n => ({ kind: n.kind, text: n.text, createdAt: n.createdAt })),
    recordCount: relevant.length,
  };
}

export function reportToMarkdown(report: IntelReport): string {
  const lines: string[] = [];
  lines.push(`# ${escMd(report.title)}`);
  lines.push('');
  lines.push(`- **Caso:** \`${report.caseId}\``);
  lines.push(`- **Generado (UTC):** ${report.generatedAt}`);
  lines.push(`- **Estado:** ${report.status}`);
  lines.push(`- **Registros:** ${report.recordCount}`);
  lines.push('');
  lines.push('## 1. Resumen ejecutivo');
  lines.push('');
  lines.push(escMd(report.executiveSummary));
  lines.push('');
  lines.push('## 2. Hallazgos clave');
  lines.push('');
  if (report.keyFindings.length === 0) lines.push('_No se han identificado correlaciones con la evidencia disponible._');
  for (const finding of report.keyFindings) {
    lines.push(`### ${escMd(finding.title)}`);
    lines.push(escMd(finding.explanation));
    lines.push('');
    lines.push(`Evidencia: ${finding.evidenceIds.map(id => `[EV:${id}]`).join(', ')}`);
    lines.push('');
    lines.push('Limitaciones:');
    for (const l of finding.limitations) lines.push(`- ${escMd(l)}`);
    lines.push('');
  }

  lines.push('## 3. Hechos con procedencia documentada');
  lines.push('');
  lines.push('_Procedencia completa; esto no implica verificación factual independiente._');
  lines.push('');
  if (report.verifiedFacts.length === 0) lines.push('_Sin registros con procedencia completa._');
  for (const fact of report.verifiedFacts) {
    lines.push(`- ${escMd(fact.title)} — \`${fact.sourceId}\` · ${fact.publishedAt ?? 'fecha no disponible'} · calidad ${fact.quality}/100 [EV:${fact.evidenceId}]`);
  }
  lines.push('');

  lines.push('## 4. Afirmaciones de las fuentes');
  lines.push('');
  for (const claim of report.sourceClaims) {
    lines.push(`- [${escMd(claim.sourceId)}] ${escMd(claim.title)} [EV:${claim.evidenceId}]`);
  }
  if (report.sourceClaims.length === 0) lines.push('_Sin afirmaciones registradas._');
  lines.push('');

  lines.push('## 5. Contradicciones');
  lines.push('');
  if (report.contradictions.length === 0) lines.push('_No se detectaron contradicciones automáticas. La ausencia de detección no demuestra consistencia._');
  for (const c of report.contradictions) {
    lines.push(`### ${escMd(c.title)}`);
    lines.push(escMd(c.explanation));
    lines.push(`Evidencia: ${c.evidenceIds.map(id => `[EV:${id}]`).join(', ')}`);
    lines.push('');
  }

  lines.push('## 6. Confianza y limitaciones');
  lines.push('');
  lines.push(`**Confianza:** ${escMd(report.confidence.basis)}`);
  lines.push('');
  for (const l of report.limitations) lines.push(`- ${escMd(l)}`);
  lines.push('');

  lines.push('## 7. Cronología');
  lines.push('');
  for (const t of report.timeline) lines.push(`- ${t.at} — ${escMd(t.title)} [EV:${t.evidenceId}]`);
  if (report.timeline.length === 0) lines.push('_Sin eventos con fecha._');
  lines.push('');

  lines.push('## 8. Contexto geográfico');
  lines.push('');
  if (report.geographicContext.length === 0) lines.push('_Sin registros georreferenciados._');
  for (const g of report.geographicContext) {
    lines.push(`- ${escMd(g.place)} (${g.lat.toFixed(3)}, ${g.lon.toFixed(3)}) · ${g.aggregation} · precisión ${g.precisionKm ?? 'no declarada'} · [EV:${g.evidenceId}]`);
  }
  lines.push('');

  lines.push('## 9. Fuentes y referencias');
  lines.push('');
  for (const s of report.sources) {
    lines.push(`- \`${s.sourceId}\` — ${escMd(s.attribution)} · ${s.records} registro(s) · Licencia: ${escMd(s.license)}${s.termsUrl ? ` · ${s.termsUrl}` : ''}`);
  }
  lines.push('');

  lines.push('## 10. Evaluación del analista');
  lines.push('');
  if (report.analystAssessment.length === 0) lines.push('_Pendiente de evaluación humana._');
  for (const a of report.analystAssessment) {
    lines.push(`- **${a.kind.toUpperCase()}** (${a.createdAt}): ${escMd(a.text)}`);
  }
  lines.push('');
  lines.push('---');
  lines.push('_Generado por Inteligencia Abierta (IAO-X). Datos públicos; cada registro pertenece a su proveedor. Uso analítico, no operativo._');

  return lines.join('\n');
}

export function reportToCsv(report: IntelReport, records: IntelRecord[]): string {
  const header = ['evidence_id', 'source_id', 'title', 'published_at', 'source_url', 'quality', 'claim_class', 'language'];
  const rows = records.map(r => [
    r.id,
    r.sourceId,
    r.title,
    r.publishedAt ?? '',
    r.sourceUrl ?? '',
    String(r.quality.value),
    r.claimClass,
    r.language ?? '',
  ]);
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}

export function reportToGeoJson(records: IntelRecord[]) {
  return {
    type: 'FeatureCollection' as const,
    metadata: {
      generator: 'Inteligencia Abierta (IAO-X)',
      exported: new Date().toISOString(),
      note: 'Coordinates are configured place references, not measured incident locations.',
    },
    features: records.filter(r => r.geo).map(r => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [r.geo!.lon, r.geo!.lat] },
      properties: {
        evidenceId: r.id,
        title: r.title,
        sourceId: r.sourceId,
        sourceUrl: r.sourceUrl,
        publishedAt: r.publishedAt,
        precisionKm: r.geo!.precisionKm,
        aggregation: r.geo!.aggregation,
        quality: r.quality.value,
      },
    })),
  };
}
