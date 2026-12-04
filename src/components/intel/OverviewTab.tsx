'use client';

import { useConflict } from '@/lib/conflicts/context';
import { formatUtc, shortId } from './format';
import type { AlertsResponse, FeedResponse, IntelStatusResponse } from './types';
import { useIntelFetch } from './useIntel';
import { Badge, Callout, EmptyState, ErrorBanner, KvList, Panel, Skeleton } from './ui';

function severityTone(severity: string): 'ok' | 'warn' | 'danger' {
  if (severity === 'CRITICAL' || severity === 'HIGH') return 'danger';
  if (severity === 'MEDIUM') return 'warn';
  return 'ok';
}

export function OverviewTab() {
  const { key, config } = useConflict();
  const status = useIntelFetch<IntelStatusResponse>('/api/intel/status');
  const feed = useIntelFetch<FeedResponse>(`/api/intel/feed?conflict=${key}`, { allowStatuses: [503] });
  const alerts = useIntelFetch<AlertsResponse>(`/api/intel/alerts?conflict=${key}`);

  const refreshAll = () => {
    status.refetch();
    feed.refetch();
    alerts.refetch();
  };

  const statusData = status.data;
  const feedData = feed.data;
  const alertsData = alerts.data;

  return (
    <div className="intel-grid">
      <div className="intel-col-5 intel-stack">
        <Panel
          title="Capacidades reales"
          actions={
            <button type="button" className="intel-btn" onClick={refreshAll}>
              Actualizar
            </button>
          }
        >
          {status.loading && !statusData ? (
            <div role="status" aria-live="polite" aria-busy="true">
              <span className="sr-only">Cargando estado de capacidades</span>
              <Skeleton lines={7} />
            </div>
          ) : status.error && !statusData ? (
            <ErrorBanner
              message={status.error.message}
              status={status.error.status}
              onRetry={status.refetch}
              retrying={status.loading}
            />
          ) : statusData ? (
            <div className="intel-stack">
              <KvList
                items={[
                  {
                    label: 'Persistencia de evidencia',
                    value: statusData.capabilities.evidenceStore.persistent ? (
                      <Badge tone="ok">JSONL persistente</Badge>
                    ) : (
                      <Badge tone="warn">Memoria · no persistente</Badge>
                    ),
                  },
                  {
                    label: 'Casos de analista',
                    value: statusData.capabilities.analystCases.persistent ? (
                      <Badge tone="ok">Persistentes</Badge>
                    ) : (
                      <Badge tone="warn">Solo memoria</Badge>
                    ),
                  },
                  {
                    label: 'Modelo IA local',
                    value: statusData.capabilities.localAI.configured ? (
                      <span className="intel-row" style={{ gap: 6 }}>
                        <Badge tone="ok">{statusData.capabilities.localAI.id}</Badge>
                        <span className="intel-mono-xs">{statusData.capabilities.localAI.model}</span>
                      </span>
                    ) : (
                      <Badge tone="warn">No configurado</Badge>
                    ),
                  },
                  {
                    label: 'Registro de fuentes',
                    value: (
                      <span className="intel-row" style={{ gap: 6 }}>
                        <span>{statusData.registry.total} fuentes</span>
                        {statusData.registry.down > 0 ? (
                          <Badge tone="danger">{statusData.registry.down} DOWN</Badge>
                        ) : null}
                        {statusData.registry.degraded > 0 ? (
                          <Badge tone="warn">{statusData.registry.degraded} degradadas</Badge>
                        ) : null}
                      </span>
                    ),
                  },
                  {
                    label: 'Store de evidencia',
                    value: (
                      <span>
                        {statusData.store.records} registros · {statusData.store.inMemory} en memoria · retención{' '}
                        {statusData.store.retentionDays} días
                      </span>
                    ),
                  },
                  {
                    label: 'Proyección de grafo',
                    value: statusData.capabilities.graph.enabled ? (
                      <span className="intel-row" style={{ gap: 6 }}>
                        <Badge tone="ok">Activo</Badge>
                        <span className="intel-mono-xs">{statusData.capabilities.graph.projection}</span>
                      </span>
                    ) : (
                      <Badge tone="danger">Desactivado</Badge>
                    ),
                  },
                  {
                    label: 'Reglas de fusión',
                    value: (
                      <span className="intel-mono-xs">
                        {statusData.capabilities.fusion.rules.join(' · ') || 'Sin reglas declaradas'}
                      </span>
                    ),
                  },
                  {
                    label: 'Consultado',
                    value: <span className="intel-utc">{formatUtc(statusData.generatedAt)}</span>,
                  },
                ]}
              />
              {statusData.store.newest || statusData.store.oldest ? (
                <p className="intel-mono-xs" style={{ margin: 0 }}>
                  Evidencia más reciente: {formatUtc(statusData.store.newest)} · más antigua:{' '}
                  {formatUtc(statusData.store.oldest)}
                </p>
              ) : null}
            </div>
          ) : null}
        </Panel>

        <Panel
          title={`Resumen del feed · ${config.label}`}
          actions={
            <button type="button" className="intel-btn" onClick={feed.refetch} disabled={feed.loading}>
              {feed.loading ? 'Actualizando…' : 'Actualizar'}
            </button>
          }
        >
          {feed.loading && !feedData ? (
            <div role="status" aria-live="polite" aria-busy="true">
              <span className="sr-only">Cargando resumen del feed</span>
              <Skeleton lines={5} />
            </div>
          ) : feed.error && !feedData ? (
            <ErrorBanner
              message={feed.error.message}
              status={feed.error.status}
              onRetry={feed.refetch}
              retrying={feed.loading}
            />
          ) : feedData ? (
            <div className="intel-stack" aria-live="polite">
              <div className="intel-row">
                <Badge tone={feedData.degraded ? 'warn' : 'ok'}>
                  {feedData.degraded ? 'Feed degradado' : 'Feed operativo'}
                </Badge>
                <Badge tone="info">{feedData.conflict}</Badge>
                <span className="intel-mono-xs">Recolectado {formatUtc(feedData.collectedAt)}</span>
              </div>
              <KvList
                items={[
                  { label: 'Registros canónicos', value: feedData.records.length },
                  { label: 'Correlaciones', value: feedData.correlations.length },
                  { label: 'Deduplicados', value: feedData.deduplicated },
                  { label: 'Persistidos', value: feedData.persisted },
                  { label: 'Duplicados', value: feedData.duplicates },
                  { label: 'Feeds fallidos', value: feedData.failedFeeds.length },
                ]}
              />
              {feedData.failedFeeds.length > 0 ? (
                <details className="intel-details">
                  <summary>Detalle de fallos de feed ({feedData.failedFeeds.length})</summary>
                  <ul className="intel-list">
                    {feedData.failedFeeds.map((failed, index) => (
                      <li key={`${failed.url}-${index}`}>
                        <strong>{failed.source}</strong>: {failed.reason}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
              <Callout tone="info" title="Política de evidencia">
                {feedData.evidencePolicy}
              </Callout>
            </div>
          ) : null}
        </Panel>
      </div>

      <div className="intel-col-7 intel-stack">
        <Panel
          title="Alertas recientes (48 h)"
          actions={
            <button type="button" className="intel-btn" onClick={alerts.refetch} disabled={alerts.loading}>
              {alerts.loading ? 'Actualizando…' : 'Actualizar'}
            </button>
          }
        >
          {alerts.loading && !alertsData ? (
            <div role="status" aria-live="polite" aria-busy="true">
              <span className="sr-only">Cargando alertas</span>
              <Skeleton lines={6} />
            </div>
          ) : alerts.error && !alertsData ? (
            <ErrorBanner
              message={alerts.error.message}
              status={alerts.error.status}
              onRetry={alerts.refetch}
              retrying={alerts.loading}
            />
          ) : alertsData ? (
            <div className="intel-stack" aria-live="polite">
              <div className="intel-row-between">
                <div className="intel-row">
                  <span className="intel-mono-xs">
                    {alertsData.alerts.length} alertas sobre {alertsData.evidenceCount} registros
                  </span>
                  <Badge tone="neutral">Generado {formatUtc(alertsData.generatedAt)}</Badge>
                </div>
                <details className="intel-details">
                  <summary>Reglas activas ({alertsData.rules.length})</summary>
                  <ul className="intel-list">
                    {alertsData.rules.map(rule => (
                      <li key={rule.id}>
                        <span className="intel-code">{rule.id}</span> {rule.description}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>

              {alertsData.alerts.length === 0 ? (
                <EmptyState
                  title="Sin alertas en la ventana"
                  message="Las reglas deterministas no han disparado ninguna alerta en las últimas 48 horas. Actualiza cuando llegue nueva evidencia."
                  action={
                    <button type="button" className="intel-btn" onClick={alerts.refetch} disabled={alerts.loading}>
                      Actualizar
                    </button>
                  }
                />
              ) : (
                <div className="intel-stack">
                  {alertsData.alerts.map(alert => (
                    <article key={alert.dedupeKey} className="intel-card">
                      <div className="intel-card-head">
                        <h3 className="intel-card-title">{alert.trigger}</h3>
                        <div className="intel-row" style={{ gap: 4 }}>
                          <Badge tone={severityTone(alert.severity)}>{alert.severity}</Badge>
                          <Badge tone={alert.status === 'OPEN' ? 'warn' : 'neutral'}>{alert.status}</Badge>
                          {alert.singleSource ? <Badge tone="warn">Fuente única</Badge> : null}
                        </div>
                      </div>
                      <div className="intel-card-meta">
                        <span className="intel-code">{alert.ruleId}</span>
                        <span className="intel-utc">Emitida {formatUtc(alert.timestamp)}</span>
                        <span className="intel-utc">Expira {formatUtc(alert.expiresAt)}</span>
                        <span>Confianza: No calibrada</span>
                      </div>
                      <p style={{ margin: '6px 0 0', fontSize: 10, lineHeight: 1.5 }}>{alert.note}</p>
                      <div className="intel-row" style={{ marginTop: 6, gap: 4 }}>
                        <span className="intel-mono-xs">Evidencia:</span>
                        {alert.evidenceIds.slice(0, 6).map(id => (
                          <span key={id} className="intel-tag" title={id}>
                            {shortId(id)}
                          </span>
                        ))}
                        {alert.evidenceIds.length > 6 ? (
                          <span className="intel-mono-xs">+{alert.evidenceIds.length - 6}</span>
                        ) : null}
                      </div>
                      <div className="intel-row" style={{ marginTop: 4, gap: 4 }}>
                        <span className="intel-mono-xs">Fuentes:</span>
                        {alert.sourceIds.slice(0, 8).map(id => (
                          <span key={id} className="intel-tag" title={id}>
                            {id}
                          </span>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <Callout tone="info">{alertsData.confidencePolicy}</Callout>
            </div>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}

export default OverviewTab;
