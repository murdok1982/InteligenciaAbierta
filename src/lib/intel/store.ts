// Evidence store: append-only JSONL under DATA_DIR, with a bounded in-memory
// fallback when persistence is disabled. No database is required for the
// local-first deployment; the interface is intentionally small so it can be
// replaced by PostgreSQL/PostGIS later without touching callers.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { IntelRecord } from './types';

const MAX_MEMORY_RECORDS = 5_000;
const RETENTION_DAYS = 30;
const MAX_QUERY_RECORDS = 5_000;
const DEFAULT_QUERY_LIMIT = 500;

interface StoredLine {
  storedAt: string;
  record: IntelRecord;
}

const memory = new Map<string, IntelRecord>();
const seenHashes = new Map<string, string>();
const writeQueues = new Map<string, Promise<void>>();
let loadedPersistent = false;
let lastPrune = 0;

export function storeDir(): string | null {
  const dir = process.env.DATA_DIR;
  return dir && dir.trim() ? dir : null;
}

export function isPersistent(): boolean {
  return storeDir() !== null;
}

function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
}

function fileFor(dir: string, day: string): string {
  return path.join(dir, `intel-${day}.jsonl`);
}

function remember(record: IntelRecord): void {
  if (seenHashes.has(record.contentHash)) return;
  seenHashes.set(record.contentHash, record.id);
  memory.set(record.id, record);
  if (memory.size > MAX_MEMORY_RECORDS) {
    const oldest = memory.keys().next().value;
    if (oldest !== undefined) memory.delete(oldest);
  }
}

function epochOf(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

async function loadRecent(): Promise<void> {
  if (loadedPersistent) return;
  loadedPersistent = true;

  const dir = storeDir();
  if (!dir) return;

  const now = Date.now();
  for (let i = 0; i < 2; i++) {
    const file = fileFor(dir, dayKey(now - i * 24 * 60 * 60_000));
    try {
      const text = await fs.readFile(file, 'utf8');
      for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line) as StoredLine;
          if (parsed?.record?.id && parsed.record.contentHash) remember(parsed.record);
        } catch {
          // corrupt line: skip, never fail the whole store
        }
      }
    } catch {
      // file does not exist yet
    }
  }
}

export interface IngestResult {
  inserted: IntelRecord[];
  duplicates: number;
  persisted: boolean;
  skipped: number;
  error?: 'write_failed';
}

export async function ingestRecords(records: IntelRecord[]): Promise<IngestResult> {
  await loadRecent();

  const fresh: IntelRecord[] = [];
  let duplicates = 0;

  for (const record of records) {
    if (!record.id || !record.contentHash) continue;
    if (seenHashes.has(record.contentHash)) {
      duplicates += 1;
      continue;
    }
    remember(record);
    fresh.push(record);
  }

  const dir = storeDir();
  if (!dir || fresh.length === 0) {
    return { inserted: fresh, duplicates, persisted: false, skipped: records.length - fresh.length - duplicates };
  }

  const now = Date.now();
  const file = fileFor(dir, dayKey(now));
  const lines = fresh
    .map(record => JSON.stringify({ storedAt: new Date(now).toISOString(), record } satisfies StoredLine))
    .join('\n') + '\n';

  const previous = writeQueues.get(file) ?? Promise.resolve();
  const next = previous.then(async () => {
    await fs.mkdir(dir, { recursive: true });
    await fs.appendFile(file, lines, 'utf8');
  });
  // Keep the queue usable after a failure, but propagate the error to this
  // caller instead of reporting a false success.
  writeQueues.set(file, next.catch(() => undefined));

  try {
    await next;
  } catch (err) {
    console.error('intel store write error:', err instanceof Error ? err.message : 'unknown');
    // The records were not persisted: allow a retry to re-insert them.
    for (const record of fresh) {
      seenHashes.delete(record.contentHash);
      memory.delete(record.id);
    }
    return {
      inserted: [],
      duplicates,
      persisted: false,
      skipped: records.length - duplicates,
      error: 'write_failed',
    };
  }

  if (now - lastPrune > 60 * 60_000) {
    lastPrune = now;
    pruneOld(dir).catch(() => {});
  }

  return { inserted: fresh, duplicates, persisted: true, skipped: records.length - fresh.length - duplicates };
}

