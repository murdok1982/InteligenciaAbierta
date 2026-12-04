import { describe, expect, it } from 'vitest';
import { normalizeArticle } from '@/lib/intel/normalize';
import { dedupeSemantic, fuse } from '@/lib/intel/fusion';
import { buildGraph } from '@/lib/intel/graph';
import { generateAlerts, resetAlertState } from '@/lib/intel/alerts-rules';
import { buildReport, reportToCsv, reportToMarkdown } from '@/lib/intel/report';
import { listSources } from '@/lib/intel/source-registry';
import type { AnalystCase } from '@/lib/intel/cases';

function record(title: string, overrides: Partial<Parameters<typeof normalizeArticle>[0]> = {}) {
  return normalizeArticle({
    sourceId: 'google-news-rss',
    title,
    url: `https://news.google.com/rss/articles/${encodeURIComponent(title)}`,
    summary: 'Resumen público de prueba con suficiente longitud para el rubric de calidad.',
    publishedAt: new Date().toISOString(),
    ...overrides,
  });
}

describe('normalización y procedencia', () => {
  it('conserva publicación, primera captura e ingesta como campos distintos en UTC', () => {
    const item = record('Airstrike reported in southern Lebanon');
    expect(item.publishedAt).toBeTruthy();
    expect(item.firstSeenAt).toMatch(/Z$/);
    expect(item.ingestedAt).toMatch(/Z$/);
    expect(item.provenance.collectedAt).toMatch(/Z$/);
  });

  it('no inventa fecha de publicación cuando falta o es inválida', () => {
    expect(record('Strike report', { publishedAt: 'not-a-date' }).publishedAt).toBeNull();
    expect(record('Strike report', { publishedAt: '' }).publishedAt).toBeNull();
    expect(record('Strike report', { publishedAt: '2050-01-01T00:00:00Z' }).publishedAt).toBeNull();
  });

  it('no inventa coordenadas', () => {
    expect(record('Explosion near the port').geo).toBeNull();
  });

  it('genera un content hash estable para deduplicar', () => {
    const a = record('Same headline', { url: 'https://example.test/a' });
    const b = record('Same headline', { url: 'https://example.test/a' });
    const c = record('Same headline', { url: 'https://example.test/b' });
    expect(a.contentHash).toBe(b.contentHash);
    expect(a.contentHash).not.toBe(c.contentHash);
  });

  it('la calidad es un rubric de completitud y no una probabilidad de verdad', () => {
    const rich = record('Detailed strike report', { summary: 'x'.repeat(200) });
    const poor = record('No metadata', { publishedAt: null, summary: null, url: null });
    expect(rich.quality.rubricVersion).toBe('completeness-v1');
    expect(rich.quality.value).toBeGreaterThan(poor.quality.value);
    expect(rich.quality.factors).toContain('source_url_present');
  });

  it('descarta URLs no HTTP(S) para evitar javascript: en enlaces', () => {
    expect(record('Strike report', { url: 'javascript:alert(1)' }).sourceUrl).toBeNull();
    expect(record('Strike report', { url: 'data:text/html,<script>alert(1)</script>' }).sourceUrl).toBeNull();
    expect(record('Strike report', { url: 'https://example.test/a' }).sourceUrl).toBe('https://example.test/a');
  });

  it('marca la confianza como no calibrada', () => {
    const item = record('Strike report');
    expect(item.confidence.calibrated).toBe(false);
    expect(item.confidence.value).toBeNull();
  });
});

describe('fusión de inteligencia', () => {
  it('deduplica titulares semánticamente equivalentes sin perder evidencia', () => {
    const a = record('Missile strike hits Kyiv power station');
    const b = record('Missile strike hits the Kyiv power station');
    const groups = dedupeSemantic([a, b], 0.8);
    expect(groups.length).toBe(1);
    expect(groups[0].canonical).toBeTruthy();
    expect(groups[0].duplicates.length).toBe(1);
  });

  it('detecta contradicciones de cifras sin decidir cuál es correcta', () => {
    const a = record('Strike in Iran kills 5 people');
    const b = record('Strike in Iran kills 9 people');
    const result = fuse([a, b]);
    const contradiction = result.correlations.find(c => c.kind === 'contradiction');
    expect(contradiction).toBeTruthy();
    expect(contradiction?.confidence.value).toBeNull();
    expect(contradiction?.limitations.length).toBeGreaterThan(0);
    expect(contradiction?.alternatives.length).toBeGreaterThan(0);
    expect(contradiction?.evidence.ruleIds).toContain('CORR-CONTRADICTION-001');
  });

  it('no presenta co-ocurrencia como causalidad', () => {
    const items = [
      record('Iran and Israel exchange statements after strike'),
      record('Iran and Israel trade fire near border after strike'),
      record('Iran and Israel delegations meet after strike'),
    ];
    const result = fuse(items);
    for (const correlation of result.correlations) {
      expect(correlation.evidence.explanation).not.toMatch(/caused by|provoca/i);
      expect(correlation.evidence.explanation).toContain('no demuestra relación causal');
      expect(correlation.confidence.calibrated).toBe(false);
    }
  });
});

