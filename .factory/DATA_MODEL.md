# MODELO DE DATOS CANÓNICO — IRONSIGHT / IAO-X

- **Versión de esquema:** `1.0` (implícita; no existe migrador todavía)
- **Estado:** `IMPLEMENTED` para `IntelRecord`, store JSONL, fusión, grafo y casos; `PARTIAL` en integridad y concurrencia.
- **Fuente de verdad:** `src/lib/intel/types.ts` (tipos) y `src/lib/intel/store.ts` (persistencia). Este documento los describe; si divergen, el código y `tests/intel.test.ts`/`tests/store.test.ts` mandan.
- **Fecha de snapshot:** 2026-12-04 (working tree, sin commit).

---

## 1. PRINCIPIOS

1. **Verdad única:** solo `IntelRecord` se persiste como evidencia. Fusión, grafo, alertas e IA son derivados y referencian `record.id`.
2. **Procedencia obligatoria:** cada registro lleva `provenance` con fuente, URL, licencia, atribución, método y fecha de captura.
3. **Tiempos distintos:** `publishedAt` (fuente), `firstSeenAt`, `lastSeenAt`, `ingestedAt`, `provenance.collectedAt` son campos separados en UTC. Una fecha ausente/inválida queda `null`; nunca se inventa.
4. **Geometría honesta:** `geo = null` si no hay referencia configurada; `GeoPoint.place` es una referencia, no una coordenada medida.
5. **Confianza no calibrada:** `confidence.value = null` y `calibrated = false` hasta que exista un dataset empírico. No se muestran porcentajes.
6. **Calidad ≠ verdad:** `quality` mide completitud con un rubric (`completeness-v1`), no veracidad.
7. **Texto plano:** `title`/`summary` no contienen HTML; el HTML solo existe en render y pasa por `esc()`.
8. **Append-only:** el store no actualiza ni borra líneas en operación normal. La deduplicación es por `contentHash`.

---

## 2. `IntelRecord` (canónico)

### 2.1 Ejemplo

```json
{
  "id": "6f1c2a9e-6f2b-4a1e-9d3c-2b7e5a0c9f11",
  "kind": "article",
  "sourceId": "google-news-rss",
  "sourceUrl": "https://news.google.com/rss/articles/...",
  "publishedAt": "2026-12-04T12:00:00.000Z",
  "firstSeenAt": "2026-12-04T12:00:02.000Z",
  "lastSeenAt": "2026-12-04T12:00:02.000Z",
  "ingestedAt": "2026-12-04T12:00:02.000Z",
  "language": "en",
  "title": "Rocket alert reported in Tel Aviv",
  "summary": "Public summary from the feed.",
  "contentHash": "9f2c...e1",
  "provenance": {
    "sourceId": "google-news-rss",
    "provider": "Google News RSS",
    "sourceUrl": "https://news.google.com/rss/articles/...",
    "attribution": "Google News / original publisher",
    "license": "public feed; link to original",
    "termsUrl": "https://news.google.com/",
    "collectionMethod": "rss",
    "collectedAt": "2026-12-04T12:00:02.000Z",
    "publishedAt": "2026-12-04T12:00:00.000Z",
    "originalLanguage": "en"
  },
  "classification": "PUBLIC",
  "processingStatus": "NORMALIZED",
  "claimClass": "SOURCE_CLAIM",
  "quality": {
    "value": 80,
    "rubricVersion": "completeness-v1",
    "factors": ["title_present", "source_url_present", "published_at_present", "summary_present"]
  },
  "confidence": {
    "value": null,
    "basis": "Sin evaluación empírica de calibración (v1). No se muestran porcentajes.",
    "calibrated": false
  },
  "entities": [
    { "name": "Tel Aviv", "type": "location", "method": "regex-v1" }
  ],
  "topics": ["military_strike"],
  "geo": null,
  "relations": []
}
```

### 2.2 Campos y reglas

