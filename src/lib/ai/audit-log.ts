// Local AI audit log: append-only JSONL under DATA_DIR. Records the model,
// prompt version, evidence references, status and output hash. The analyst's
// raw question is hashed, not stored, to minimise sensitive content retention.
//
// Files are monthly (ai-audit-YYYYMM.jsonl) and retention deletes whole old
// files. An audit line is never rewritten.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { AnalysisResult } from './orchestrator';

const RETENTION_DAYS = 30;

function dataDir(): string | null {
  const dir = process.env.DATA_DIR;
  return dir && dir.trim() ? dir : null;
}

function fileFor(dir: string, when = new Date()): string {
  return path.join(dir, `ai-audit-${when.toISOString().slice(0, 7)}.jsonl`);
}

let lastPrune = 0;

export async function recordAIAudit(question: string, result: AnalysisResult): Promise<void> {
  const dir = dataDir();
  if (!dir) return;

  const entry = {
    at: new Date().toISOString(),
    questionHash: createHash('sha256').update(question).digest('hex'),
    status: result.status,
    audit: 'audit' in result ? result.audit : null,
    provider: result.status === 'unavailable' ? result.provider : null,
    output: result.status === 'ok'
      ? {
          claims: result.output.claims.length,
          usedEvidence: result.output.usedEvidence,
          outputHash: createHash('sha256').update(JSON.stringify(result.output)).digest('hex'),
        }
      : null,
    reason: 'reason' in result ? result.reason : null,
  };

  try {
    await fs.mkdir(dir, { recursive: true });
    await fs.appendFile(fileFor(dir), JSON.stringify(entry) + '\n', 'utf8');
    await pruneOldFiles(dir);
  } catch (err) {
    console.error('ai audit write error:', err instanceof Error ? err.message : 'unknown');
  }
}

async function pruneOldFiles(dir: string): Promise<void> {
  const now = Date.now();
  if (now - lastPrune < 24 * 60 * 60_000) return;
  lastPrune = now;

  try {
    const cutoff = now - RETENTION_DAYS * 24 * 60 * 60_000;
    const files = await fs.readdir(dir);
    await Promise.all(
      files
        .filter(f => /^ai-audit-\d{4}-\d{2}\.jsonl$/.test(f))
        .map(async f => {
          const month = f.match(/^ai-audit-(\d{4})-(\d{2})\.jsonl$/)!;
          // Keep the file if its month could still contain entries inside the
          // retention window (month granularity).
          const fileStart = new Date(`${month[1]}-${month[2]}-01T00:00:00Z`).getTime();
          const nextMonth = new Date(Date.UTC(Number(month[1]), Number(month[2]), 1)).getTime();
          if (nextMonth < cutoff && fileStart < cutoff) {
            await fs.rm(path.join(dir, f), { force: true });
          }
        }),
    );
  } catch {
    // directory unavailable: nothing to prune
  }
}
