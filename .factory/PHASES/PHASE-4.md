# PHASE 4 — FUSION, GRAPH & ALERT RULES

- **Estado:** `IMPLEMENTED` (unit tests PASS); faltan tests HTTP
- **Owner:** `@builder` -> `@qa-verifier`
- **Dependencias:** PHASE 3
- **Objetivo:** reducir duplicados, mostrar corroboración explicable y derivar un grafo de entidades sin perder trazabilidad.

## TAREAS

| ID | Tarea | Entregable |
| :--- | :--- | :--- |
| TASK-029 | Motor de fusión determinista | `src/lib/intel/fusion.ts` |
| TASK-030 | `/api/intel/feed` (fusión) + `/api/intel/alerts` | rutas + validación |
| TASK-031 | Extracción de entidades + grafo | `src/lib/intel/graph.ts` |
| TASK-032 | `/api/intel/graph` | ruta + límites |
| TASK-033 | Reglas de severidad/escalada + `/api/intel/sources` | `alert-rules.ts` |

## ALGORITMO DE FUSIÓN (RESUMEN)

```text
1. Dedupe semántico por Jaccard de titulares (numerales preservados).
2. Detectar contradicciones de cifras sin decidir cuál es correcta.
3. Detectar tendencia de volumen sin afirmar escalada.
4. Toda correlación incluye recordIds, sourceIds, ruleIds, explanation,
   limitations y alternatives.
5. confidence = { value: null, calibrated: false } SIEMPRE.
6. Co-ocurrencia = RELATED_TO, nunca causalidad.
7. Grafo: nodos record/entity/source; aristas con evidenceIds.
```

## GRAFO

- Nodos: `record`, `entity`, `source`.
- Aristas: `MENTIONS`, `REPORTED_BY`, `RELATED_TO`, `CONTRADICTS`, `SUPPORTS`, `DERIVED_FROM`.
- IDs estables; cada arista referencia `evidenceIds`.
- Límites: 600 nodos, 2 000 aristas, 12 pares por registro; `stats.truncated`.
- Sin `depth`/persistencia de grafo; proyección en lectura.

## EXIT CRITERIA

1. Fusión determinista; `confidence.value === null`; `recordIds` únicos.
2. No hay confianza numérica; `singleSource` se marca en alertas.
3. Grafo con IDs estables y evidencia por arista; sin `depth`; límites internos y truncado declarado.
4. `/api/intel/feed`, `/api/intel/alerts` y `/api/intel/graph` respetan límites; sin `/fusion` dedicada.
5. Reglas de severidad testeables, sin valores mágicos dispersos.
6. Tests unitarios e integración pasan.

## VERIFICACIÓN

```bash
npm test tests/intel.test.ts
npm run typecheck
# Tests HTTP de /feed, /alerts y /graph: pendientes (TASK-051)
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| Sobreagrupación | Umbrales conservadores + `conflicts` + revisión con corpus. |
| Subagrupación | Jaccard + entidades; ajustar con fixtures reales. |
| Grafo explosivo | Límites duros y truncado por peso. |
| Idiomas | Traducción/normalización previa; probar hebreo/ucraniano/ruso. |
| Sesgo de fuente | `singleSource` en alertas + `limitations` visibles; sin trust tiers. |

## ARTEFACTOS

`src/lib/intel/{fusion,graph,alerts-rules}.ts`, `/api/intel/{feed,alerts,graph,sources}`, `tests/intel.test.ts`.
