# PHASE 3 — EVIDENCE STORE, INTEL APIS & MIGRATION

- **Estado:** `IMPLEMENTED` (store/APIs); hash chain e integración HTTP `PLANNED`
- **Owner:** `@builder` -> `@qa-verifier`
- **Dependencias:** PHASE 2
- **Objetivo:** persistir evidencia append-only con dedupe y exponerla por APIs trazables.

## TAREAS

| ID | Tarea | Entregable |
| :--- | :--- | :--- |
| TASK-024 | Store JSONL append-only + dedupe `contentHash` + no-op sin `DATA_DIR` | `src/lib/intel/store.ts` |
| TASK-025 | **PLANNED:** hash chain/verificación | `prev_hash`/`record_hash` |
| TASK-026 | `/api/intel/records` + `/api/intel/provenance/:id` | rutas + validación |
| TASK-027 | Provenance (`contentHash`, storage) | `/provenance/:id` |
| TASK-028 | Roundtrip export/import + migración documentada | `scripts/export-store.mjs` (pendiente) |

## DISEÑO REAL

- `DATA_DIR/intel-YYYYMMDD.jsonl`, un archivo por día; sin sharding.
- Cada línea: `{ storedAt, record: IntelRecord }`.
- Dedupe por `contentHash` (`seenHashes`); no hay hash chain.
- Escrituras serializadas por archivo con `appendFile`.
- Sin `DATA_DIR`: memoria acotada (5 000 registros), `persistent:false`.
- Retención 30 días hardcodeada; poda oportunista.
- Línea corrupta: se ignora; no se repara ni se bloquea el archivo.
- `/api/intel/records`: `q`, `kind`, `sourceId`, `hours`, `limit`; sin cursor.
- `/api/intel/provenance/:id`: `record`, `provenance`, `integrity.contentHash` (dedupe, no firma), `storage`, `firstSeenAt`, `ingestedAt`; `400/404`.

## EXIT CRITERIA

1. Persistencia + dedupe + query funcionan (`tests/store.test.ts`).
2. Sin `DATA_DIR` no se crea archivo y se declara `persistent:false`.
3. `/api/intel/records` devuelve registros y `count`; `kind` inválido se ignora.
4. `/api/intel/provenance/:id` devuelve `contentHash`/`storage`; `404` si no existe.
5. **No hay** verificación de hash chain; se declara como brecha.

## VERIFICACIÓN

```bash
npm test tests/store.test.ts
npm run typecheck
# Sin script verify-evidence; validar JSON:
find "$DATA_DIR" -name "*.jsonl" -print0 | xargs -0 -n1 jq -c . >/dev/null
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| Crash durante append | Línea JSON completa o descartada; backup. |
| Crecimiento de disco | Retención 30 días + monitoreo. |
| Edición manual | **No detectable** (sin hash chain); backups/permisos. |
| Cursor/HTTP | Sin test HTTP; pendiente TASK-051. |

## ARTEFACTOS

`src/lib/intel/store.ts`, `src/app/api/intel/{records,provenance}/**`, `tests/store.test.ts`.
