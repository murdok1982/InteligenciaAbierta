import { useState, useEffect, useCallback, useRef } from 'react';
import { useConflict } from './conflicts/context';

// Backoff de reintentos tras error: 5s, 10s, 20s... hasta 2 min
const BASE_RETRY_MS = 5_000;
const MAX_RETRY_MS = 120_000;

export interface DataFeedOptions {
  // false = no hacer polling (p. ej. cuando otro transporte está activo)
  enabled?: boolean;
  // false = seguir consultando con la pestaña oculta (feeds críticos: alertas)
  pauseWhenHidden?: boolean;
}

export function useDataFeed<T>(url: string, interval: number = 60000, initialData: T | null = null, options: DataFeedOptions = {}) {
  const { enabled = true, pauseWhenHidden = true } = options;
  const [data, setData] = useState<T | null>(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const dataRef = useRef<T | null>(initialData);
  const failuresRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      // Cache-bust to ensure fresh data on each poll
      const bustUrl = `${url}${url.includes('?') ? '&' : '?'}_t=${Date.now()}`;
      const res = await fetch(bustUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      // Keep previous data if new response is empty (likely rate limited)
      const isEmpty = Array.isArray(json) ? json.length === 0 :
                      json && typeof json === 'object' && 'posts' in json ? json.posts?.length === 0 : false;
      if (!isEmpty || !dataRef.current) {
        dataRef.current = json;
        setData(json);
      }
      setLastUpdated(new Date());
      setError(null);
      failuresRef.current = 0;
    } catch (err) {
      failuresRef.current += 1;
      setError(err instanceof Error ? err.message : 'Failed to fetch');
    } finally {
      setLoading(false);
      inFlightRef.current = false;
    }
  }, [url]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    // Próximo ciclo: intervalo normal si va bien, backoff si hay errores
    const scheduleNext = () => {
      if (cancelled) return;
      const failures = failuresRef.current;
      const delay = failures === 0
        ? interval
        : Math.min(BASE_RETRY_MS * 2 ** (failures - 1), MAX_RETRY_MS);
      timerRef.current = setTimeout(run, delay);
    };

    const run = async () => {
      if (cancelled) return;
      // Pestaña oculta: no gastar red salvo feeds críticos; se reanuda al volver
      if (pauseWhenHidden && typeof document !== 'undefined' && document.hidden) {
        scheduleNext();
        return;
      }
      await fetchData();
      scheduleNext();
    };

    const onVisible = () => {
      if (pauseWhenHidden && typeof document !== 'undefined' && !document.hidden) {
        if (timerRef.current) clearTimeout(timerRef.current);
        run();
      }
    };

    run();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchData, interval, enabled, pauseWhenHidden]);

  return { data, loading, error, lastUpdated, refetch: fetchData };
}

/**
 * Like useDataFeed, but automatically appends the active conflict as a
 * `?conflict=<key>` query param. When the user toggles conflicts the URL
 * changes, so the feed re-fetches for the newly selected theater.
 */
export function useConflictFeed<T>(path: string, interval: number = 60000, initialData: T | null = null, options: DataFeedOptions = {}) {
  const { key } = useConflict();
  const url = `${path}${path.includes('?') ? '&' : '?'}conflict=${key}`;
  return useDataFeed<T>(url, interval, initialData, options);
}

/**
 * Feed de alertas con SSE como transporte principal y polling como respaldo.
 * Abre un EventSource a /api/alerts/stream; si el stream falla (proxy, red,
 * navegador antiguo) cae al polling REST de 15 s. Sigue activo con la
 * pestaña oculta para que las notificaciones lleguen siempre.
 */
export function useAlertFeed<T>() {
  const { key } = useConflict();
  const url = `/api/alerts?conflict=${key}`;
  const streamUrl = `/api/alerts/stream?conflict=${key}`;

  const [sseSupported] = useState(() => typeof EventSource !== 'undefined');
  const [streamFailed, setStreamFailed] = useState(false);
  const [streamData, setStreamData] = useState<T | null>(null);
  const [streamUpdated, setStreamUpdated] = useState<Date | null>(null);

  useEffect(() => {
    if (!sseSupported) return;
    const es = new EventSource(streamUrl);
    es.onopen = () => setStreamData(null);
    es.onmessage = (ev) => {
      try {
        setStreamData(JSON.parse(ev.data) as T);
        setStreamUpdated(new Date());
      } catch { /* payload corrupto — ignorar */ }
    };
    es.onerror = () => {
      es.close();
      setStreamFailed(true);
    };
    return () => es.close();
  }, [streamUrl, sseSupported]);

  // Polling de respaldo solo si el stream no funciona; sigue con pestaña oculta
  const polling = useDataFeed<T>(url, 15000, null, { enabled: !sseSupported || streamFailed, pauseWhenHidden: false });

  if (!sseSupported || streamFailed) return polling;
  return {
    data: streamData,
    loading: streamData === null,
    error: null,
    lastUpdated: streamUpdated,
    refetch: () => {},
  };
}

/** Forces a re-render every `ms` milliseconds so relative timestamps stay fresh. */
export function useTick(ms: number = 15000) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

export function timeAgo(date: string | Date): string {
  if (!date) return '';
  const now = new Date();
  const then = new Date(date);

  // Invalid date
  if (isNaN(then.getTime())) return '';

  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  const abs = Math.abs(seconds);

  if (abs < 60) return 'just now';
  if (abs < 3600) return `${Math.floor(abs / 60)}m ago`;
  if (abs < 86400) return `${Math.floor(abs / 3600)}h ago`;
  return `${Math.floor(abs / 86400)}d ago`;
}

export function formatPrice(price: number, decimals: number = 2): string {
  return price.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatChange(change: number, percent: number): string {
  const c = change ?? 0;
  const p = percent ?? 0;
  const sign = c >= 0 ? '+' : '';
  return `${sign}${c.toFixed(2)} (${sign}${p.toFixed(2)}%)`;
}