| Campo | Tipo | Regla | Notas |
| :--- | :--- | :--- | :--- |
| `id` | UUID v4 | generado con `randomUUID()` | No derivado de texto. |
| `kind` | `document \| article \| event \| claim` | enum | — |
| `sourceId` | string | debe existir en el registry | — |
| `sourceUrl` | string \| null | URL o null | Puede ser null si el feed no la provee. |
| `publishedAt` | ISO \| null | fecha futura > 5 min → `null` | No se inventa. |
| `firstSeenAt` / `lastSeenAt` / `ingestedAt` | ISO | generados en servidor | UTC. |
| `language` | string \| null | detección/origen | — |
| `title` | string(1..500) | obligatorio | Texto plano. |
| `summary` | string \| null | <= 8 000 | Texto plano. |
| `contentHash` | sha256 hex | `sha256(title normalizado + sourceUrl)` | Base de dedupe exacto. |
| `provenance` | object | obligatorio | Ver §3. |
| `classification` | `UNCLASSIFIED \| PUBLIC \| SENSITIVE_AGGREGATED` | default `PUBLIC` en normalize | — |
| `processingStatus` | `RAW \| NORMALIZED \| ENRICHED \| QUARANTINED \| FAILED` | default `NORMALIZED` | — |
| `claimClass` | `OBSERVED_FACT \| SOURCE_CLAIM \| ANALYST_ASSESSMENT \| AI_HYPOTHESIS \| UNVERIFIED \| CONTRADICTED` | default `SOURCE_CLAIM` | IA nunca se mezcla con hechos. |
| `quality` | `{ value 0..100, rubricVersion, factors[] }` | `completeness-v1` | No es probabilidad. |
| `confidence` | `{ value: null, basis, calibrated: false }` | `NOT_CALIBRATED` | No se muestran %. |
| `entities` | `EntityRef[]` | regex `regex-v1` | `organization/person/location/country/topic/unknown`. |
| `topics` | string[] | reglas regex | — |
| `geo` | `GeoPoint \| null` | solo referencia configurada | Ver §4. |
| `relations` | `{ type, targetId }[]` | `SUPPORTS/CONTRADICTS/RELATED_TO` | — |

### 2.3 `contentHash`

```text
normalizedTitle = lower(trim(collapse_ws(strip_punctuation(title))))
contentHash = sha256(normalizedTitle + "|" + (sourceUrl ?? ""))
```

- Dedupe exacto en `store.ingestRecords`: si el hash ya existe, no se inserta y se incrementa `duplicates`.
- No es un hash de integridad de contenido completo; es una clave de deduplicación. La integridad tamper-evident está **pendiente** (ver §7).

---

## 3. `Provenance`

| Campo | Tipo | Regla |
| :--- | :--- | :--- |
| `sourceId` | string | Debe coincidir con `IntelRecord.sourceId`. |
| `provider` | string | Nombre legible. |
| `sourceUrl` | string \| null | URL pública. |
| `attribution` | string | Texto de atribución. |
| `license` | string | Licencia/condición. |
| `termsUrl` | string | Términos del proveedor. |
| `collectionMethod` | `rss \| json_api \| html_embed \| csv \| analyst_input \| manual` | — |
| `collectedAt` | ISO | Momento del fetch. |
| `publishedAt` | ISO \| null | Copia de la fecha de la fuente. |
| `originalLanguage` | string \| null | Antes de traducción. |

**Invariante:** no hay `IntelRecord` sin `provenance`; el normalizador construye ambos a la vez.

---

## 4. `GeoPoint` y geocodificación

| Campo | Tipo | Regla |
| :--- | :--- | :--- |
| `lat` | number | -90..90 |
| `lon` | number | -180..180 |
| `place` | string | Referencia de lugar. |
| `precisionKm` | number \| null | Si no se conoce, `null`; nunca se finge precisión. |
| `aggregation` | `point_reference \| city \| region \| country` | Nivel de agregación. |

**Reglas:**
- `normalizeArticle` devuelve `geo: null` para noticias RSS; no geocodifica texto libre.
- `strike-position.ts` usa `strikeLocations` configurados y etiqueta “Approximate place reference”; no aplica jitter.
- Prohibido usar el centro del teatro como sustituto de una coordenada desconocida.

---

## 5. Persistencia

### 5.1 Layout

```text
DATA_DIR/
├── intel-YYYYMMDD.jsonl        # evidencia (append-only, una línea por registro)
├── cases-YYYY-MM.jsonl         # snapshots de casos (append-only)
└── ai-audit-YYYYMM.jsonl              # auditoría de análisis IA (append-only)
```

- Sin sharding: un archivo por día para evidencia; uno por mes para casos.
- Sin `DATA_DIR`: `memory` acotada (5 000 registros de evidencia; 500 casos) y `isPersistent() === false`.
- Retención: 30 días para evidencia (`RETENTION_DAYS`), poda oportunista cada hora.
- `queryRecords` lee hasta 30 días, deduplica por `id` y ordena por `publishedAt ?? firstSeenAt` descendente.
- `getRecord` busca en memoria y en los últimos 7 archivos diarios.
- Línea corrupta: se ignora al leer (`skip`), no se falla el store completo. **No hay verificación de hash chain.**

### 5.2 Línea de evidencia

```json
{ "storedAt": "2026-12-04T12:00:02.130Z", "record": { "...": "IntelRecord" } }
```

### 5.3 Línea de caso

```json
{ "storedAt": "2026-12-04T12:00:02.130Z", "case": { "...": "AnalystCase" } }
```

Cada actualización añade un snapshot completo; al cargar, gana el último `case` por `id` en memoria (el archivo se lee en orden). No hay borrado físico desde la API.