async function pruneOld(dir: string): Promise<void> {
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60_000;
  const files = await fs.readdir(dir);
  await Promise.all(files.map(async f => {
    const match = f.match(/^intel-(\d{8})\.jsonl$/);
    if (!match) return;
    const day = `${match[1].slice(0, 4)}-${match[1].slice(4, 6)}-${match[1].slice(6, 8)}`;
    if (new Date(day).getTime() < cutoff) {
      await fs.rm(path.join(dir, f), { force: true });
    }
  }));
}

export interface QueryOptions {
  kind?: IntelRecord['kind'];
  sourceId?: string;
  fromMs?: number;
  toMs?: number;
  q?: string;
  limit?: number;
}

export async function queryRecords(options: QueryOptions = {}): Promise<IntelRecord[]> {
  await loadRecent();

  const fromMs = options.fromMs ?? 0;
  const toMs = options.toMs ?? Date.now();
  const needle = options.q?.trim().toLowerCase() ?? '';
  const limit = Math.min(Math.max(options.limit ?? DEFAULT_QUERY_LIMIT, 1), MAX_QUERY_RECORDS);

  const pool = new Map<string, IntelRecord>();

  if (isPersistent()) {
    const dir = storeDir()!;
    const days = Math.min(RETENTION_DAYS, Math.ceil((toMs - fromMs) / (24 * 60 * 60_000)) + 1);
    for (let i = 0; i < days; i++) {
      const file = fileFor(dir, dayKey(toMs - i * 24 * 60 * 60_000));
      let text: string;
      try {
        text = await fs.readFile(file, 'utf8');
      } catch {
        continue;
      }
      for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line) as StoredLine;
          const record = parsed.record;
          if (record?.id) pool.set(record.id, record);
        } catch {
          // skip corrupt line
        }
      }
    }
  }

  for (const record of memory.values()) pool.set(record.id, record);

  const results: IntelRecord[] = [];
  for (const record of pool.values()) {
    const ts = epochOf(record.publishedAt ?? record.firstSeenAt);
    if (ts < fromMs || ts > toMs) continue;
    if (options.kind && record.kind !== options.kind) continue;
    if (options.sourceId && record.sourceId !== options.sourceId) continue;
    if (needle) {
      const haystack = `${record.title} ${record.summary ?? ''} ${record.entities.map(e => e.name).join(' ')}`.toLowerCase();
      if (!haystack.includes(needle)) continue;
    }
    results.push(record);
  }

  results.sort((a, b) => epochOf(b.publishedAt ?? b.firstSeenAt) - epochOf(a.publishedAt ?? a.firstSeenAt));
  return results.slice(0, limit);
}

export async function getRecord(id: string): Promise<IntelRecord | null> {
  await loadRecent();
  const inMemory = memory.get(id);
  if (inMemory) return inMemory;

  const dir = storeDir();
  if (!dir) return null;

  for (let i = 0; i < 7; i++) {
    const file = fileFor(dir, dayKey(Date.now() - i * 24 * 60 * 60_000));
    try {
      const text = await fs.readFile(file, 'utf8');
      for (const line of text.split('\n')) {
        if (!line.includes(id)) continue;
        try {
          const parsed = JSON.parse(line) as StoredLine;
          if (parsed.record?.id === id) return parsed.record;
        } catch {
          // skip
        }
      }
    } catch {
      // file absent
    }
  }
  return null;
}

export async function storeStats() {
  await loadRecent();
  const records = await queryRecords({ limit: MAX_QUERY_RECORDS });
  const byKind: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  for (const record of records) {
    byKind[record.kind] = (byKind[record.kind] ?? 0) + 1;
    byStatus[record.processingStatus] = (byStatus[record.processingStatus] ?? 0) + 1;
  }
  return {
    persistent: isPersistent(),
    retentionDays: RETENTION_DAYS,
    records: records.length,
    byKind,
    byStatus,
    inMemory: memory.size,
    newest: records[0]?.publishedAt ?? records[0]?.firstSeenAt ?? null,
    oldest: records[records.length - 1]?.publishedAt ?? records[records.length - 1]?.firstSeenAt ?? null,
  };
}
