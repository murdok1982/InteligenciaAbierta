'use client';

// Small presentational primitives shared by every workbench tab. They keep the
// panels visually consistent and guarantee that loading / empty / error states
// exist in one place instead of being re-invented per tab.

import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'ok' | 'warn' | 'danger' | 'info' | 'ai' | 'derived';

export function Badge({
  tone = 'neutral',
  children,
  title,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  title?: string;
}) {
  return (
    <span className={`intel-badge intel-badge-${tone}`} title={title}>
      {children}
    </span>
  );
}

export function Panel({
  title,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={['intel-panel', className].filter(Boolean).join(' ')}>
      <header className="intel-panel-head">
        <h2 className="intel-panel-title">{title}</h2>
        {actions ? <div className="intel-row">{actions}</div> : null}
      </header>
      <div className="intel-panel-body">{children}</div>
    </section>
  );
}

const SKELETON_WIDTHS = [100, 92, 78, 86, 64, 71, 88, 55];

/** Structural skeleton: a stack of shimmering bars, never a lone spinner. */
export function Skeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div className="intel-skeleton-stack" aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          className="intel-skeleton"
          style={{ height: index === 0 ? 16 : 10, width: `${SKELETON_WIDTHS[index % SKELETON_WIDTHS.length]}%` }}
        />
      ))}
    </div>
  );
}

export function LoadingPanel({ label, lines = 4 }: { label: string; lines?: number }) {
  return (
    <div className="intel-panel" role="status" aria-live="polite" aria-busy="true">
      <div className="intel-panel-body">
        <span className="sr-only">{label}</span>
        <Skeleton lines={lines} />
      </div>
    </div>
  );
}

export function ErrorBanner({
  message,
  status,
  onRetry,
  retrying = false,
}: {
  message: string;
  status?: number | null;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div className="intel-callout intel-callout-danger" role="alert">
      <div className="intel-row-between">
        <div>
          <strong>{status ? `Error HTTP ${status}` : 'Error de solicitud'}</strong>
          <p style={{ margin: '4px 0 0', lineHeight: 1.5 }}>{message}</p>
        </div>
        {onRetry ? (
          <button type="button" className="intel-btn" onClick={onRetry} disabled={retrying}>
            {retrying ? 'Reintentando…' : 'Reintentar'}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="intel-empty">
      <span className="intel-empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="7.5" opacity="0.55" />
          <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" strokeLinecap="round" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <div className="intel-empty-body">
        <strong>{title}</strong>
        <p>{message}</p>
        {action}
      </div>
    </div>
  );
}

export function KvList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="intel-kv">
      {items.map(item => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'ai';
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className={`intel-callout intel-callout-${tone}`}>
      {title ? <strong>{title}</strong> : null}
      <div style={title ? { marginTop: 4 } : undefined}>{children}</div>
    </div>
  );
}
