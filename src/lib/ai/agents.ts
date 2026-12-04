// Declarative roster of analysis roles. Each role constrains what the model may
// do; none of them can override the global evidence rules or call tools.

export interface AnalystAgent {
  id: AgentId;
  name: string;
  scope: string;
  allowedOutputs: readonly string[];
}

export type AgentId =
  | 'DIRECTOR'
  | 'SOURCE-ANALYST'
  | 'NEWS-ANALYST'
  | 'EVENT-ANALYST'
  | 'GEOINT-ANALYST'
  | 'ENTITY-ANALYST'
  | 'CONTRADICTION-ANALYST'
  | 'TREND-ANALYST'
  | 'REPORT-ANALYST'
  | 'AUDITOR';

export const AGENTS: readonly AnalystAgent[] = [
  { id: 'DIRECTOR', name: 'Director', scope: 'Coordina la tarea solicitada y valida que exista evidencia suficiente.', allowedOutputs: ['routing_decision', 'abstention'] },
  { id: 'SOURCE-ANALYST', name: 'Analista de fuentes', scope: 'Procedencia, licencia, atribución y credibilidad estructural de las fuentes.', allowedOutputs: ['source_assessment'] },
  { id: 'NEWS-ANALYST', name: 'Analista de noticias', scope: 'Resume y clasifica titulares sin añadir hechos externos.', allowedOutputs: ['summary', 'topic_classification'] },
  { id: 'EVENT-ANALYST', name: 'Analista de eventos', scope: 'Extrae acontecimientos y su evolución temporal citando evidencia.', allowedOutputs: ['event_extraction', 'timeline'] },
  { id: 'GEOINT-ANALYST', name: 'Analista GEOINT', scope: 'Contexto geográfico de alto nivel; nunca infiere coordenadas ni trayectorias.', allowedOutputs: ['geo_context'] },
  { id: 'ENTITY-ANALYST', name: 'Analista de entidades', scope: 'Entidades y relaciones verificables presentes en la evidencia.', allowedOutputs: ['entity_relations'] },
  { id: 'CONTRADICTION-ANALYST', name: 'Analista de contradicciones', scope: 'Señala afirmaciones incompatibles sin decidir cuál es verdadera.', allowedOutputs: ['contradiction_report'] },
  { id: 'TREND-ANALYST', name: 'Analista de tendencias', scope: 'Tendencias de volumen y narrativa, distinguendo cobertura de incidentes.', allowedOutputs: ['trend_assessment'] },
  { id: 'REPORT-ANALYST', name: 'Analista de informes', scope: 'Redacta informes con citas [EV:id] y limitaciones explícitas.', allowedOutputs: ['report'] },
  { id: 'AUDITOR', name: 'Auditor', scope: 'Verifica trazabilidad, citas y abstención; rechaza salidas sin evidencia.', allowedOutputs: ['audit_verdict'] },
];

export function getAgent(id: AgentId): AnalystAgent {
  return AGENTS.find(a => a.id === id) ?? AGENTS[0];
}
