// Knowledge graph projection over stored evidence.
//
// Every node and edge is derived from a canonical record; no relation exists
// without at least one evidence record. This is a read-time projection (no
// extra database), suitable for NetworkX export and local GraphRAG retrieval.

import type { IntelRecord } from './types';

export interface GraphNode {
  id: string;
  label: string;
  type: 'record' | 'entity' | 'source';
  meta: Record<string, string | number | boolean | null>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'MENTIONS' | 'REPORTED_BY' | 'RELATED_TO' | 'CONTRADICTS' | 'SUPPORTS' | 'DERIVED_FROM';
  evidenceIds: string[];
  ruleId: string;
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: { records: number; entities: number; sources: number; edges: number; truncated: boolean };
  generatedAt: string;
}

const MAX_NODES = 600;
const MAX_EDGES = 2_000;
const PAIRS_PER_RECORD = 12;

function entityId(name: string): string {
  return `entity:${name.toLowerCase().replace(/\s+/g, '-')}`;
}

function sourceId(id: string): string {
  return `source:${id}`;
}

export function buildGraph(records: IntelRecord[], options: { q?: string } = {}): KnowledgeGraph {
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();
  let truncated = false;

  const addEdge = (edge: Omit<GraphEdge, 'id'>) => {
    if (edges.length >= MAX_EDGES) {
      truncated = true;
      return;
    }
    const key = `${edge.source}|${edge.type}|${edge.target}`;
    if (edgeKeys.has(key)) {
      const existing = edges.find(e => `${e.source}|${e.type}|${e.target}` === key);
      if (existing) existing.evidenceIds = [...new Set([...existing.evidenceIds, ...edge.evidenceIds])];
      return;
    }
    edgeKeys.add(key);
    edges.push({ id: `edge:${edges.length + 1}`, ...edge });
  };

  for (const record of records) {
    if (nodes.size >= MAX_NODES) {
      truncated = true;
      break;
    }

    const recordNodeId = `record:${record.id}`;
    nodes.set(recordNodeId, {
      id: recordNodeId,
      label: record.title.slice(0, 120),
      type: 'record',
      meta: {
        sourceId: record.sourceId,
        publishedAt: record.publishedAt,
        claimClass: record.claimClass,
        quality: record.quality.value,
        processingStatus: record.processingStatus,
      },
    });

    const srcId = sourceId(record.sourceId);
    if (!nodes.has(srcId)) {
      nodes.set(srcId, {
        id: srcId,
        label: record.provenance.attribution || record.sourceId,
        type: 'source',
        meta: { license: record.provenance.license, termsUrl: record.provenance.termsUrl },
      });
    }
    addEdge({
      source: recordNodeId,
      target: srcId,
      type: 'REPORTED_BY',
      evidenceIds: [record.id],
      ruleId: 'GRAPH-PROVENANCE-001',
    });

    for (const entity of record.entities.slice(0, 16)) {
      const eid = entityId(entity.name);
      if (!nodes.has(eid)) {
        if (nodes.size >= MAX_NODES) { truncated = true; break; }
        nodes.set(eid, {
          id: eid,
          label: entity.name,
          type: 'entity',
          meta: { entityType: entity.type, extractionMethod: entity.method },
        });
      }
      addEdge({
        source: recordNodeId,
        target: eid,
        type: 'MENTIONS',
        evidenceIds: [record.id],
        ruleId: 'GRAPH-ENTITY-001',
      });
    }

    // Co-occurrence edges between entities in the same record.
    const entities = record.entities.slice(0, 6);
    let pairs = 0;
    for (let i = 0; i < entities.length && pairs < PAIRS_PER_RECORD; i++) {
      for (let j = i + 1; j < entities.length && pairs < PAIRS_PER_RECORD; j++) {
        addEdge({
          source: entityId(entities[i].name),
          target: entityId(entities[j].name),
          type: 'RELATED_TO',
          evidenceIds: [record.id],
          ruleId: 'GRAPH-COOCCURRENCE-001',
        });
        pairs += 1;
      }
    }

    for (const relation of record.relations) {
      if (relation.type !== 'CONTRADICTS' && relation.type !== 'SUPPORTS') continue;
      addEdge({
        source: recordNodeId,
        target: `record:${relation.targetId}`,
        type: relation.type,
        evidenceIds: [record.id, relation.targetId],
        ruleId: 'GRAPH-CLAIM-RELATION-001',
      });
    }
  }

  let resultNodes = [...nodes.values()];

  if (options.q?.trim()) {
    const needle = options.q.trim().toLowerCase();
    const matching = new Set(
      resultNodes.filter(n => n.label.toLowerCase().includes(needle) || n.id.includes(needle)).map(n => n.id),
    );
    // Expand one hop around matches.
    const keep = new Set(matching);
    for (const edge of edges) {
      if (matching.has(edge.source)) keep.add(edge.target);
      if (matching.has(edge.target)) keep.add(edge.source);
    }
    resultNodes = resultNodes.filter(n => keep.has(n.id));
    return {
      nodes: resultNodes,
      edges: edges.filter(e => keep.has(e.source) && keep.has(e.target)),
      stats: {
        records: resultNodes.filter(n => n.type === 'record').length,
        entities: resultNodes.filter(n => n.type === 'entity').length,
        sources: resultNodes.filter(n => n.type === 'source').length,
        edges: edges.filter(e => keep.has(e.source) && keep.has(e.target)).length,
        truncated,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  return {
    nodes: resultNodes,
    edges,
    stats: {
      records: resultNodes.filter(n => n.type === 'record').length,
      entities: resultNodes.filter(n => n.type === 'entity').length,
      sources: resultNodes.filter(n => n.type === 'source').length,
      edges: edges.length,
      truncated,
    },
    generatedAt: new Date().toISOString(),
  };
}
