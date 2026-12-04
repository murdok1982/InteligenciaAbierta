// Persistencia ligera en JSONL (append-only) para historial y replay.
// Se activa con la variable de entorno DATA_DIR; sin ella es un no-op.
// Un archivo por tipo y día: <DATA_DIR>/<tipo>-YYYYMMDD.jsonl

import { promises as fs } from 'node:fs';
import path from 'node:path';

export type HistoryType = 'alerts' | 'strikes' | 'drones' | 'fires';

const RETENTION_DAYS = 7;
let lastPrune = 0;
const writeQueues = new Map<string, Promise<void>>();

function dataDir(): string | null {
  const dir = process.env.DATA_DIR;
  return dir && dir.trim() ? dir : null;
}

function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
}

function fileFor(dir: string, type: HistoryType, day: string): string {
  return path.join(dir, `${type}-${day}.jsonl`);
}

export function historyEnabled(): boolean {
  return dataDir() !== null;
}

// Encola escrituras por archivo para no intercalar líneas
export function recordHistory(type: HistoryType, conflict: string, entries: unknown[]): void {
  const dir = dataDir();
  if (!dir || entries.length === 0) return;

  const now = Date.now();
  const file = fileFor(dir, type, dayKey(now));
  const lines = entries
    .map(e => JSON.stringify({ _ts: now, _conflict: conflict, data: e }))
    .join('\n') + '\n';

  const prev = writeQueues.get(file) ?? Promise.resolve();
  const next = prev.then(async () => {
    await fs.mkdir(dir, { recursive: true });
    await fs.appendFile(file, lines, 'utf8');
  }).catch(err => console.error('history write error:', err));
  writeQueues.set(file, next);

  // Poda oportunista (como mucho una vez por hora)
  if (now - lastPrune > 60 * 60_000) {
    lastPrune = now;
    pruneOld(dir).catch(() => {});
  }
}

async function pruneOld(dir: string): Promise<void> {
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60_000;
  const files = await fs.readdir(dir);
  await Promise.all(files.map(async f => {
    const m = f.match(/-(\d{8})\.jsonl$/);
    if (!m) return;
    const day = `${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6, 8)}`;
    if (new Date(day).getTime() < cutoff) {
      await fs.rm(path.join(dir, f), { force: true });
    }
  }));
}

export interface HistoryRecord<T = unknown> {
  ts: number;
  conflict: string;
  data: T;
}

export async function readHistory<T = unknown>(
  type: HistoryType,
  fromMs: number,
  toMs: number,
  conflict?: string,
  maxRecords = 20_000
): Promise<HistoryRecord<T>[]> {
  const dir = dataDir();
  if (!dir) return [];

  const records: HistoryRecord<T>[] = [];
  // Iterar días en el rango (máx. RETENTION_DAYS+1 archivos)
  for (let day = new Date(fromMs); day.getTime() <= toMs; day = new Date(day.getTime() + 24 * 60 * 60_000)) {
    const file = fileFor(dir, type, dayKey(day.getTime()));
    let text: string;
    try {
      text = await fs.readFile(file, 'utf8');
    } catch {
      continue; // archivo inexistente
    }
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      try {
        const rec = JSON.parse(line) as { _ts: number; _conflict: string; data: T };
        if (rec._ts < fromMs || rec._ts > toMs) continue;
        if (conflict && rec._conflict !== conflict) continue;
        records.push({ ts: rec._ts, conflict: rec._conflict, data: rec.data });
        if (records.length >= maxRecords) return records;
      } catch { /* línea corrupta — saltar */ }
    }
  }
  return records;
}
