import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let dir: string;
let store: typeof import('@/lib/intel/store');
let normalize: typeof import('@/lib/intel/normalize');
let cases: typeof import('@/lib/intel/cases');

function make(title: string, url: string) {
  return normalize.normalizeArticle({
    sourceId: 'google-news-rss',
    title,
    url,
    summary: 'Resumen de prueba para el store con longitud suficiente.',
    publishedAt: new Date().toISOString(),
  });
}

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'iao-store-'));
  process.env.DATA_DIR = dir;
  store = await import('@/lib/intel/store');
  normalize = await import('@/lib/intel/normalize');
  cases = await import('@/lib/intel/cases');
});

afterAll(async () => {
  delete process.env.DATA_DIR;
  await rm(dir, { recursive: true, force: true });
});

describe('evidence store JSONL', () => {
  it('persiste, deduplica por hash y consulta', async () => {
    const a = make('First persisted headline', 'https://example.test/1');
    const b = make('Second persisted headline', 'https://example.test/2');

    const first = await store.ingestRecords([a, b]);
    expect(first.persisted).toBe(true);
    expect(first.inserted.length).toBe(2);

    const duplicate = make('First persisted headline', 'https://example.test/1');
    const second = await store.ingestRecords([duplicate]);
    expect(second.inserted.length).toBe(0);
    expect(second.duplicates).toBe(1);

    const found = await store.queryRecords({ q: 'persisted', limit: 10 });
    expect(found.length).toBeGreaterThanOrEqual(2);

    const stats = await store.storeStats();
    expect(stats.persistent).toBe(true);
    expect(stats.records).toBeGreaterThanOrEqual(2);

    const files = await readFile(path.join(dir, `intel-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.jsonl`), 'utf8');
    expect(files).toContain(a.contentHash);
  });

  it('recupera un registro por id', async () => {
    const item = make('Retrievable by id', 'https://example.test/3');
    await store.ingestRecords([item]);
    const loaded = await store.getRecord(item.id);
    expect(loaded?.id).toBe(item.id);
  });
});

describe('casos de analista', () => {
  it('crea, actualiza y conserva historial', async () => {
    const created = await cases.createCase({ title: 'Caso de prueba', question: '¿Qué ocurrió?' });
    expect(created.revision).toBe(1);
    expect(cases.isCasePersistenceEnabled()).toBe(true);

    const updated = await cases.updateCase(created.id, {
      status: 'MONITORING',
      addNote: { kind: 'hypothesis', text: 'Hipótesis preliminar sujeta a verificación.' },
    });
    expect(updated?.status).toBe('MONITORING');
    expect(updated?.notes.length).toBe(1);
    expect(updated?.revision).toBe(2);
    expect(updated?.history.some(h => h.action === 'updated')).toBe(true);

    const fetched = await cases.getCase(created.id);
    expect(fetched?.id).toBe(created.id);
  });

  it('devuelve null para un caso inexistente', async () => {
    expect(await cases.getCase('33333333-3333-4333-8333-333333333333')).toBeNull();
  });
});
