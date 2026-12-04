# PHASE 6 — ANALYST CASES & AUDIT

- **Estado:** `IMPLEMENTED` (store/API/export); concurrencia/auditoría separada `PLANNED`
- **Owner:** `@builder` -> `@qa-verifier`
- **Dependencias:** PHASE 3 (store), PHASE 4 (fusión/grafo)
- **Objetivo:** permitir que el analista documente investigaciones con evidencia enlazada, versiones y auditoría inmutable.

## TAREAS

| ID | Tarea | Entregable |
| :--- | :--- | :--- |
| TASK-040 | Store de casos con snapshots JSONL + `revision`/`history` | `src/lib/intel/cases.ts` |
| TASK-041 | `/api/cases` + `/api/cases/:id` + concurrencia | rutas + tests |
| TASK-042 | Notas + auditoría append-only | `/notes`, `case-audit` |
| TASK-043 | UI de casos (lista, editor, notas, conflictos) | `CaseEditor.tsx` |

## MODELO

```json
{
  "case_id": "uuid",
  "title": "string(1..200)",
  "status": "OPEN|MONITORING|CLOSED|ARCHIVED",
  "priority": "LOW|MEDIUM|HIGH|CRITICAL",
  "theater": "iran-israel|russia-ukraine|taiwan-china",
  "summary": "string(0..10000)",
  "evidenceIds": ["uuid"],
  "tags": ["string"],
  "revision": 1,
  "created_at": "ISO",
  "updated_at": "ISO",
  "created_by": "local-analyst",
  "notes": []
}
```

## REGLAS

1. `case_id` UUID v4 validado antes de tocar filesystem; prohibido path traversal.
2. Escritura `tmp` + `rename`; nunca parcial.
3. `PATCH` incrementa `revision`; **no** exige versión ni devuelve `409` (last-write-wins, PLANNED).
4. `DELETE` = `ARCHIVED`; no borra archivos.
5. Notas 5 000 chars, texto plano.
6. `history` embebido en el snapshot; **no** hay `.audit.jsonl` ni `state_hash` (PLANNED).
7. Sin `DATA_DIR`: casos en memoria, `persisted:false`, la UI lo advierte.

## EXIT CRITERIA

1. Crear/leer/actualizar/archivar caso con validación Zod.
2. `PATCH` incrementa `revision` y añade `history`; no hay `409` todavía.
3. ID inválido/traversal → `400` sin tocar disco.
4. Cada mutación añade una entrada a `history` (sin hash de estado).
5. La UI muestra conflicto de versión y permite recargar/merge.
6. Tests de store, API, auditoría y UI pasan.

## VERIFICACIÓN

```bash
npm test tests/integration/case-store.test.ts
npm test tests/integration/cases-api.test.ts
npm test tests/integration/case-audit.test.ts
npm run build
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| Edición concurrente | **No mitigado:** last-write-wins; `409`/If-Match PLANNED. |
| Corrupción por crash | tmp+rename + backup + auditoría. |
| Path traversal | Regex UUID + `realpath` dentro de `DATA_DIR`. |
| Crecimiento de casos | Límites de tamaño + archivo lógico. |
| Sin auth en red | Proxy obligatorio; caso de uso local. |

## ARTEFACTOS

`src/lib/intel/cases.ts`, `/api/cases/**`, `src/components/intel/CaseEditor.tsx`, `src/app/intelligence/cases/**`, tests de integración.
