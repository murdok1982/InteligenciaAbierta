'use client';

import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useConflict } from '@/lib/conflicts/context';
import { formatUtc, formatUtcShort, shortId, truncate } from './format';
import type {
  AnalystCaseRow,
  CaseResponse,
  CasesListResponse,
  CreateCaseResponse,
  RecordsResponse,
} from './types';
import { describeApiError, useIntelFetch } from './useIntel';
import type { BadgeTone } from './ui';
import { Badge, Callout, EmptyState, ErrorBanner, Panel, Skeleton } from './ui';

const EXPORT_FORMATS: { format: string; label: string }[] = [
  { format: 'markdown', label: 'Markdown' },
  { format: 'json', label: 'JSON' },
  { format: 'csv', label: 'CSV' },
  { format: 'geojson', label: 'GeoJSON' },
];

function statusTone(status: AnalystCaseRow['status']): BadgeTone {
  if (status === 'OPEN') return 'info';
  if (status === 'MONITORING') return 'warn';
  return 'neutral';
}

function noteTone(kind: AnalystCaseRow['notes'][number]['kind']): BadgeTone {
  if (kind === 'hypothesis') return 'derived';
  if (kind === 'assessment') return 'info';
  return 'neutral';
}

export function CasesTab() {
  const { key } = useConflict();
  const cases = useIntelFetch<CasesListResponse>('/api/cases');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = useIntelFetch<CaseResponse>(selectedId ? `/api/cases/${selectedId}` : null);
  const records = useIntelFetch<RecordsResponse>(`/api/intel/records?limit=200&conflict=${key}`);

  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [noteKind, setNoteKind] = useState<AnalystCaseRow['notes'][number]['kind']>('note');
  const [noteText, setNoteText] = useState('');
  const [attachIds, setAttachIds] = useState<string[]>([]);
  const [evidenceFilter, setEvidenceFilter] = useState('');
  const [mutateBusy, setMutateBusy] = useState(false);
  const [mutateError, setMutateError] = useState<string | null>(null);

  const current = detail.data?.case ?? null;
  const existingEvidence = useMemo(() => new Set(current?.evidenceIds ?? []), [current?.evidenceIds]);

  const needle = evidenceFilter.trim().toLowerCase();
  const visibleRecords = useMemo(() => {
    const all = records.data?.records ?? [];
    if (!needle) return all;
    return all.filter(record =>
      `${record.title} ${record.sourceId} ${record.provenance.attribution}`.toLowerCase().includes(needle),
    );
  }, [records.data, needle]);

  const openCase = (id: string) => {
    setSelectedId(id);
    setNoteText('');
    setNoteKind('note');
    setAttachIds([]);
    setEvidenceFilter('');
    setMutateError(null);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateError(null);
    const cleanTitle = title.trim();
    const cleanQuestion = question.trim();
    if (cleanTitle.length < 3) {
      setCreateError('El título debe tener entre 3 y 200 caracteres.');
      return;
    }
    if (cleanQuestion.length < 5) {
      setCreateError('La pregunta debe tener entre 5 y 2000 caracteres.');
      return;
    }
    setCreateBusy(true);
    try {
      const response = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: cleanTitle, question: cleanQuestion }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setCreateError(describeApiError(response.status, body));
        return;
      }
      const created = body as CreateCaseResponse;
      setTitle('');
      setQuestion('');
      openCase(created.case.id);
      cases.refetch();
    } catch {
      setCreateError('Error de red al crear el caso.');
    } finally {
      setCreateBusy(false);
    }
  };

  const patchCase = async (payload: Record<string, unknown>): Promise<boolean> => {
    if (!selectedId) return false;
    setMutateBusy(true);
    setMutateError(null);
    try {
      const response = await fetch(`/api/cases/${selectedId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setMutateError(describeApiError(response.status, body));
        return false;
      }
      detail.refetch();
      cases.refetch();
      return true;
    } catch {
      setMutateError('Error de red al actualizar el caso.');
      return false;
    } finally {
      setMutateBusy(false);
    }
  };

  const handleAddNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = noteText.trim();
    if (text.length < 2) {
      setMutateError('La nota debe tener entre 2 y 5000 caracteres.');
      return;
    }
    const ok = await patchCase({ addNote: { kind: noteKind, text } });
    if (ok) setNoteText('');
  };

  const handleAttach = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (attachIds.length === 0) {
      setMutateError('Selecciona al menos un registro de evidencia.');
      return;
    }
    const ok = await patchCase({ evidenceIds: attachIds });
    if (ok) setAttachIds([]);
  };

  const toggleAttach = (id: string) => {
    setAttachIds(previous => {
      if (previous.includes(id)) return previous.filter(value => value !== id);
      if (previous.length >= 100) return previous;
      return [...previous, id];
    });
  };

  const changeStatus = (next: AnalystCaseRow['status']) => {
    if (!current || next === current.status) return;
    void patchCase({ status: next });
  };

  return (
    <div className="intel-stack">
      {cases.data && !cases.data.persistent ? (
        <Callout tone="warn" title="Persistencia de casos desactivada">
          {cases.data.warning ??
            'DATA_DIR no está configurado: los casos viven en memoria y se pierden al reiniciar el servidor.'}
        </Callout>
      ) : null}

      <div className="intel-cases-grid">
        <div className="intel-stack">
          <Panel
            title={`Casos (${cases.data?.count ?? 0})`}
            actions={
              <button type="button" className="intel-btn" onClick={cases.refetch} disabled={cases.loading}>
                {cases.loading ? 'Actualizando…' : 'Actualizar'}
              </button>
            }
          >
            {cases.loading && !cases.data ? (
              <div role="status" aria-live="polite" aria-busy="true">
                <span className="sr-only">Cargando casos</span>
                <Skeleton lines={6} />
              </div>
            ) : cases.error && !cases.data ? (
              <ErrorBanner
                message={cases.error.message}
                status={cases.error.status}
                onRetry={cases.refetch}
                retrying={cases.loading}
              />
            ) : cases.data && cases.data.cases.length === 0 ? (
              <EmptyState
                title="Sin casos todavía"
                message="Crea un caso para agrupar evidencia, notas e hipótesis en torno a una pregunta de inteligencia."
                action={
                  <button
                    type="button"
                    className="intel-btn"
                    onClick={() => document.getElementById('case-title')?.focus()}
                  >
                    Crear caso
                  </button>
                }
              />
            ) : cases.data ? (
              <div className="intel-case-list" aria-live="polite">
                {cases.data.cases.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className="intel-case-item"
                    aria-current={selectedId === item.id}
                    onClick={() => openCase(item.id)}
                  >
                    <span className="intel-case-title">{item.title}</span>
                    <span className="intel-row" style={{ gap: 4 }}>
                      <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                      <span className="intel-mono-xs">{item.evidenceIds.length} evidencia(s)</span>
                      <span className="intel-mono-xs">{item.notes.length} nota(s)</span>
                    </span>
                    <span className="intel-mono-xs">Actualizado {formatUtc(item.updatedAt)}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </Panel>

          <Panel title="Crear caso">
            <form className="intel-stack" onSubmit={handleCreate}>
              <label className="intel-field" htmlFor="case-title">
                <span>Título</span>
                <input
                  id="case-title"
                  className="intel-input"
                  type="text"
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  maxLength={200}
                  required
                  aria-invalid={createError !== null}
                  placeholder="Ej. Evolución de alertas en el norte"
                />
              </label>
              <label className="intel-field" htmlFor="case-question">
                <span>Pregunta de inteligencia</span>
                <textarea
                  id="case-question"
                  className="intel-textarea"
                  value={question}
                  onChange={event => setQuestion(event.target.value)}
                  maxLength={2000}
                  required
                  aria-invalid={createError !== null}
                  placeholder="¿Qué evidencia respalda o contradice la hipótesis?"
                />
              </label>
              {createError ? (
                <div className="intel-callout intel-callout-danger" role="alert">
                  {createError}
                </div>
              ) : null}
              <div className="intel-row-between">
                <span className="intel-mono-xs">
                  {question.trim().length}/2000 caracteres de pregunta
                </span>
                <button type="submit" className="intel-btn intel-btn-primary" disabled={createBusy}>
                  {createBusy ? 'Creando…' : 'Crear caso'}
                </button>
              </div>
            </form>
          </Panel>
        </div>

        <Panel
          title="Detalle del caso"
          actions={current ? <Badge tone="neutral">revisión {current.revision}</Badge> : undefined}
        >
          {!selectedId ? (
            <EmptyState
              title="Ningún caso seleccionado"
              message="Abre un caso de la lista para consultar su pregunta, notas, evidencia y exportaciones."
              action={
                <button
                  type="button"
                  className="intel-btn"
                  onClick={() => document.getElementById('case-title')?.focus()}
                >
                  Crear caso
                </button>
              }
            />
          ) : detail.loading && !current ? (
            <div role="status" aria-live="polite" aria-busy="true">
              <span className="sr-only">Cargando detalle del caso</span>
              <Skeleton lines={8} />
            </div>
          ) : detail.error && !current ? (
            <ErrorBanner
              message={detail.error.message}
              status={detail.error.status}
              onRetry={detail.refetch}
              retrying={detail.loading}
            />
          ) : current ? (
            <div className="intel-stack" aria-live="polite">
              <div className="intel-row-between">
                <div>
                  <h3 style={{ margin: 0, fontSize: 13, lineHeight: 1.4 }}>{current.title}</h3>
                  <p className="intel-mono-xs" style={{ margin: '4px 0 0' }}>
                    {current.question}
                  </p>
                </div>
                <Badge tone={statusTone(current.status)}>{current.status}</Badge>
              </div>

              <div className="intel-card-meta">
                <span className="intel-code">{shortId(current.id)}</span>
                <span className="intel-utc">Creado {formatUtc(current.createdAt)}</span>
                <span className="intel-utc">Actualizado {formatUtc(current.updatedAt)}</span>
              </div>

              {mutateError ? (
                <div className="intel-callout intel-callout-danger" role="alert">
                  {mutateError}
                </div>
              ) : null}

              <div className="intel-row">
                <label className="intel-field-inline" htmlFor="case-status">
                  Estado
                  <select
                    id="case-status"
                    className="intel-select"
                    value={current.status}
                    onChange={event => changeStatus(event.target.value as AnalystCaseRow['status'])}
                    disabled={mutateBusy}
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="MONITORING">MONITORING</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </label>
                {current.tags.length > 0 ? (
                  <div className="intel-row" style={{ gap: 4 }}>
                    {current.tags.map(tag => (
                      <span key={tag} className="intel-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <section aria-label="Exportaciones" className="intel-stack">
                <div className="intel-row-between">
                  <h4 className="intel-panel-title" style={{ margin: 0 }}>
                    Exportar
                  </h4>
                  <span className="intel-mono-xs">
                    {current.evidenceIds.length === 0
                      ? 'Añade evidencia antes de exportar (la ruta responde 409).'
                      : `${current.evidenceIds.length} registro(s) de evidencia`}
                  </span>
                </div>
                <div className="intel-row">
                  {EXPORT_FORMATS.map(item => (
                    <a
                      key={item.format}
                      className="intel-btn"
                      href={`/api/cases/${current.id}/export?format=${item.format}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Exportar en ${item.label}`}
                    >
                      {item.label} ↗
                    </a>
                  ))}
                </div>
              </section>

              <section aria-label="Evidencia adjunta" className="intel-stack">
                <h4 className="intel-panel-title" style={{ margin: 0 }}>
                  Evidencia adjunta ({current.evidenceIds.length})
                </h4>
                {current.evidenceIds.length === 0 ? (
                  <p className="intel-mono-xs" style={{ margin: 0 }}>
                    Sin evidencia adjunta.
                  </p>
                ) : (
                  <div className="intel-row" style={{ gap: 4 }}>
                    {current.evidenceIds.map(id => (
                      <span key={id} className="intel-tag" title={id}>
                        {shortId(id)}
                      </span>
                    ))}
                  </div>
                )}
              </section>

              <section aria-label="Notas del caso" className="intel-stack">
                <h4 className="intel-panel-title" style={{ margin: 0 }}>
                  Notas, hipótesis y evaluaciones ({current.notes.length})
                </h4>
                {current.notes.length === 0 ? (
                  <p className="intel-mono-xs" style={{ margin: 0 }}>
                    Sin notas registradas.
                  </p>
                ) : (
                  current.notes.map(note => (
                    <article key={note.id} className="intel-card">
                      <div className="intel-card-head">
                        <Badge tone={noteTone(note.kind)}>{note.kind}</Badge>
                        <span className="intel-mono-xs intel-utc">{formatUtc(note.createdAt)}</span>
                      </div>
                      <p style={{ margin: 0, fontSize: 10, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                        {note.text}
                      </p>
                    </article>
                  ))
                )}
              </section>

              <form className="intel-stack" onSubmit={handleAddNote}>
                <div className="intel-2col-form">
                  <label className="intel-field" htmlFor="note-kind">
                    <span>Tipo de entrada</span>
                    <select
                      id="note-kind"
                      className="intel-select"
                      value={noteKind}
                      onChange={event =>
                        setNoteKind(event.target.value as AnalystCaseRow['notes'][number]['kind'])
                      }
                    >
                      <option value="note">Nota</option>
                      <option value="hypothesis">Hipótesis</option>
                      <option value="assessment">Evaluación</option>
                    </select>
                  </label>
                  <span className="intel-mono-xs" style={{ alignSelf: 'end' }}>
                    {noteText.trim().length}/5000 caracteres
                  </span>
                </div>
                <label className="intel-field" htmlFor="note-text">
                  <span>Texto</span>
                  <textarea
                    id="note-text"
                    className="intel-textarea"
                    value={noteText}
                    onChange={event => setNoteText(event.target.value)}
                    maxLength={5000}
                    placeholder="Añade una nota con la evidencia citada [EV:id] cuando aplique."
                  />
                </label>
                <div className="intel-row">
                  <button type="submit" className="intel-btn intel-btn-primary" disabled={mutateBusy}>
                    {mutateBusy ? 'Guardando…' : 'Añadir entrada'}
                  </button>
                </div>
              </form>

              <form className="intel-stack" onSubmit={handleAttach}>
                <div className="intel-row-between">
                  <h4 className="intel-panel-title" style={{ margin: 0 }}>
                    Adjuntar evidencia
                  </h4>
                  <Badge tone={attachIds.length > 0 ? 'info' : 'neutral'}>
                    {attachIds.length} seleccionada(s)
                  </Badge>
                </div>
                <label className="intel-field" htmlFor="evidence-filter">
                  <span>Filtrar registros disponibles ({records.data?.count ?? 0})</span>
                  <input
                    id="evidence-filter"
                    className="intel-input"
                    type="search"
                    value={evidenceFilter}
                    onChange={event => setEvidenceFilter(event.target.value)}
                    placeholder="Título, fuente o atribución…"
                  />
                </label>

                {records.loading && !records.data ? (
                  <div role="status" aria-live="polite" aria-busy="true">
                    <span className="sr-only">Cargando registros de evidencia</span>
                    <Skeleton lines={5} />
                  </div>
                ) : records.error && !records.data ? (
                  <ErrorBanner
                    message={records.error.message}
                    status={records.error.status}
                    onRetry={records.refetch}
                    retrying={records.loading}
                  />
                ) : records.data ? (
                  visibleRecords.length === 0 ? (
                    <EmptyState
                      title="Ningún registro coincide con el filtro"
                      message="Prueba con otro título, fuente o atribución."
                      action={
                        <button type="button" className="intel-btn" onClick={() => setEvidenceFilter('')}>
                          Limpiar filtro
                        </button>
                      }
                    />
                  ) : (
                    <div className="intel-evidence-list">
                      {visibleRecords.map(record => {
                        const checked = attachIds.includes(record.id);
                        const attached = existingEvidence.has(record.id);
                        return (
                          <label
                            key={record.id}
                            className="intel-check-row"
                            htmlFor={`attach-evidence-${record.id}`}
                          >
                            <input
                              id={`attach-evidence-${record.id}`}
                              className="intel-checkbox"
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAttach(record.id)}
                            />
                            <span>
                              {truncate(record.title, 120)}
                              <span className="intel-mono-xs">
                                {' '}
                                · {record.sourceId} · {formatUtcShort(record.firstSeenAt)}
                                {attached ? ' · ya adjunta' : ''}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )
                ) : null}

                <div className="intel-row">
                  <button
                    type="submit"
                    className="intel-btn intel-btn-primary"
                    disabled={mutateBusy || attachIds.length === 0}
                  >
                    {mutateBusy ? 'Guardando…' : 'Adjuntar seleccionadas'}
                  </button>
                  <button
                    type="button"
                    className="intel-btn"
                    onClick={() => setAttachIds([])}
                    disabled={attachIds.length === 0}
                  >
                    Limpiar selección
                  </button>
                </div>
              </form>

              <details className="intel-details">
                <summary>Historial ({current.history.length})</summary>
                <ul className="intel-list">
                  {current.history.map((entry, index) => (
                    <li key={`${entry.at}-${index}`}>
                      <span className="intel-utc">{formatUtc(entry.at)}</span> · {entry.action} · {entry.summary}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}

export default CasesTab;
