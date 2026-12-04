// Analyst case store: append-only snapshots, persistent under DATA_DIR and
// bounded in memory otherwise. Local single-user mode; access control for
// multi-user deployments is documented as future work (no fake RBAC).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export type CaseStatus = 'OPEN' | 'MONITORING' | 'CLOSED';

export interface CaseNote {
  id: string;
  kind: 'note' | 'hypothesis' | 'assessment';
  text: string;
  createdAt: string;
}

export interface AnalystCase {
  id: string;
  title: string;
  question: string;
  status: CaseStatus;
  tags: string[];
  evidenceIds: string[];
  notes: CaseNote[];
  createdAt: string;
  updatedAt: string;
  revision: number;
  history: { at: string; action: 'created' | 'updated'; summary: string }[];
}

interface CaseLine {
  storedAt: string;
  case: AnalystCase;
}

const MAX_CASES = 500;
const memory = new Map<string, AnalystCase>();
const writeQueues = new Map<string, Promise<void>>();
let loaded = false;

function dataDir(): string | null {
  const dir = process.env.DATA_DIR;
  return dir && dir.trim() ? dir : null;
}

function fileFor(dir: string): string {
  return path.join(dir, `cases-${new Date().toISOString().slice(0, 7)}.jsonl`);
}

async function load(): Promise<void> {
  if (loaded) return;
  loaded = true;
  const dir = dataDir();
  if (!dir) return;
  try {
    const files = (await fs.readdir(dir)).filter(f => /^cases-\d{4}-\d{2}\.jsonl$/.test(f)).sort();
    for (const file of files.slice(-12)) {
      try {
        const text = await fs.readFile(path.join(dir, file), 'utf8');
        for (const line of text.split('\n')) {
          if (!line.trim()) continue;
          try {
            const parsed = JSON.parse(line) as CaseLine;
            if (parsed.case?.id) memory.set(parsed.case.id, parsed.case);
          } catch {
            // skip corrupt line
          }
        }
      } catch {
        // unreadable month: continue with the others
      }
    }
  } catch {
    // no cases yet
  }
}

async function persist(item: AnalystCase): Promise<void> {
  const dir = dataDir();
  if (!dir) return;
  const file = fileFor(dir);
  const line = JSON.stringify({ storedAt: new Date().toISOString(), case: item } satisfies CaseLine) + '\n';
  const previous = writeQueues.get(file) ?? Promise.resolve();
  const next = previous.then(async () => {
    await fs.mkdir(dir, { recursive: true });
    await fs.appendFile(file, line, 'utf8');
  });
  writeQueues.set(file, next.catch(() => undefined));

  try {
    await next;
  } catch (err) {
    console.error('case store write error:', err instanceof Error ? err.message : 'unknown');
    throw new Error('case_store_write_failed');
  }
}

export function isCasePersistenceEnabled(): boolean {
  return dataDir() !== null;
}

export async function createCase(input: { title: string; question: string; tags?: string[]; evidenceIds?: string[] }): Promise<AnalystCase> {
  await load();
  const now = new Date().toISOString();
  const item: AnalystCase = {
    id: randomUUID(),
    title: input.title,
    question: input.question,
    status: 'OPEN',
    tags: input.tags ?? [],
    evidenceIds: input.evidenceIds ?? [],
    notes: [],
    createdAt: now,
    updatedAt: now,
    revision: 1,
    history: [{ at: now, action: 'created', summary: 'Caso creado' }],
  };
  memory.set(item.id, item);
  if (memory.size > MAX_CASES) {
    const oldest = memory.keys().next().value;
    if (oldest !== undefined) memory.delete(oldest);
  }
  try {
    await persist(item);
  } catch {
    memory.delete(item.id);
    throw new Error('case_store_write_failed');
  }
  return item;
}

export async function getCase(id: string): Promise<AnalystCase | null> {
  await load();
  return memory.get(id) ?? null;
}

export async function listCases(limit = 100): Promise<AnalystCase[]> {
  await load();
  return [...memory.values()]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, Math.min(Math.max(limit, 1), MAX_CASES));
}

export interface CaseUpdate {
  title?: string;
  question?: string;
  status?: CaseStatus;
  tags?: string[];
  evidenceIds?: string[];
  addNote?: { kind: CaseNote['kind']; text: string };
}

export async function updateCase(id: string, update: CaseUpdate): Promise<AnalystCase | null> {
  await load();
  const current = memory.get(id);
  if (!current) return null;

  const now = new Date().toISOString();
  const next: AnalystCase = {
    ...current,
    title: update.title ?? current.title,
    question: update.question ?? current.question,
    status: update.status ?? current.status,
    tags: update.tags ?? current.tags,
    evidenceIds: update.evidenceIds
      ? [...new Set([...current.evidenceIds, ...update.evidenceIds])].slice(0, 500)
      : current.evidenceIds,
    notes: update.addNote
      ? [...current.notes, { id: randomUUID(), kind: update.addNote.kind, text: update.addNote.text, createdAt: now }].slice(-200)
      : current.notes,
    updatedAt: now,
    revision: current.revision + 1,
    history: [
      ...current.history,
      {
        at: now,
        action: 'updated' as const,
        summary: [
          update.title ? 'título' : null,
          update.status ? `estado=${update.status}` : null,
          update.addNote ? `nota ${update.addNote.kind}` : null,
          update.evidenceIds ? `+${update.evidenceIds.length} evidencia(s)` : null,
        ].filter(Boolean).join(', ') || 'actualización',
      },
    ].slice(-50),
  };

  memory.set(id, next);
  try {
    await persist(next);
  } catch {
    // Do not leave an in-memory state that claims to be persisted.
    memory.set(id, current);
    throw new Error('case_store_write_failed');
  }
  return next;
}
