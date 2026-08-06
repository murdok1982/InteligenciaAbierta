// Acceso robusto a fuentes upstream: circuit breaker por host + respaldo
// con la última respuesta buena (stale) cuando la fuente falla.
//
// fetchUpstream devuelve siempre un Response para que las rutas no cambien
// su lógica de parseo; si el cuerpo viene de la caché stale lleva la
// cabecera `x-ironsight-stale: 1`.

import { fetchWithTimeout } from './fetcher';
import { TtlCache } from './cache';

interface BreakerState {
  failures: number;
  openedUntil: number;
}

const FAILURE_THRESHOLD = 3;
const BASE_COOLDOWN_MS = 30_000;
const MAX_COOLDOWN_MS = 5 * 60_000;
const STALE_TTL_MS = 30 * 60_000;

const breakers = new Map<string, BreakerState>();
const lastGood = new TtlCache<string>(500, STALE_TTL_MS);

function stateFor(key: string): BreakerState {
  let s = breakers.get(key);
  if (!s) {
    s = { failures: 0, openedUntil: 0 };
    breakers.set(key, s);
  }
  return s;
}

function staleResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'application/octet-stream', 'x-ironsight-stale': '1' },
  });
}

export interface FetchUpstreamOptions {
  timeout?: number;
  headers?: Record<string, string>;
  redirect?: RequestRedirect;
  // Clave del breaker; por defecto el host de la URL
  breakerKey?: string;
  // TTL de la copia stale; por defecto 30 min
  staleTtlMs?: number;
}

export async function fetchUpstream(url: string, options: FetchUpstreamOptions = {}): Promise<Response> {
  const key = options.breakerKey ?? new URL(url).host;
  const breaker = stateFor(key);
  const cacheKey = `${key}::${url}`;

  const cached = lastGood.get(cacheKey);

  // Circuito abierto: no molestar a la fuente; servir stale si existe
  if (breaker.openedUntil > Date.now()) {
    if (cached !== undefined) return staleResponse(cached);
    throw new Error(`Circuit breaker abierto para ${key}`);
  }

  try {
    const res = await fetchWithTimeout(url, {
      timeout: options.timeout ?? 10_000,
      headers: options.headers,
      redirect: options.redirect,
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const text = await res.text();
    breaker.failures = 0;
    breaker.openedUntil = 0;
    lastGood.set(cacheKey, text, options.staleTtlMs);

    return new Response(text, {
      status: res.status,
      headers: { 'content-type': res.headers.get('content-type') ?? 'application/octet-stream' },
    });
  } catch (err) {
    breaker.failures += 1;
    if (breaker.failures >= FAILURE_THRESHOLD) {
      const cooldown = Math.min(BASE_COOLDOWN_MS * 2 ** (breaker.failures - FAILURE_THRESHOLD), MAX_COOLDOWN_MS);
      breaker.openedUntil = Date.now() + cooldown;
    }
    if (cached !== undefined) return staleResponse(cached);
    throw err;
  }
}

// Estado de los breakers para el endpoint /api/health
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
