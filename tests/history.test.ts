import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// history.ts lee DATA_DIR del entorno en cada llamada
const tmp = path.join(os.tmpdir(), `ironsight-test-${Date.now()}`);

describe('history (JSONL persistence)', () => {
  beforeEach(async () => {
    process.env.DATA_DIR = tmp;
    await fs.mkdir(tmp, { recursive: true });
  });

  afterEach(async () => {
    delete process.env.DATA_DIR;
    await fs.rm(tmp, { recursive: true, force: true });
  });

  it('no-op sin DATA_DIR', async () => {
    delete process.env.DATA_DIR;
    const { recordHistory, readHistory, historyEnabled } = await import('@/lib/history');
    expect(historyEnabled()).toBe(false);
    recordHistory('strikes', 'iran-israel', [{ title: 'x' }]);
    expect(await readHistory('strikes', 0, Date.now())).toEqual([]);
  });

  it('graba y lee registros con filtro de conflicto y tiempo', async () => {
    const { recordHistory, readHistory, historyEnabled } = await import('@/lib/history');
    expect(historyEnabled()).toBe(true);

    recordHistory('strikes', 'iran-israel', [{ title: 'Ataque A' }, { title: 'Ataque B' }]);
    recordHistory('strikes', 'russia-ukraine', [{ title: 'Ataque C' }]);

    // Esperar a que las colas de escritura terminen
    await new Promise(r => setTimeout(r, 100));

    const from = Date.now() - 24 * 60 * 60 * 1000;
    const all = await readHistory<{ title: string }>('strikes', from, Date.now());
    expect(all).toHaveLength(3);

    const ii = await readHistory<{ title: string }>('strikes', from, Date.now(), 'iran-israel');
    expect(ii).toHaveLength(2);
    expect(ii[0].conflict).toBe('iran-israel');
    expect(typeof ii[0].ts).toBe('number');
    expect(ii[0].data.title).toBe('Ataque A');

    const future = await readHistory('strikes', Date.now() + 1000, Date.now() + 2000);
    expect(future).toHaveLength(0);
  });

  it('tolera líneas corruptas al leer', async () => {
    const { readHistory } = await import('@/lib/history');
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const file = path.join(tmp, `alerts-${day}.jsonl`);
    await fs.writeFile(file, '{"_ts":' + Date.now() + ',"_conflict":"iran-israel","data":{"a":1}}\nESTO NO ES JSON\n\n');
    const recs = await readHistory('alerts', 0, Date.now());
    expect(recs).toHaveLength(1);
  });
});
