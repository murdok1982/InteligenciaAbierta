'use client';

import { useMemo, useState } from 'react';
import { useConflict } from '@/lib/conflicts/context';
import { formatUtc, hostOf, shortId } from './format';
import type { Correlation, FeedResponse, IntelRecord } from './types';
import { useIntelFetch } from './useIntel';
import type { BadgeTone } from './ui';
import { Badge, Callout, EmptyState, ErrorBanner, Panel, Skeleton } from './ui';

const CORRELATION_KINDS: Correlation['kind'][] = ['temporal', 'entity', 'contradiction', 'trend'];

function claimTone(claimClass: IntelRecord['claimClass']): BadgeTone {
  switch (claimClass) {
    case 'OBSERVED_FACT':
      return 'ok';
    case 'SOURCE_CLAIM':
      return 'info';
    case 'ANALYST_ASSESSMENT':
      return 'neutral';
    case 'AI_HYPOTHESIS':
      return 'ai';
    case 'UNVERIFIED':
      return 'warn';
    case 'CONTRADICTED':
      return 'danger';
    default:
      return 'neutral';
  }
}

function processingTone(status: IntelRecord['processingStatus']): BadgeTone {
  if (status === 'QUARANTINED' || status === 'FAILED') return 'danger';
  if (status === 'RAW') return 'warn';
  if (status === 'ENRICHED') return 'ok';
  return 'neutral';
}

function correlationTone(kind: Correlation['kind']): BadgeTone {
  if (kind === 'contradiction') return 'danger';
  if (kind === 'entity') return 'info';
  if (kind === 'trend') return 'warn';
  return 'neutral';
}

