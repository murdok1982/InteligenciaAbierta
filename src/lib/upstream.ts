// Robust upstream access: per-host circuit breaker + last-known-good stale
// fallback. Every fetch is validated against the upstream allowlist, capped in
// size, and checked again after redirects to prevent SSRF.
//
// fetchUpstream always returns a Response so routes keep their parsing logic;
// a stale body carries the `x-ironsight-stale: 1` header.

import { createHash } from 'node:crypto';
import { fetchWithTimeout, readTextWithLimit } from './fetcher';
import { TtlCache } from './cache';
import { assertUpstreamUrl, checkUpstreamUrl } from './security/upstream-policy';

interface BreakerState {
  failures: number;
  openedUntil: number;
}

interface CachedBody {
  text: string;
  contentType: string;
}

const FAILURE_THRESHOLD = 3;
const BASE_COOLDOWN_MS = 30_000;
const MAX_COOLDOWN_MS = 5 * 60_000;
const STALE_TTL_MS = 30 * 60_000;
const MAX_BODY_BYTES = 8 * 1024 * 1024;
// Do not retain very large bodies in memory: the stale copy is a resilience
// aid, not a content archive.
const MAX_CACHED_BYTES = 2 * 1024 * 1024;

const breakers = new Map<string, BreakerState>();
const lastGood = new TtlCache<CachedBody>(500, STALE_TTL_MS);

function stateFor(key: string): BreakerState {
  let s = breakers.get(key);
  if (!s) {
    s = { failures: 0, openedUntil: 0 };
    breakers.set(key, s);
  }
  return s;
}

function staleResponse(body: CachedBody): Response {
  return new Response(body.text, {
    status: 200,
    headers: { 'content-type': body.contentType, 'x-ironsight-stale': '1' },
  });
}

export interface FetchUpstreamOptions {
  timeout?: number;
  headers?: Record<string, string>;
  redirect?: RequestRedirect;
  // Circuit-breaker key; defaults to the URL host.
  breakerKey?: string;
  // Stale copy TTL; defaults to 30 min.
  staleTtlMs?: number;
  // Maximum accepted body size; defaults to 8 MiB.
  maxBytes?: number;
}

export async function fetchUpstream(url: string, options: FetchUpstreamOptions = {}): Promise<Response> {
  const parsed = assertUpstreamUrl(url);
  const key = options.breakerKey ?? parsed.host;
  const breaker = stateFor(key);
  // Hash the URL before using it as a cache key: some providers (ACLED) put
  // credentials in query params and they must not linger in map keys.
  const cacheKey = `${key}::${createHash('sha256').update(url).digest('hex')}`;
  const maxBytes = Math.min(options.maxBytes ?? MAX_BODY_BYTES, 64 * 1024 * 1024);

  const cached = lastGood.get(cacheKey);

  // Open circuit: do not hit the source; serve stale if available.
  if (breaker.openedUntil > Date.now()) {
    if (cached !== undefined) return staleResponse(cached);
    throw new Error(`Circuit breaker open for ${key}`);
  }

  let lastError: unknown = null;

  // One bounded retry with jitter for transient failures (network/5xx). A 4xx
  // is not retried: the request itself is wrong.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetchWithTimeout(url, {
        timeout: options.timeout ?? 10_000,
        headers: options.headers,
        redirect: options.redirect ?? 'follow',
        maxBytes,
      });

      // Redirects are followed by undici; re-validate the final destination.
      if (res.url && !checkUpstreamUrl(res.url).ok) {
        throw new Error('Upstream redirected to a disallowed host');
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const text = await readTextWithLimit(res, maxBytes);
      breaker.failures = 0;
      breaker.openedUntil = 0;

      const contentType = res.headers.get('content-type') ?? 'application/octet-stream';
      if (new TextEncoder().encode(text).byteLength <= MAX_CACHED_BYTES) {
        lastGood.set(cacheKey, { text, contentType }, options.staleTtlMs);
      }

      return new Response(text, {
        status: res.status,
        headers: { 'content-type': contentType },
      });
    } catch (err) {
      lastError = err;
      const message = err instanceof Error ? err.message : '';
      const retryable = !/^HTTP 4\d\d/.test(message);
      if (attempt >= 2 || !retryable) break;
      const delay = 150 + Math.random() * 200;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  breaker.failures += 1;
  if (breaker.failures >= FAILURE_THRESHOLD) {
    const base = Math.min(BASE_COOLDOWN_MS * 2 ** (breaker.failures - FAILURE_THRESHOLD), MAX_COOLDOWN_MS);
    // Jitter avoids synchronized retries across instances.
    const jitter = base * (0.8 + Math.random() * 0.4);
    breaker.openedUntil = Date.now() + jitter;
  }
  if (cached !== undefined) return staleResponse(cached);
  throw lastError instanceof Error ? lastError : new Error('Upstream request failed');
}

// Breaker state for /api/health.
export function getBreakerStates(): Record<string, { failures: number; open: boolean; opensInMs: number }> {
  const out: Record<string, { failures: number; open: boolean; opensInMs: number }> = {};
  for (const [key, s] of breakers) {
    out[key] = {
      failures: s.failures,
      open: s.openedUntil > Date.now(),
      opensInMs: Math.max(0, s.openedUntil - Date.now()),
    };
  }
  return out;
}