---

## 6. `AnalystCase`

| Campo | Tipo | Regla |
| :--- | :--- | :--- |
| `id` | UUID | `randomUUID()`; path validado con `z.string().uuid()`. |
| `title` | string(3..200) | Zod `CaseCreateSchema`. |
| `question` | string(5..2000) | Pregunta de investigación. |
| `status` | `OPEN \| MONITORING \| CLOSED` | default `OPEN`. |
| `tags` | string[] | <= 20, cada uno <= 40. |
| `evidenceIds` | UUID[] | <= 100 al crear; al actualizar se acumulan hasta 500. |
| `notes` | `CaseNote[]` | <= 200; `kind: note\|hypothesis\|assessment`; texto <= 5 000. |
| `createdAt` / `updatedAt` | ISO | — |
| `revision` | integer | incrementa en cada update; **no se exige en la petición** (sin control optimista todavía). |
| `history` | `{ at, action, summary }[]` | <= 50; `created/updated`. |

**Limitaciones actuales:**
- No hay `state_hash` ni archivo `.audit.jsonl` separado; la historia va embebida en el snapshot.
- No hay `409 VERSION_CONFLICT`; dos updates concurrentes pueden pisarse (last-write-wins).
- No hay `DELETE`; no hay archivado (`ARCHIVED` no existe todavía).
- `MAX_CASES = 500` en memoria; no hay poda de casos en disco.

**Endpoint real:** `GET/POST /api/cases`, `GET/PATCH /api/cases/:id`, `GET /api/cases/:id/export`.

---

## 7. Integridad y auditoría (estado real)

| Aspecto | Estado | Detalle |
| :--- | :--- | :--- |
| Append-only | `IMPLEMENTED` | `appendFile`, cola por archivo. |
| Dedupe | `IMPLEMENTED` | `contentHash` + `seenHashes`. |
| Hash chain | `NOT_IMPLEMENTED` | No hay `prev_hash`/`record_hash`; una edición manual no se detecta. |
| Verificación de integridad | `NOT_IMPLEMENTED` | No existe `verify-evidence` en el código actual. |
| Auditoría de casos | `PARTIAL` | `history` embebido; sin archivo append-only separado ni hash de estado. |
| Auditoría IA | `IMPLEMENTED` | `ai-audit-YYYYMM.jsonl`: `questionHash`, estado, `provider`, `outputHash`, sin pregunta cruda. |
| Backups | Documentado | `RUNBOOK`, no automatizado por la app. |

**Recomendación:** si se requiere tamper-evidence (VULN-012), añadir hash chain como evolución compatible (`schema_version`, `prev_hash` opcional) sin reescribir archivos existentes. Hasta entonces, la política de integridad se basa en permisos, backups y append-only.

---

## 8. Fusión (`Correlation`)

### 8.1 Salida real

```ts
interface Correlation {
  id: string;
  kind: 'temporal' | 'entity' | 'contradiction' | 'trend';
  title: string;
  evidence: { recordIds: string[]; sourceIds: string[]; ruleIds: string[]; explanation: string };
  confidence: Confidence; // value null, calibrated false
  limitations: string[];
  alternatives: string[];
  computedAt: string;
}
```

### 8.2 Reglas actuales

| Regla | ID | Comportamiento |
| :--- | :--- | :--- |
| Dedupe semántico | `CORR-ENTITY-TEMPORAL-001` | Jaccard de tokens >= umbral; conserva canonical + duplicates. |
| Contradicción de cifras | `CORR-CONTRADICTION-001` | Detecta cifras incompatibles; **no decide** cuál es correcta. |
| Tendencia | `CORR-TREND-001` | Variación de volumen; no implica escalada real. |
| Co-ocurrencia | `RELATED_TO` | Se etiqueta como co-ocurrencia, nunca causalidad. |

**Invariantes:**
- `confidence.value === null` y `calibrated === false`.
- `evidence.ruleIds` no vacío; `explanation` incluye “no demuestra relación causal”.
- `limitations` y `alternatives` no vacíos en contradicciones/tendencias.
- `recordIds` únicos y existentes en la entrada.

---

## 9. Grafo (`KnowledgeGraph`)

| Elemento | Valores reales | Regla |
| :--- | :--- | :--- |
| `node.type` | `record \| entity \| source` | No hay nodos `CASE` en el grafo actual. |
| `node.id` | `record:<uuid>`, `entity:<slug>`, `source:<id>` | Estable. |
| `edge.type` | `MENTIONS \| REPORTED_BY \| RELATED_TO \| CONTRADICTS \| SUPPORTS \| DERIVED_FROM` | — |
| `edge.evidenceIds` | string[] | Debe tener >= 1. |
| Límites | `MAX_NODES=600`, `MAX_EDGES=2000`, `PAIRS_PER_RECORD=12` | `stats.truncated` si aplica. |

