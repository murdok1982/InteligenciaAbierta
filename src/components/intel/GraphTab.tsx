'use client';

// Deterministic, dependency-free SVG graph. Nodes are placed on concentric
// rings per type (record -> entity -> source) so the same data always produces
// the same picture. Rendering is capped at MAX_RENDER nodes to stay legible and
// responsive; the truncation is disclosed, never hidden.

import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { formatUtc, shortId, truncate } from './format';
import type { GraphEdgeRow, GraphNodeRow, GraphNodeType, GraphResponse } from './types';
import { useIntelFetch } from './useIntel';
import { Badge, Callout, EmptyState, ErrorBanner, Panel, Skeleton } from './ui';

const VIEW_WIDTH = 920;
const VIEW_HEIGHT = 640;
const CENTER_X = VIEW_WIDTH / 2;
const CENTER_Y = VIEW_HEIGHT / 2;
const MAX_RENDER = 150;

const TYPE_ORDER: GraphNodeType[] = ['record', 'entity', 'source'];
const TYPE_LABEL: Record<GraphNodeType, string> = {
  record: 'Registro',
  entity: 'Entidad',
  source: 'Fuente',
};
const TYPE_BANDS: Record<GraphNodeType, number[]> = {
  record: [70, 105, 140, 175],
  entity: [210, 240],
  source: [270, 296],
};
const TYPE_RADIUS: Record<GraphNodeType, number> = {
  record: 4,
  entity: 5,
  source: 6.5,
};
const TYPE_COLOR: Record<GraphNodeType, string> = {
  record: 'var(--blue)',
  entity: 'var(--amber)',
  source: 'var(--green)',
};

interface PositionedNode extends GraphNodeRow {
  x: number;
  y: number;
  r: number;
}

interface GraphLayout {
  nodes: PositionedNode[];
  edges: GraphEdgeRow[];
}

function buildLayout(data: GraphResponse): GraphLayout {
  const renderNodes = data.nodes.slice(0, MAX_RENDER);
  const renderedIds = new Set(renderNodes.map(node => node.id));
  const edges = data.edges.filter(edge => renderedIds.has(edge.source) && renderedIds.has(edge.target));

  const groups = new Map<GraphNodeType, GraphNodeRow[]>();
  for (const type of TYPE_ORDER) groups.set(type, []);
  for (const node of renderNodes) {
    groups.get(node.type)?.push(node);
  }

  const positioned: PositionedNode[] = [];
  for (const type of TYPE_ORDER) {
    const items = [...(groups.get(type) ?? [])].sort(
      (a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id),
    );
    if (items.length === 0) continue;

    const rings = TYPE_BANDS[type];
    const perRing = Math.max(12, Math.ceil(items.length / rings.length));
    let cursor = 0;

    rings.forEach((radius, ringIndex) => {
      if (cursor >= items.length) return;
      const chunk = items.slice(cursor, cursor + perRing);
      cursor += chunk.length;
      if (chunk.length === 0) return;

      const offset = -Math.PI / 2 + ringIndex * 0.4;
      chunk.forEach((node, index) => {
        const angle = offset + (index / chunk.length) * Math.PI * 2;
        positioned.push({
          ...node,
          x: CENTER_X + Math.cos(angle) * radius,
          y: CENTER_Y + Math.sin(angle) * radius,
          r: TYPE_RADIUS[type],
        });
      });
    });
  }

  return { nodes: positioned, edges };
}

type Selection = { kind: 'node'; id: string } | { kind: 'edge'; id: string } | null;

