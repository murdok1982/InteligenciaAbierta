'use client';

import { useMemo } from 'react';
import { formatInterval, formatUtc } from './format';
import type { SourceContractRow, SourcesResponse } from './types';
import { useIntelFetch } from './useIntel';
import type { BadgeTone } from './ui';
import { Badge, Callout, EmptyState, ErrorBanner, Panel, Skeleton } from './ui';

function healthTone(status: SourceContractRow['healthStatus']): BadgeTone {
  switch (status) {
    case 'OK':
      return 'ok';
    case 'DEGRADED':
      return 'warn';
    case 'DOWN':
      return 'danger';
    default:
      return 'neutral';
  }
}

function typeEntries(byType: Record<string, number>): [string, number][] {
  return Object.entries(byType).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function SourcesTab() {
  const sources = useIntelFetch<SourcesResponse>('/api/intel/sources');
  const data = sources.data;

  const byType = useMemo(() => (data ? typeEntries(data.summary.byType) : []), [data]);

  return (
    <Panel
      title="Source Registry"
      actions={
        <button type="button" className="intel-btn" onClick={sources.refetch} disabled={sources.loading}>
          {sources.loading ? 'Actualizando…' : 'Actualizar'}
        </button>
      }
    >
      {sources.loading && !data ? (
        <div role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Cargando registro de fuentes</span>
          <Skeleton lines={9} />
        </div>
      ) : sources.error && !data ? (
        <ErrorBanner
          message={sources.error.message}
          status={sources.error.status}
          onRetry={sources.refetch}
          retrying={sources.loading}
        />
      ) : data ? (
        <div className="intel-stack">
          <div className="intel-row" aria-live="polite">
            <Badge tone="info">{data.summary.total} fuentes</Badge>
            <Badge tone={data.summary.down > 0 ? 'danger' : 'ok'}>{data.summary.down} DOWN</Badge>
            <Badge tone={data.summary.degraded > 0 ? 'warn' : 'ok'}>{data.summary.degraded} degradadas</Badge>
            <span className="intel-mono-xs">
              {data.summary.conflicts.length} teatros · generado {formatUtc(data.summary.generatedAt)}
            </span>
          </div>

          <div className="intel-row">
            {byType.map(([type, count]) => (
              <span key={type} className="intel-tag">
                {type}: {count}
              </span>
            ))}
          </div>

          <Callout tone="info" title="Cómo leer la salud">
            La salud proviene del circuit breaker por host. UNKNOWN significa que aún no hay telemetría de ese
            proveedor en esta sesión; no equivale a disponible.
          </Callout>

          {data.sources.length === 0 ? (
            <EmptyState
              title="Registro vacío"
              message="El registro declarativo no contiene fuentes. Revisa la configuración de teatros."
              action={
                <button type="button" className="intel-btn" onClick={sources.refetch}>
                  Actualizar
                </button>
              }
            />
          ) : (
            <>
              <p className="intel-mono-xs intel-scroll-hint">
                Desliza horizontalmente sobre la tabla para ver todas las columnas.
              </p>
              <div className="intel-scroll-x">
                <table className="intel-table">
                  <caption>
                    Contratos declarativos de fuentes públicas con licencia, atribución, límites y salud observada.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Proveedor</th>
                      <th scope="col">Tipo / método</th>
                      <th scope="col">Salud</th>
                      <th scope="col">Licencia</th>
                      <th scope="col">Términos</th>
                      <th scope="col">Polling</th>
                      <th scope="col">Timeout</th>
                      <th scope="col">Retry</th>
                      <th scope="col">Atribución</th>
                      <th scope="col">Activa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sources.map(source => (
                      <tr key={source.sourceId}>
                        <td>
                          <div style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{source.provider}</div>
                          <div className="intel-mono-xs">
                            <span className="intel-code">{source.sourceId}</span>
                          </div>
                          {source.endpoint ? (
                            <div className="intel-mono-xs" title={source.endpoint}>
                              {source.endpoint.replace(/^https?:\/\//, '').slice(0, 48)}
                              {source.endpoint.length > 56 ? '…' : ''}
                            </div>
                          ) : (
                            <div className="intel-mono-xs">sin endpoint público</div>
                          )}
                        </td>
                        <td>
                          <div>{source.sourceType}</div>
                          <div className="intel-mono-xs">
                            {source.collectionMethod} · {source.parser}
                          </div>
                          <div className="intel-mono-xs">{source.schema}</div>
                        </td>
                        <td>
                          <Badge tone={healthTone(source.healthStatus)}>{source.healthStatus}</Badge>
                          {source.healthHost ? (
                            <div className="intel-mono-xs" title={source.healthHost}>
                              {source.healthHost}
                            </div>
                          ) : null}
                        </td>
                        <td style={{ maxWidth: 220 }}>{source.license}</td>
                        <td>
                          {source.termsUrl ? (
                            <a
                              className="intel-link"
                              href={source.termsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={source.termsUrl}
                            >
                              terms ↗
                            </a>
                          ) : (
                            <span className="intel-mono-xs">—</span>
                          )}
                        </td>
                        <td className="intel-utc">{formatInterval(source.pollingIntervalMs)}</td>
                        <td className="intel-utc">{source.timeoutMs} ms</td>
                        <td>
                          {source.retryPolicy.maxAttempts}× {source.retryPolicy.backoff}
                          {source.retryPolicy.jitter ? ' + jitter' : ''}
                        </td>
                        <td style={{ maxWidth: 200 }} title={source.attribution}>
                          {source.attribution}
                        </td>
                        <td>
                          <Badge tone={source.enabled ? 'ok' : 'warn'}>{source.enabled ? 'Sí' : 'No'}</Badge>
                          <div className="intel-mono-xs">{source.conflicts.join(', ')}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : null}
    </Panel>
  );
}

export default SourcesTab;