**Invariante:** toda arista deriva de al menos un `IntelRecord`; `RELATED_TO` es co-ocurrencia, no causalidad.

---

## 10. Alertas (`AlertRuleResult`)

```ts
interface AlertRuleResult {
  ruleId: string;
  trigger: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'EXPIRED';
  evidenceIds: string[];
  sourceIds: string[];
  confidence: Confidence;
  singleSource: boolean;
  timestamp: string;
  expiresAt: string;
  dedupeKey: string;
  note: string;
}
```

Reglas actuales: `RULE-CONFLICT-ACTIVITY-001`, `RULE-CONTRADICTION-001`, `RULE-TREND-CHANGE-001`, `RULE-QUALITY-DROP-001`. Una sola fuente no verificada no puede emitir `CRITICAL` (cap y `singleSource: true`).

---

## 11. IA (`AIOutput` y auditoría)

### 11.1 Salida validada

```ts
{
  status: 'ok' | 'abstained',
  answer: string,
  claims: { text: string, classification: 'SOURCE_CLAIM'|'OBSERVED_FACT'|'AI_HYPOTHESIS', evidenceIds: string[] }[],
  limitations: string[],
  usedEvidence: string[]
}
```

- Validación Zod (`AIOutputSchema`).
- Toda cita debe pertenecer al conjunto de evidencia suministrado; si no, `invented_citations` y la respuesta se rechaza (`422`).
- `status: 'ok'` sin `claims` → `unsupported_answer`.
- Abstención explícita permitida con `claims: []`.

### 11.2 Auditoría

`ai-audit-YYYYMM.jsonl`:

```json
{
  "at": "2026-12-04T12:00:00.000Z",
  "questionHash": "sha256...",
  "status": "ok|abstained|rejected|unavailable",
  "audit": { "providerId": "ollama", "modelId": "llama3.1:8b", "promptVersion": "intel-analyst-v1", "agentId": "REPORT-ANALYST", "evidenceRefs": ["..."], "durationMs": 1234, "injectionSuspected": [], "processingStatus": "COMPLETED" },
  "output": { "claims": 3, "usedEvidence": ["..."], "outputHash": "sha256..." }
}
```

No se guarda la pregunta cruda; solo su hash.

---

## 12. Retención

| Dato | Retención real | Config |
| :--- | :--- | :--- |
| `intel-*.jsonl` | 30 días | Constante `RETENTION_DAYS` (no configurable aún) |
| `cases-*.jsonl` | Sin poda | — |
| `ai-audit-YYYYMM.jsonl` | 30 días (constante en código, poda no implementada) | — |
| Historial legado | 7 días | `src/lib/history.ts` |
| Memoria | 5 000 registros / 500 casos | evicción del más antiguo por inserción |

---

## 13. Invariantes testeables

| ID | Invariante | Test |
| :--- | :--- | :--- |
| INV-01 | `publishedAt` ausente/inválido/futuro → `null`. | `tests/intel.test.ts` |
| INV-02 | `geo` de noticia RSS es `null`; no se inventa. | `tests/intel.test.ts` |
| INV-03 | `contentHash` estable para mismo título+URL; distinto para URL distinta. | `tests/intel.test.ts` |
| INV-04 | `quality` es completitud, no verdad; `confidence.calibrated=false`. | `tests/intel.test.ts` |
| INV-05 | Dedupe semántico conserva canonical + duplicates. | `tests/intel.test.ts` |
| INV-06 | Contradicción de cifras no elige bando; `confidence=null`. | `tests/intel.test.ts` |
| INV-07 | Toda arista del grafo tiene `evidenceIds`. | `tests/intel.test.ts` |
| INV-08 | Alerta `CRITICAL` no se emite desde una sola fuente no verificada. | `tests/intel.test.ts` |
| INV-09 | Store persiste, deduplica por hash y consulta. | `tests/store.test.ts` |
| INV-10 | Caso crea/actualiza y conserva historial/revisión. | `tests/store.test.ts` |
| INV-11 | Cita IA inventada rechaza la salida. | `tests/ai-guard.test.ts` |

---

## 14. Brechas conocidas (no afirmar lo contrario)

1. **Sin hash chain ni verificación de integridad.**
2. **Sin control de concurrencia en casos** (no `If-Match`/`409`).
3. **Provenance:** existe `GET /api/intel/provenance/:id`, pero devuelve `contentHash` de deduplicación, no una firma criptográfica.
4. **Sin migración PostgreSQL implementada**; solo documentada en `ARCHITECTURE.md`/`DEPLOYMENT.md`.
5. **Sin `CASE`/`ACTOR` en el grafo actual**; solo `record/entity/source`.
6. **Sin UI `/intelligence` todavía**; los endpoints existen pero la vista está pendiente.
