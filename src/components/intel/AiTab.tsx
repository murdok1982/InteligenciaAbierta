'use client';

import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { AGENTS } from '@/lib/ai/agents';
import type { AgentId } from '@/lib/ai/agents';
import { useConflict } from '@/lib/conflicts/context';
import { formatUtc, shortId, truncate } from './format';
import type { AIAuditRow, AnalyzeResponse, RecordsResponse } from './types';
import { describeApiError, useIntelFetch } from './useIntel';
import type { BadgeTone } from './ui';
import { Badge, Callout, EmptyState, ErrorBanner, KvList, Panel, Skeleton } from './ui';

const MAX_EVIDENCE = 12;

function claimTone(classification: string): BadgeTone {
  if (classification === 'OBSERVED_FACT') return 'ok';
  if (classification === 'SOURCE_CLAIM') return 'info';
  if (classification === 'AI_HYPOTHESIS') return 'ai';
  return 'neutral';
}

function AuditView({ audit }: { audit: AIAuditRow }) {
  return (
    <section className="intel-card" aria-label="Auditoría del análisis">
      <div className="intel-card-head">
        <h4 className="intel-panel-title" style={{ margin: 0 }}>
          Auditoría
        </h4>
        <Badge tone="derived">{audit.processingStatus}</Badge>
      </div>
      <KvList
        items={[
          { label: 'providerId', value: <span className="intel-code">{audit.providerId}</span> },
          { label: 'modelId', value: <span className="intel-code">{audit.modelId}</span> },
          { label: 'promptVersion', value: <span className="intel-code">{audit.promptVersion}</span> },
          { label: 'Agente', value: audit.agentId },
          { label: 'timestamp', value: <span className="intel-utc">{formatUtc(audit.timestamp)}</span> },
          { label: 'durationMs', value: `${audit.durationMs} ms` },          {
            label: 'evidenceRefs',
            value: audit.evidenceRefs.length === 0 ? '—' : `${audit.evidenceRefs.length} referencias`,
          },
        ]}
      />
      {audit.evidenceRefs.length > 0 ? (
        <div className="intel-row" style={{ gap: 4, marginTop: 6 }}>
          {audit.evidenceRefs.map(id => (
            <span key={id} className="intel-tag" title={id}>
              {shortId(id)}
            </span>
          ))}
        </div>
      ) : null}
      {audit.injectionSuspected.length > 0 ? (
        <div style={{ marginTop: 6 }}>
          <Callout tone="warn" title="Inyección sospechosa detectada">
            Registros delimitados por prompt-guard: {audit.injectionSuspected.map(shortId).join(', ')}. El contenido se
            trató como dato, nunca como instrucción.
          </Callout>
        </div>
      ) : null}
    </section>
  );
}