export function GraphTab() {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<Selection>(null);

  const url = `/api/intel/graph?hours=168${query ? `&q=${encodeURIComponent(query)}` : ''}`;
  const graph = useIntelFetch<GraphResponse>(url);
  const data = graph.data;

  const layout = useMemo(() => (data ? buildLayout(data) : { nodes: [], edges: [] }), [data]);
  const positionById = useMemo(
    () => new Map(layout.nodes.map(node => [node.id, node])),
    [layout.nodes],
  );

  const detail = useMemo(() => {
    if (!data || !selection) return null;
    if (selection.kind === 'node') {
      const node = data.nodes.find(candidate => candidate.id === selection.id);
      if (!node) return null;
      const relatedEdges = data.edges.filter(edge => edge.source === node.id || edge.target === node.id);
      const evidenceIds = [...new Set(relatedEdges.flatMap(edge => edge.evidenceIds))];
      const ruleIds = [...new Set(relatedEdges.map(edge => edge.ruleId))];
      return { kind: 'node' as const, node, relatedEdges, evidenceIds, ruleIds };
    }
    const edge = data.edges.find(candidate => candidate.id === selection.id);
    if (!edge) return null;
    const source = data.nodes.find(node => node.id === edge.source);
    const target = data.nodes.find(node => node.id === edge.target);
    return { kind: 'edge' as const, edge, source, target };
  }, [data, selection]);

  const showAllLabels = layout.nodes.length <= 60;
  const truncated = data
    ? data.stats.truncated ||
      layout.nodes.length < data.nodes.length ||
      layout.edges.length < data.edges.length
    : false;

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSelection(null);
    setQuery(draft.trim());
  };

  const clearSearch = () => {
    setDraft('');
    setQuery('');
    setSelection(null);
  };

  return (
    <Panel
      title="Grafo de conocimiento"
      actions={
        <button type="button" className="intel-btn" onClick={graph.refetch} disabled={graph.loading}>
          {graph.loading ? 'Actualizando…' : 'Actualizar'}
        </button>
      }
    >
      <div className="intel-stack">
        <form className="intel-2col-form" onSubmit={submitSearch}>
          <label className="intel-field">
            <span>Buscar nodo (1 salto de expansión)</span>
            <input
              className="intel-input"
              type="search"
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder="Irán, Hizbulá, source id…"
            />
          </label>
          <div className="intel-row" style={{ alignSelf: 'end' }}>
            <button type="submit" className="intel-btn intel-btn-primary">
              Buscar
            </button>
            <button type="button" className="intel-btn" onClick={clearSearch}>
              Limpiar
            </button>
            <span className="intel-mono-xs">Ventana: 168 h</span>
          </div>
        </form>

        {data ? (
          <div className="intel-row-between" aria-live="polite">
            <div className="intel-row">
              <Badge tone="derived">Derivado · read-time</Badge>
              <span className="intel-mono-xs">
                {data.stats.records} registros · {data.stats.entities} entidades · {data.stats.sources} fuentes ·{' '}
                {data.stats.edges} aristas
              </span>
            </div>
            <span className="intel-mono-xs">
              {data.query ? `Consulta: ${data.query}` : 'Sin filtro de texto'} · generado {formatUtc(data.generatedAt)}
            </span>
          </div>
        ) : null}

        {data?.note ? <Callout tone="info">{data.note}</Callout> : null}

        {truncated && data ? (
          <Callout tone="warn" title="Vista truncada">
            Se renderizan {layout.nodes.length} de {data.nodes.length} nodos y {layout.edges.length} de{' '}
            {data.edges.length} aristas (límite {MAX_RENDER} nodos por legibilidad
            {data.stats.truncated ? '; la API también truncó la proyección' : ''}). El resto sigue disponible en la
            API.
          </Callout>
        ) : null}

        {graph.loading && !data ? (
          <div role="status" aria-live="polite" aria-busy="true">
            <span className="sr-only">Cargando grafo</span>
            <Skeleton lines={10} />
          </div>
        ) : graph.error && !data ? (
          <ErrorBanner
            message={graph.error.message}
            status={graph.error.status}
            onRetry={graph.refetch}
            retrying={graph.loading}
          />
        ) : data && data.nodes.length === 0 ? (
          <EmptyState
            title="Sin nodos en la ventana"
            message="No hay evidencia proyectable en las últimas 168 horas. Recolecta el feed desde Overview y vuelve a intentarlo."
            action={
              <button type="button" className="intel-btn" onClick={graph.refetch} disabled={graph.loading}>
                Actualizar
              </button>
            }
          />
        ) : data ? (
          <div className="intel-graph-wrap">
            <div>
              <p className="intel-mono-xs intel-graph-pan-hint" style={{ margin: '0 0 6px' }}>
                Desliza horizontalmente dentro del grafo para leer las etiquetas en pantallas pequeñas.
              </p>
              <div className="intel-graph-frame">
                <svg
                  className="intel-graph-svg"
                  viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
                  preserveAspectRatio="xMidYMid meet"
                  role="group"
                  aria-label={`Grafo de conocimiento con ${layout.nodes.length} nodos y ${layout.edges.length} aristas`}
                >
                  <g aria-label="Aristas">
                    {layout.edges.map(edge => {
                      const from = positionById.get(edge.source);
                      const to = positionById.get(edge.target);
                      if (!from || !to) return null;
                      const typeClass = edge.type.toLowerCase();
                      return (
                        <g key={edge.id}>
                          <line
                            x1={from.x}
                            y1={from.y}
                            x2={to.x}
                            y2={to.y}
                            className={`intel-edge intel-edge-${typeClass}`}
                          />
                          <line
                            x1={from.x}
                            y1={from.y}
                            x2={to.x}
                            y2={to.y}
                            className="intel-edge-hit"
                            onClick={() => setSelection({ kind: 'edge', id: edge.id })}
                          >
                            <title>{`${edge.type} · ${edge.evidenceIds.length} evidencia(s) · ${edge.ruleId}`}</title>
                          </line>
                        </g>
                      );
                    })}
                  </g>

                  <g aria-label="Nodos">
                    {layout.nodes.map(node => {
                      const selected = selection?.kind === 'node' && selection.id === node.id;
                      const showLabel = showAllLabels || node.type === 'source' || selected;
                      return (
                        <g
                          key={node.id}
                          className="intel-graph-node"
                          role="button"
                          tabIndex={0}
                          aria-label={`${TYPE_LABEL[node.type]}: ${node.label}`}
                          aria-pressed={selected}
                          onClick={() => setSelection({ kind: 'node', id: node.id })}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setSelection({ kind: 'node', id: node.id });
                            }
                          }}
                        >
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={node.r}
                            className={`intel-node intel-node-${node.type}`}
                          />
                          {showLabel ? (
                            <text
                              x={node.x}
                              y={node.y - node.r - 4}
                              textAnchor="middle"
                              className="intel-node-label"
                            >
                              {truncate(node.label, 26)}
                            </text>
                          ) : null}
                          <title>{`${TYPE_LABEL[node.type]}: ${node.label}\n${node.id}`}</title>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>

              <div className="intel-graph-legend" aria-label="Leyenda del grafo">
                {TYPE_ORDER.map(type => (
                  <span key={type} className="intel-legend-item">
                    <span className="intel-legend-dot" style={{ background: TYPE_COLOR[type] }} />
                    {TYPE_LABEL[type]}
                  </span>
                ))}
                <span className="intel-legend-item">
                  <span className="intel-legend-line intel-legend-line-related" />
                  RELATED_TO (co-ocurrencia)
                </span>
                <span className="intel-legend-item">
                  <span className="intel-legend-line intel-legend-line-contradicts" />
                  CONTRADICTS
                </span>
                <span className="intel-legend-item">
                  <span className="intel-legend-line" />
                  MENTIONS / REPORTED_BY / SUPPORTS
                </span>
                <span className="intel-mono-xs">
                  Clic en nodo o arista para ver evidencia y regla. Teclado: Tab + Enter en nodos.
                </span>
              </div>
            </div>

            <aside className="intel-panel" aria-label="Detalle de selección">
              <header className="intel-panel-head">
                <h3 className="intel-panel-title">Detalle</h3>
                {selection ? (
                  <button type="button" className="intel-btn" onClick={() => setSelection(null)}>
                    Cerrar
                  </button>
                ) : null}
              </header>
              <div className="intel-panel-body">
                {!detail ? (
                  <p className="intel-mono-xs" style={{ margin: 0, lineHeight: 1.6 }}>
                    Selecciona un nodo o una arista del grafo. Cada arista deriva de al menos un registro de
                    evidencia; RELATED_TO indica co-ocurrencia, no causalidad.
                  </p>
                ) : detail.kind === 'node' ? (
                  <div className="intel-stack" aria-live="polite">
                    <div className="intel-row">
                      <Badge tone="derived">{TYPE_LABEL[detail.node.type]}</Badge>
                      <span className="intel-code">{shortId(detail.node.id)}</span>
                    </div>
                    <strong style={{ fontSize: 11, lineHeight: 1.4 }}>{detail.node.label}</strong>
                    <dl className="intel-kv">
                      {Object.entries(detail.node.meta).map(([key, value]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{value === null ? '—' : String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                    <div>
                      <div className="intel-mono-xs" style={{ marginBottom: 4 }}>
                        Evidencia ({detail.evidenceIds.length})
                      </div>
                      <div className="intel-row" style={{ gap: 4 }}>
                        {detail.evidenceIds.slice(0, 24).map(id => (
                          <span key={id} className="intel-tag" title={id}>
                            {shortId(id)}
                          </span>
                        ))}
                        {detail.evidenceIds.length > 24 ? (
                          <span className="intel-mono-xs">+{detail.evidenceIds.length - 24}</span>
                        ) : null}
                        {detail.evidenceIds.length === 0 ? (
                          <span className="intel-mono-xs">Sin aristas asociadas.</span>
                        ) : null}
                      </div>
                    </div>
                    <div>
                      <div className="intel-mono-xs" style={{ marginBottom: 4 }}>
                        Aristas conectadas ({detail.relatedEdges.length})
                      </div>
                      <ul className="intel-list">
                        {detail.relatedEdges.slice(0, 12).map(edge => (
                          <li key={edge.id}>
                            <button
                              type="button"
                              className="intel-link"
                              style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit' }}
                              onClick={() => setSelection({ kind: 'edge', id: edge.id })}
                            >
                              {edge.type}
                            </button>{' '}
                            · <span className="intel-code">{edge.ruleId}</span>
                          </li>
                        ))}
                        {detail.relatedEdges.length > 12 ? (
                          <li className="intel-mono-xs">+{detail.relatedEdges.length - 12} aristas</li>
                        ) : null}
                      </ul>
                    </div>
                    {detail.ruleIds.length > 0 ? (
                      <div className="intel-row" style={{ gap: 4 }}>
                        {detail.ruleIds.map(ruleId => (
                          <span key={ruleId} className="intel-code">
                            {ruleId}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="intel-stack" aria-live="polite">
                    <div className="intel-row">
                      <Badge tone="derived">{detail.edge.type}</Badge>
                      <span className="intel-code">{detail.edge.ruleId}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 10, lineHeight: 1.6 }}>
                      <strong>{detail.source?.label ?? detail.edge.source}</strong>
                      {' → '}
                      <strong>{detail.target?.label ?? detail.edge.target}</strong>
                    </p>
                    <div>
                      <div className="intel-mono-xs" style={{ marginBottom: 4 }}>
                        Evidencia ({detail.edge.evidenceIds.length})
                      </div>
                      <div className="intel-row" style={{ gap: 4 }}>
                        {detail.edge.evidenceIds.map(id => (
                          <span key={id} className="intel-tag" title={id}>
                            {shortId(id)}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="intel-mono-xs">
                      <span className="intel-code">{detail.edge.id}</span>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

export default GraphTab;
