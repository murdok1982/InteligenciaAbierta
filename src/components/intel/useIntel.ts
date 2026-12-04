'use client';

// Minimal read hook for the workbench. It owns one AbortController per request,
// aborts on unmount/dependency change and never re-fetches on render: the
// effect only depends on the URL, the enabled flag, the retry nonce and the
// allowlist of accepted HTTP statuses.

import { useCallback, useEffect, useState } from 'react';

export interface IntelApiError {
  status: number | null;
  message: string;
}

export interface IntelFetchState<T> {
  data: T | null;
  loading: boolean;
  error: IntelApiError | null;
  lastUpdated: Date | null;
  refetch: () => void;
}

interface FetchOptions {
  enabled?: boolean;
  /** Statuses whose JSON body must still be accepted (e.g. degraded feed = 503). */
  allowStatuses?: readonly number[];
}

interface IntelSnapshot<T> {
  requestKey: string;
  data: T | null;
  error: IntelApiError | null;
  lastUpdated: Date | null;
}

const CODE_MESSAGES: Record<string, string> = {
  invalid_json: 'solicitud inválida (JSON)',
  validation_failed: 'datos inválidos',
  invalid_id: 'identificador inválido',
  invalid_input: 'entrada inválida',
  not_found: 'recurso no encontrado',
  no_evidence: 'el caso no tiene evidencia asociada',
  version_conflict: 'conflicto de versión',
  upstream_unavailable: 'fuente no disponible',
  internal_error: 'error interno',
};

function fieldDetails(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  const parts: string[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as { path?: unknown; message?: unknown };
    const path = typeof item.path === 'string' ? item.path.trim() : '';
    const message = typeof item.message === 'string' ? item.message.trim() : '';
    if (!message) continue;
    parts.push(path ? `${path}: ${message}` : message);
  }
  return parts.length > 0 ? parts.join('; ') : null;
}

/** Builds one human-readable sentence from the API error envelope. */
export function describeApiError(status: number, body: unknown): string {
  let code = '';
  let message = '';
  let detail: string | null = null;

  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (typeof record.error === 'string') code = record.error;
    if (typeof record.message === 'string') message = record.message;
    detail = fieldDetails(record.fields);
  }

  const codeLabel = code ? (CODE_MESSAGES[code] ?? code) : '';
  const parts = [`HTTP ${status}`];
  if (codeLabel) parts.push(codeLabel);
  if (detail) parts.push(detail);
  else if (message) parts.push(message);
  return parts.join(' · ');
}

/** Network/abort failures and HTTP failures share the same shape. */
export function toIntelError(err: unknown): IntelApiError {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return { status: null, message: 'Solicitud cancelada' };
  }
  if (err instanceof Error) {
    return { status: null, message: err.message || 'Error de red' };
  }
  return { status: null, message: 'Error de red' };
}

export function useIntelFetch<T>(url: string | null, options: FetchOptions = {}): IntelFetchState<T> {
  const enabled = options.enabled ?? true;
  const allowKey = (options.allowStatuses ?? []).join(',');
  const [snapshot, setSnapshot] = useState<IntelSnapshot<T> | null>(null);
  const [nonce, setNonce] = useState(0);

  const refetch = useCallback(() => {
    setNonce(current => current + 1);
  }, []);

  const requestEnabled = Boolean(url) && enabled;
  const requestKey = url ? `${url}::${nonce}` : null;

  useEffect(() => {
    if (!url || !enabled) return;

    const controller = new AbortController();
    const key = `${url}::${nonce}`;
    const allowed = allowKey
      ? allowKey.split(',').map(value => Number(value)).filter(value => Number.isFinite(value))
      : [];
    let active = true;

    void (async () => {
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          cache: 'no-store',
          headers: { accept: 'application/json' },
        });
        const text = await response.text();
        let body: unknown = null;
        if (text.trim()) {
          try {
            body = JSON.parse(text);
          } catch {
            body = null;
          }
        }
        if (!active) return;

        if (!response.ok && !allowed.includes(response.status)) {
          setSnapshot(previous => ({
            requestKey: key,
            data: previous?.data ?? null,
            error: { status: response.status, message: describeApiError(response.status, body) },
            lastUpdated: previous?.lastUpdated ?? null,
          }));
          return;
        }
        if (body === null) {
          setSnapshot(previous => ({
            requestKey: key,
            data: previous?.data ?? null,
            error: { status: response.status, message: `HTTP ${response.status} · respuesta no JSON` },
            lastUpdated: previous?.lastUpdated ?? null,
          }));
          return;
        }

        setSnapshot({
          requestKey: key,
          data: body as T,
          error: null,
          lastUpdated: new Date(),
        });
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        setSnapshot(previous => ({
          requestKey: key,
          data: previous?.data ?? null,
          error: toIntelError(err),
          lastUpdated: previous?.lastUpdated ?? null,
        }));
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [url, enabled, nonce, allowKey]);

  const current = requestEnabled && requestKey !== null && snapshot?.requestKey === requestKey;
  const data = requestEnabled ? (current ? snapshot.data : snapshot?.data ?? null) : null;
  const loading = requestEnabled && !current;
  const error = current ? snapshot?.error ?? null : null;
  const lastUpdated = requestEnabled ? snapshot?.lastUpdated ?? null : null;

  return { data, loading, error, lastUpdated, refetch };
}