describe('grafo de conocimiento', () => {
  it('toda arista incluye al menos una evidencia', () => {
    const items = [record('Iran strike reported by local media'), record('Israel response reported after strike')];
    const graph = buildGraph(items);
    expect(graph.nodes.length).toBeGreaterThan(0);
    expect(graph.edges.length).toBeGreaterThan(0);
    for (const edge of graph.edges) {
      expect(edge.evidenceIds.length).toBeGreaterThan(0);
    }
    const mentions = graph.edges.filter(e => e.type === 'MENTIONS');
    expect(mentions.length).toBeGreaterThan(0);
  });
});

describe('alertas tempranas', () => {
  it('nunca emite CRITICAL desde una sola fuente no verificada', () => {
    resetAlertState();
    const items = [
      record('Major missile strike reported in Tehran'),
      record('Missile strike reported in Tehran again'),
    ];
    const alerts = generateAlerts(items);
    for (const alert of alerts) {
      if (alert.singleSource) expect(alert.severity).not.toBe('CRITICAL');
    }
  });
});

describe('alertas de estado de fuente', () => {
  it('emite aviso operativo sin elevarlo a crítico', () => {
    resetAlertState();
    const alerts = generateAlerts([], [], [{ sourceId: 'rss-test', healthStatus: 'DOWN' }]);
    const sourceAlert = alerts.find(a => a.ruleId === 'RULE-SOURCE-HEALTH-001');
    expect(sourceAlert).toBeTruthy();
    expect(sourceAlert?.severity).toBe('MEDIUM');
    expect(sourceAlert?.singleSource).toBe(true);
    expect(sourceAlert?.sourceIds).toEqual(['rss-test']);
    expect(sourceAlert?.confidence.value).toBeNull();
  });
});

describe('informes', () => {
  const testCase: AnalystCase = {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Caso # con *markdown* [peligroso]',
    question: '¿Qué ocurrió?',
    status: 'OPEN',
    tags: [],
    evidenceIds: [],
    notes: [{ id: 'n1', kind: 'assessment', text: 'Evaluación humana preliminar.', createdAt: new Date().toISOString() }],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    revision: 1,
    history: [],
  };

  it('incluye las diez secciones y citas de evidencia', () => {
    const items = [record('Strike in Iran kills 5 people'), record('Strike in Iran kills 9 people')];
    const report = buildReport(testCase, items);
    const md = reportToMarkdown(report);
    for (const heading of [
      'Resumen ejecutivo', 'Hallazgos clave', 'Hechos con procedencia documentada',
      'Afirmaciones de las fuentes', 'Contradicciones', 'Confianza y limitaciones',
      'Cronología', 'Contexto geográfico', 'Fuentes y referencias', 'Evaluación del analista',
    ]) {
      expect(md).toContain(heading);
    }
    expect(md).toMatch(/\[EV:[0-9a-f-]{36}\]/);
    expect(md).toContain('no implica verificación factual independiente');
  });

  it('neutraliza inyección de fórmulas en CSV', () => {
    const hostile = record('=cmd|\' /C calc\'!A1');
    const csv = reportToCsv(buildReport(testCase, [hostile]), [hostile]);
    expect(csv).toContain("'=cmd");
    expect(csv).not.toMatch(/^=cmd/m);
  });

  it('escapa markdown del título aportado por el usuario', () => {
    const report = buildReport(testCase, [record('Strike in Iran kills 5 people')]);
    const md = reportToMarkdown(report);
    expect(md).not.toContain('# Caso # con');
    expect(md).toContain('\\#');
  });
});

describe('registro de fuentes', () => {
  it('expone contratos completos sin secretos', () => {
    const sources = listSources();
    expect(sources.length).toBeGreaterThan(10);
    for (const source of sources) {
      expect(source.sourceId).toBeTruthy();
      expect(source.provider).toBeTruthy();
      expect(source.license).toBeTruthy();
      expect(source.attribution).toBeTruthy();
      expect(source.retryPolicy.backoff).toBe('exponential');
      expect(JSON.stringify(source)).not.toMatch(/api[_-]?key|secret|token/i);
    }
    expect(sources.some(s => s.sourceType === 'rss')).toBe(true);
    expect(sources.some(s => s.sourceType === 'official_alert')).toBe(true);
  });
});
