// Formatting helpers for the workbench. All timestamps render in UTC so the
// analyst never has to guess a timezone, and published vs captured time are
// labelled distinctly by the components.

/** ISO-8601 -> `YYYY-MM-DD HH:MM:SS UTC`, or an explicit missing/invalid label. */
export function formatUtc(iso: string | null | undefined): string {
  if (!iso) return 'No declarado';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Fecha inválida';
  return `${date.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}

/** Compact UTC date for dense rows: `MM-DD HH:MM UTC`. */
export function formatUtcShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Fecha inválida';
  return `${date.toISOString().slice(5, 16).replace('T', ' ')} UTC`;
}

/** Human-readable polling interval. */
export function formatInterval(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'manual';
  if (ms >= 60_000 && ms % 60_000 === 0) {
    return `${ms / 60_000} min`;
  }
  if (ms >= 1_000 && ms % 1_000 === 0) {
    return `${ms / 1_000} s`;
  }
  return `${ms} ms`;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1_000) return `${Math.round(ms)} ms`;
  return `${(ms / 1_000).toFixed(2)} s`;
}

export function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