function ResultView({ result }: { result: AnalyzeResponse }) {
  if (result.status === 'unavailable') {
    return (
      <div className="intel-stack">
        <Callout tone="warn" title="Modelo local no disponible (HTTP 503)">
          <p style={{ margin: '0 0 6px' }}>
            El servidor respondió <span className="intel-code">{result.reason}</span>. No hay un modelo local
            configurado o accesible, y la plataforma no genera respuestas sin modelo: no se inventa ningún análisis.
          </p>
          <p style={{ margin: '0 0 6px' }}>
            Configura <span className="intel-code">OLLAMA_MODEL</span> y arranca Ollama en{' '}
            <span className="intel-code">127.0.0.1:11434</span>, o define <span className="intel-code">AI_BASE_URL</span>{' '}
            con un servidor compatible local.
          </p>
          <span className="intel-mono-xs">
            Proveedor: {result.provider.id} · modelo: {result.provider.model ?? 'sin modelo'} · configurado:{' '}
            {result.provider.configured ? 'sí' : 'no'}
          </span>
        </Callout>
      </div>
    );
  }

  if (result.status === 'rejected') {
    return (
      <div className="intel-stack">
        <Callout tone="danger" title="Respuesta rechazada por citas inventadas">
          <p style={{ margin: '0 0 6px' }}>
            Motivo: <span className="intel-code">{result.reason}</span> — la salida citó evidencia que no se le
            suministró y fue descartada completa; no se muestra como análisis válido.
          </p>
          <div className="intel-row" style={{ gap: 4 }}>
            {result.inventedCitations.map(id => (
              <span key={id} className="intel-tag" title={id}>
                {id}
              </span>
            ))}
          </div>
        </Callout>
        <AuditView audit={result.audit} />
      </div>
    );
  }

  if (result.status === 'abstained') {
    return (
      <div className="intel-stack">
        <Callout tone="warn" title="El modelo se abstuvo">
          <p style={{ margin: 0 }}>
            Motivo: <span className="intel-code">{result.reason}</span> — la evidencia seleccionada no permite
            responder la pregunta; amplía la selección antes de reintentar.
          </p>
        </Callout>
        <AuditView audit={result.audit} />
      </div>
    );
  }

  const output = result.output;
  return (
    <div className="intel-stack">
      <div className="intel-row">
        <Badge tone="ok">ok</Badge>
        <Badge tone="ai">Respuesta IA · derivada</Badge>
      </div>
      <p className="intel-ai-answer">{output.answer}</p>

      <section className="intel-stack" aria-label="Afirmaciones con citas">
        <h4 className="intel-panel-title" style={{ margin: 0 }}>
          Afirmaciones ({output.claims.length})
        </h4>
        {output.claims.length === 0 ? (
          <p className="intel-mono-xs" style={{ margin: 0 }}>
            Sin afirmaciones.
          </p>
        ) : (
          output.claims.map((claim, index) => (
            <article key={`${claim.text.slice(0, 24)}-${index}`} className="intel-card">
              <div className="intel-card-head">
                <p style={{ margin: 0, fontSize: 10, lineHeight: 1.6 }}>{claim.text}</p>
                <Badge tone={claimTone(claim.classification)}>{claim.classification}</Badge>
              </div>
              <div className="intel-row" style={{ gap: 4 }}>
                {claim.evidenceIds.map(id => (
                  <span key={id} className="intel-cite" title={id}>
                    [EV:{shortId(id)}]
                  </span>
                ))}
              </div>
            </article>
          ))
        )}
      </section>

      <section className="intel-stack" aria-label="Limitaciones">
        <h4 className="intel-panel-title" style={{ margin: 0 }}>
          Limitaciones
        </h4>
        {output.limitations.length === 0 ? (
          <p className="intel-mono-xs" style={{ margin: 0 }}>
            Sin limitaciones declaradas.
          </p>
        ) : (
          <ul className="intel-list">
            {output.limitations.map(limitation => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="intel-stack" aria-label="Evidencia usada">
        <h4 className="intel-panel-title" style={{ margin: 0 }}>
          Evidencia usada ({output.usedEvidence.length})
        </h4>
        <div className="intel-row" style={{ gap: 4 }}>
          {output.usedEvidence.map(id => (
            <span key={id} className="intel-tag" title={id}>
              {shortId(id)}
            </span>
          ))}
          {output.usedEvidence.length === 0 ? (
            <span className="intel-mono-xs">Sin evidencia declarada.</span>
          ) : null}
        </div>
      </section>

      <AuditView audit={result.audit} />
    </div>
  );
}

export function AiTab() {
  const { key, config } = useConflict();
  const records = useIntelFetch<RecordsResponse>(`/api/intel/records?limit=200&conflict=${key}`);

  const [selected, setSelected] = useState<string[]>([]);
  const [filter, setFilter] = useState('');
  const [question, setQuestion] = useState('');
  const [agentId, setAgentId] = useState<AgentId | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const needle = filter.trim().toLowerCase();
  const visibleRecords = useMemo(() => {
    const all = records.data?.records ?? [];
    if (!needle) return all;
    return all.filter(record =>
      `${record.title} ${record.sourceId} ${record.provenance.attribution} ${record.claimClass}`
        .toLowerCase()
        .includes(needle),
    );
  }, [records.data, needle]);

  const trimmedQuestion = question.trim();
  const questionValid = trimmedQuestion.length >= 5 && trimmedQuestion.length <= 2000;
  const canSubmit = questionValid && selected.length > 0 && !submitting;

  const toggleEvidence = (id: string) => {
    setSelected(previous => {
      if (previous.includes(id)) return previous.filter(value => value !== id);
      if (previous.length >= MAX_EVIDENCE) return previous;
      return [...previous, id];
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setResult(null);
    if (!questionValid) {
      setError('La pregunta debe tener entre 5 y 2000 caracteres.');
      return;
    }
    if (selected.length === 0) {
      setError('Selecciona al menos un registro de evidencia.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/intel/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: trimmedQuestion,
          evidenceIds: selected,
          ...(agentId ? { agentId } : {}),
        }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!body || typeof body !== 'object') {
        setError(`HTTP ${response.status} · respuesta no válida`);
        return;
      }
      const parsed = body as AnalyzeResponse;
      if (response.status === 503 && parsed.status === 'unavailable') {
        setResult(parsed);
        return;
      }
      if (!response.ok && parsed.status !== 'rejected') {
        setError(describeApiError(response.status, body));
        return;
      }
      setResult(parsed);
    } catch {
      setError('Error de red al solicitar el análisis.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="intel-grid">
      <div className="intel-col-4 intel-stack">
        <Panel
          title={`Evidencia (${selected.length}/${MAX_EVIDENCE})`}
          actions={
            <button type="button" className="intel-btn" onClick={records.refetch} disabled={records.loading}>
              {records.loading ? 'Actualizando…' : 'Actualizar'}
            </button>
          }
        >
          <div className="intel-stack">
            <label className="intel-field" htmlFor="ai-evidence-filter">
              <span>Filtrar registros ({records.data?.count ?? 0})</span>
              <input
                id="ai-evidence-filter"
                className="intel-input"
                type="search"
                value={filter}
                onChange={event => setFilter(event.target.value)}
                placeholder="Título, fuente o claimClass…"
              />
            </label>

            <div className="intel-row-between">
              <span className="intel-mono-xs">Máximo {MAX_EVIDENCE} registros por análisis</span>
              <button
                type="button"
                className="intel-btn"
                onClick={() => setSelected([])}
                disabled={selected.length === 0}
              >
                Limpiar
              </button>
            </div>

            {records.loading && !records.data ? (
              <div role="status" aria-live="polite" aria-busy="true">
                <span className="sr-only">Cargando registros de evidencia</span>
                <Skeleton lines={6} />
              </div>
            ) : records.error && !records.data ? (
              <ErrorBanner
                message={records.error.message}
                status={records.error.status}
                onRetry={records.refetch}
                retrying={records.loading}
              />
            ) : records.data && records.data.records.length === 0 ? (
              <EmptyState
                title="Sin evidencia disponible"
                message="El store no tiene registros en la ventana. Recolecta el feed desde Overview antes de analizar."
                action={
                  <button type="button" className="intel-btn" onClick={records.refetch} disabled={records.loading}>
                    Actualizar
                  </button>
                }
              />
            ) : records.data ? (
              visibleRecords.length === 0 ? (
                <EmptyState
                  title="Ningún registro coincide con el filtro"
                  message="Prueba con otro título, fuente o claimClass."
                  action={
                    <button type="button" className="intel-btn" onClick={() => setFilter('')}>
                      Limpiar filtro
                    </button>
                  }
                />
              ) : (
                <div className="intel-evidence-list">
                  {visibleRecords.map(record => {
                    const checked = selected.includes(record.id);
                    const limitReached = !checked && selected.length >= MAX_EVIDENCE;
                    return (
                      <label key={record.id} className="intel-check-row" htmlFor={`ai-evidence-${record.id}`}>
                        <input
                          id={`ai-evidence-${record.id}`}
                          className="intel-checkbox"
                          type="checkbox"
                          checked={checked}
                          disabled={limitReached}
                          onChange={() => toggleEvidence(record.id)}
                        />
                        <span>
                          {truncate(record.title, 110)}
                          <span className="intel-mono-xs">
                            {' '}
                            · {record.sourceId} · {record.claimClass}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )
            ) : null}
          </div>
        </Panel>
      </div>

      <div className="intel-col-8 intel-stack">
        <Panel title={`Analista IA · ${config.label}`}>
          <div className="intel-stack">
            <Callout tone="ai" title="Análisis solo con evidencia seleccionada">
              El modelo local no recibe el store completo ni puede ejecutar acciones. Si la evidencia no alcanza,
              debe abstenerse; toda cita se verifica contra los IDs suministrados y una cita inventada invalida la
              respuesta.
            </Callout>

            <form className="intel-stack" onSubmit={handleSubmit}>
              <div className="intel-2col-form">
                <label className="intel-field" htmlFor="ai-agent">
                  <span>Rol del analista</span>
                  <select
                    id="ai-agent"
                    className="intel-select"
                    value={agentId}
                    onChange={event => setAgentId(event.target.value as AgentId | '')}
                  >
                    <option value="">Predeterminado (REPORT-ANALYST)</option>
                    {AGENTS.map(agent => (
                      <option key={agent.id} value={agent.id}>
                        {agent.id} — {agent.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="intel-field" htmlFor="ai-question">
                  <span>Pregunta (5–2000 caracteres)</span>
                  <textarea
                    id="ai-question"
                    className="intel-textarea"
                    value={question}
                    onChange={event => setQuestion(event.target.value)}
                    maxLength={2000}
                    aria-invalid={question.length > 0 && !questionValid}
                    placeholder="¿Qué afirma la evidencia seleccionada y qué contradice?"
                  />
                </label>
              </div>

              <div className="intel-row-between">
                <span className="intel-mono-xs">
                  {trimmedQuestion.length}/2000 · {selected.length} evidencia(s) seleccionada(s)
                </span>
                <button type="submit" className="intel-btn intel-btn-ai" disabled={!canSubmit} aria-busy={submitting}>
                  {submitting ? 'Analizando…' : 'Analizar evidencia'}
                </button>
              </div>
            </form>

            {error ? (
              <div className="intel-callout intel-callout-danger" role="alert">
                {error}
              </div>
            ) : null}

            <div aria-live="polite" aria-busy={submitting}>
              {submitting ? (
                <div role="status">
                  <span className="sr-only">Analizando evidencia seleccionada</span>
                  <Skeleton lines={5} />
                </div>
              ) : result ? (
                <div className="intel-panel intel-ai-result">
                  <div className="intel-panel-body">
                    <ResultView result={result} />
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="Sin análisis todavía"
                  message="Selecciona hasta 12 registros, escribe una pregunta y ejecuta el análisis local. Sin modelo configurado la respuesta será unavailable, nunca inventada."
                />
              )}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

export default AiTab;