function RecordCard({ record }: { record: IntelRecord }) {
  const href = record.provenance.sourceUrl ?? record.sourceUrl;
  return (
    <article className="intel-card">
      <div className="intel-card-head">
        <h3 className="intel-card-title">{record.title}</h3>
        <div className="intel-row" style={{ gap: 4 }}>
          <Badge tone={claimTone(record.claimClass)}>{record.claimClass}</Badge>
          <Badge tone="neutral" title={record.quality.factors.join(' · ') || undefined}>
            Calidad {record.quality.value}/100 · {record.quality.rubricVersion}
          </Badge>
        </div>
      </div>

      <div className="intel-card-meta">
        <span>
          {record.provenance.attribution} · <span className="intel-code">{record.sourceId}</span>
        </span>
        <span>Tipo: {record.kind}</span>
        <span>Idioma: {record.language ?? 'no declarado'}</span>
      </div>

      <div className="intel-card-meta" style={{ marginTop: 4 }}>
        <span className="intel-utc">Publicado {formatUtc(record.publishedAt)}</span>
        <span className="intel-utc">Capturado {formatUtc(record.firstSeenAt)}</span>
        <span className="intel-utc">Último visto {formatUtc(record.lastSeenAt)}</span>
      </div>

      <div className="intel-row" style={{ marginTop: 6, gap: 4 }}>
        <Badge tone="neutral" title={record.confidence.basis}>
          Confianza: No calibrada
        </Badge>
        <Badge tone={processingTone(record.processingStatus)}>{record.processingStatus}</Badge>
        <Badge tone="neutral">{record.classification}</Badge>
      </div>

      {record.summary ? (
        <details className="intel-details">
          <summary>Resumen</summary>
          <p style={{ margin: '4px 0 0', fontSize: 10, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
            {record.summary}
          </p>
        </details>
      ) : null}

      {record.entities.length > 0 ? (
        <div className="intel-row" style={{ marginTop: 6, gap: 4 }}>
          <span className="intel-mono-xs">Entidades:</span>
          {record.entities.slice(0, 10).map(entity => (
            <span
              key={`${entity.name}-${entity.type}-${entity.method}`}
              className="intel-tag"
              title={`${entity.type} · ${entity.method}`}
            >
              {entity.name}
            </span>
          ))}
          {record.entities.length > 10 ? (
            <span className="intel-mono-xs">+{record.entities.length - 10}</span>
          ) : null}
        </div>
      ) : null}

      {record.topics.length > 0 ? (
        <div className="intel-row" style={{ marginTop: 4, gap: 4 }}>
          <span className="intel-mono-xs">Topics:</span>
          {record.topics.slice(0, 12).map(topic => (
            <span key={topic} className="intel-tag">
              {topic}
            </span>
          ))}
        </div>
      ) : null}

      <div className="intel-row-between" style={{ marginTop: 8 }}>
        <span className="intel-mono-xs">
          <span className="intel-code">{shortId(record.id)}</span>
          {record.geo ? ` · ${record.geo.place}` : ' · sin geo'}
        </span>
        {href ? (
          <a
            className="intel-link"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            title={href}
          >
            Abrir original ↗ {hostOf(href) ? <span className="intel-mono-xs">({hostOf(href)})</span> : null}
          </a>
        ) : (
          <span className="intel-mono-xs">Sin URL original</span>
        )}
      </div>
    </article>
  );
}

function CorrelationCard({ correlation }: { correlation: Correlation }) {
  return (
    <article className="intel-card">
      <div className="intel-card-head">
        <h3 className="intel-card-title">{correlation.title}</h3>
        <div className="intel-row" style={{ gap: 4 }}>
          <Badge tone={correlationTone(correlation.kind)}>{correlation.kind}</Badge>
          <Badge tone="derived">Derivado</Badge>
        </div>
      </div>

      <p style={{ margin: '0 0 6px', fontSize: 10, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
        {correlation.evidence.explanation}
      </p>

      <div className="intel-card-meta">
        <span>{correlation.evidence.recordIds.length} registros</span>
        <span>{correlation.evidence.sourceIds.length} fuentes</span>
        <span>Confianza: No calibrada</span>
        <span className="intel-utc">Calculado {formatUtc(correlation.computedAt)}</span>
      </div>

      <div className="intel-row" style={{ marginTop: 4, gap: 4 }}>
        <span className="intel-mono-xs">Reglas:</span>
        {correlation.evidence.ruleIds.map(rule => (
          <span key={rule} className="intel-code">
            {rule}
          </span>
        ))}
      </div>

      <details className="intel-details">
        <summary>Limitaciones y alternativas</summary>
        <ul className="intel-list">
          {correlation.limitations.map(limitation => (
            <li key={limitation}>{limitation}</li>
          ))}
          {correlation.alternatives.map(alternative => (
            <li key={alternative}>Alternativa: {alternative}</li>
          ))}
          {correlation.limitations.length === 0 && correlation.alternatives.length === 0 ? (
            <li>Sin limitaciones declaradas.</li>
          ) : null}
        </ul>
      </details>

      <details className="intel-details">
        <summary>IDs de evidencia ({correlation.evidence.recordIds.length})</summary>
        <div className="intel-row" style={{ gap: 4 }}>
          {correlation.evidence.recordIds.map(id => (
            <span key={id} className="intel-tag" title={id}>
              {shortId(id)}
            </span>
          ))}
        </div>
      </details>
    </article>
  );
}

export function FusionTab() {
  const { key, config } = useConflict();
  const feed = useIntelFetch<FeedResponse>(`/api/intel/feed?conflict=${key}`, { allowStatuses: [503] });
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | Correlation['kind']>('all');

  const needle = query.trim().toLowerCase();

  const records = useMemo(() => {
    if (!feed.data) return [];
    if (!needle) return feed.data.records;
    return feed.data.records.filter(record => {
      const haystack = [
        record.title,
        record.summary ?? '',
        record.sourceId,
        record.provenance.attribution,
        record.claimClass,
        ...record.entities.map(entity => entity.name),
        ...record.topics,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [feed.data, needle]);

  const correlations = useMemo(() => {
    if (!feed.data) return [];
    return feed.data.correlations.filter(correlation => {
      if (kind !== 'all' && correlation.kind !== kind) return false;
      if (!needle) return true;
      const haystack = [
        correlation.title,
        correlation.evidence.explanation,
        correlation.evidence.ruleIds.join(' '),
        ...correlation.limitations,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [feed.data, needle, kind]);

  const feedData = feed.data;
  const isEmptyFeed = feedData ? feedData.records.length === 0 : false;
  const noFilterMatch = feedData ? feedData.records.length > 0 && records.length === 0 : false;

  return (
    <div className="intel-stack">
      <Callout tone="warn" title="Lectura correcta de la fusión">
        La calidad mide completitud del registro, no veracidad. La co-ocurrencia temporal o de entidades no implica
        causalidad; cada correlación declara sus limitaciones y alternativas.
      </Callout>

      <Panel
        title={`Fusion · ${config.label}`}
        actions={
          <button type="button" className="intel-btn" onClick={feed.refetch} disabled={feed.loading}>
            {feed.loading ? 'Actualizando…' : 'Actualizar'}
          </button>
        }
      >
        <div className="intel-stack">
          <div className="intel-2col-form">
            <label className="intel-field">
              <span>Filtrar por texto</span>
              <input
                className="intel-input"
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Título, entidad, topic, fuente…"
              />
            </label>
            <label className="intel-field">
              <span>Tipo de correlación</span>
              <select
                className="intel-select"
                value={kind}
                onChange={event => setKind(event.target.value as 'all' | Correlation['kind'])}
              >
                <option value="all">Todas</option>
                {CORRELATION_KINDS.map(value => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {feedData ? (
            <div className="intel-row" aria-live="polite">
              <Badge tone={feedData.degraded ? 'warn' : 'ok'}>
                {feedData.degraded ? 'Feed degradado' : 'Feed operativo'}
              </Badge>
              <span className="intel-mono-xs">
                {records.length} de {feedData.records.length} registros · {correlations.length} de{' '}
                {feedData.correlations.length} correlaciones · recolectado {formatUtc(feedData.collectedAt)}
              </span>
            </div>
          ) : null}

          {feedData?.degraded ? (
            <Callout tone="warn" title="Colección parcial">
              {feedData.failedFeeds.length} feed(s) fallaron. Los registros mostrados son los que sí se
              recolectaron; no se presentan como cobertura completa.
            </Callout>
          ) : null}

          {feed.loading && !feedData ? (
            <div role="status" aria-live="polite" aria-busy="true">
              <span className="sr-only">Cargando fusion</span>
              <Skeleton lines={8} />
            </div>
          ) : feed.error && !feedData ? (
            <ErrorBanner
              message={feed.error.message}
              status={feed.error.status}
              onRetry={feed.refetch}
              retrying={feed.loading}
            />
          ) : isEmptyFeed ? (
            <EmptyState
              title="Sin registros canónicos"
              message="El feed del teatro activo no devolvió registros. Actualiza para volver a recolectar."
              action={
                <button type="button" className="intel-btn" onClick={feed.refetch} disabled={feed.loading}>
                  Actualizar
                </button>
              }
            />
          ) : noFilterMatch ? (
            <EmptyState
              title="Ningún registro coincide con el filtro"
              message="Prueba con otro término o restablece los filtros."
              action={
                <button
                  type="button"
                  className="intel-btn"
                  onClick={() => {
                    setQuery('');
                    setKind('all');
                  }}
                >
                  Limpiar filtros
                </button>
              }
            />
          ) : (
            <div className="intel-stack">
              <section aria-label="Registros canónicos" className="intel-stack">
                {records.map(record => (
                  <RecordCard key={record.id} record={record} />
                ))}
              </section>

              <section aria-label="Correlaciones" className="intel-stack">
                <div className="intel-row-between">
                  <h3 className="intel-panel-title" style={{ margin: 0 }}>
                    Correlaciones ({correlations.length})
                  </h3>
                  <Badge tone="derived">Derivado · no evidencia</Badge>
                </div>
                {correlations.length === 0 ? (
                  <EmptyState
                    title="Sin correlaciones para el filtro"
                    message="No hay correlaciones del tipo seleccionado. Cambia el filtro para ver otras reglas."
                    action={
                      <button type="button" className="intel-btn" onClick={() => setKind('all')}>
                        Ver todas
                      </button>
                    }
                  />
                ) : (
                  correlations.map(correlation => (
                    <CorrelationCard key={correlation.id} correlation={correlation} />
                  ))
                )}
              </section>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}

export default FusionTab;
