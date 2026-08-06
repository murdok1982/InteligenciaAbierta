'use client';

import { useDataFeed } from '@/lib/hooks';

interface HealthSource {
  name: string;
  ok: boolean;
  status: number;
  ms: number;
}

interface HealthData {
  status: 'ok' | 'degraded' | 'down';
  sources: HealthSource[];
  checked: string;
}

const STATUS_COLOR = {
  ok: 'var(--green)',
  degraded: 'var(--amber)',
  down: 'var(--red)',
} as const;

// Punto de salud global de las fuentes upstream; tooltip con el detalle.
export default function HealthIndicator() {
  const { data } = useDataFeed<HealthData>('/api/health', 60000);

  if (!data) {
    return (
      <span className="flex items-center gap-1" title="Checking upstream sources...">
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-secondary)]" />
        SOURCES
      </span>
    );
  }

  const down = data.sources.filter(s => !s.ok);
  const tooltip = data.sources
    .map(s => `${s.ok ? '✓' : '✗'} ${s.name} (${s.ms}ms)`)
    .join('\n');

  return (
    <span className="flex items-center gap-1 cursor-help" title={tooltip}>
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ background: STATUS_COLOR[data.status], animation: data.status !== 'ok' ? 'pulse-dot 1s ease-in-out infinite' : undefined }}
      />
      SOURCES {data.sources.length - down.length}/{data.sources.length}
    </span>
  );
}
