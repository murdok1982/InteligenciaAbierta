# CONTRATOS DE API — IRONSIGHT / IAO-X

- **Versión de contrato:** `1.0`
- **Estado:** endpoints existentes `IMPLEMENTED`; la forma de error es heterogénea (ver §2). La unificación es objetivo de Fase 8.
- **Base URL local:** `http://127.0.0.1:3000`
- **Snapshot:** 2026-12-04, working tree sin commit.
- **Regla:** si el código y este documento divergen, el test de integración manda y este documento se corrige en el mismo commit.

---

## 1. CONVENCIONES

- `?conflict=` acepta `iran-israel`, `russia-ukraine`, `taiwan-china`; las rutas de lectura caen al teatro por defecto si es inválido (`getConflictFromRequest`).
- Sin auth, sin cookies, sin CSRF token. `proxy.ts` rechaza escrituras cross-origin (`Origin` distinto de `Host`) con `403`.
- Fechas ISO-8601 UTC.
- Cabeceras de seguridad en todas las respuestas (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS).
- `Cache-Control` explícito; datos de inteligencia usan `no-store`.
- Rate limit por IP de confianza (ver §7).

---

## 2. FORMA DE ERROR (ESTADO REAL VS. OBJETIVO)

**Actual:** conviven tres formas:

```json
{ "error": "invalid_json" }
{ "error": "validation_failed", "fields": [{ "path": "title", "message": "..." }] }
{ "status": "degraded", "error": "all_feeds_failed", "...": "..." }
```

**Objetivo (Fase 8):**

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "Parámetro inválido",
    "request_id": "req_...",
    "details": [{ "field": "limit", "message": "must be <= 1000" }]
  },
  "data_status": "UNAVAILABLE",
  "checked_at": "2026-12-04T12:00:00.000Z"
}
```

| Código objetivo | HTTP | Uso actual aproximado |
| :--- | :--- | :--- |
| `INVALID_INPUT` | 400 | `invalid_json`, `validation_failed`, `invalid_id`, `format` |
| `NOT_FOUND` | 404 | `not_found` |
| `VERSION_CONFLICT` | 409 | **No implementado** (casos last-write-wins) |
| `RATE_LIMITED` | 429 | `rate_limit_exceeded` + `Retry-After` |
| `UPSTREAM_UNAVAILABLE` | 503 | `*_unavailable`, `all_feeds_failed` |
| `UPSTREAM_BLOCKED` | 502 | `Upstream URL rejected` (se propaga como error de ruta) |
| `UPSTREAM_TOO_LARGE` | 502 | `Upstream response too large` |
| `DATA_INTEGRITY_ERROR` | 500 | **No implementado** (sin hash chain) |
| `AI_UNAVAILABLE` | 503 | `status: unavailable` |
| `INVALID_CITATION` | 422 | `status: rejected`, `reason: invented_citations` |
| `EXPORT_TOO_LARGE` | 413 | **No implementado** |

---

## 3. ENDPOINTS EXISTENTES (LEGACY)

### 3.1 Feed y teatro

| Method | Endpoint | Query | Success | Degradación actual |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/news` | `conflict` | `200 NewsItem[]` | 200 parcial; sin envelope |
| GET | `/api/conflicts` | `conflict` | `200 ConflictEvent[]` | 200 |
| GET | `/api/strikes` | `conflict` | `200 StrikeEvent[]` | 200 parcial |
| GET | `/api/telegram` | `conflict` | `200 { posts, channels, updated }` | 200 parcial; límites aplicados |
| GET | `/api/alerts` | `conflict` | `200 AlertsResponse` | 200; provider caído puede devolver vacío |
| GET | `/api/alerts/stream` | `conflict` | `200 text/event-stream` | frames `degraded` |
| GET | `/api/regional-alerts` | `conflict` | `200 { alerts, updated }` | 200 |

**`AlertsResponse`:**

```json
{
  "status": "ACTIVE",
  "activeCount": 2,
  "alerts": [
    {
      "id": "tzeva-0-...",
      "time": "2026-12-04T12:00:00.000Z",
      "type": "MISSILE",
      "threat": "Rocket/Missile Alert",
      "threatOriginal": "ירי רקטות וטילים",
      "locations": ["Tel Aviv"],
      "locationsOriginal": ["תל אביב"],
      "source": "Tzeva Adom",
      "active": true
    }
  ],
  "lastChecked": "2026-12-04T12:00:02.000Z",
  "source": "Tzeva Adom"
}
```

### 3.2 Geoespacial y militar

| Method | Endpoint | Success | Degradación actual |
| :--- | :--- | :--- | :--- |
| GET | `/api/drones` | `200 { drones, count, ballisticThreat, source, stale, updated }` | `503` en fallo |
| GET | `/api/flights` | `200 { total, military, flights, source, updated }` | `503` en fallo |
| GET | `/api/ships` | `200 { regions, totalTracked, ships, source, aisLive, aisLiveCount, updated, note }` | `503` en fallo |
| GET | `/api/fires` | `200 { total, highIntensity, possibleExplosions, events, source, updated }` | **200 vacío en fallo** |
| GET | `/api/earthquakes` | `200 { events, count, inTheaterCount, source, updated }` | **200 vacío en fallo** |
| GET | `/api/gdelt` | `200 { events, count, source, updated }` | **200 vacío en fallo** |
| GET | `/api/acled` | `200 { enabled, events, count, source, updated }` | `503` si estaba habilitado y falla; `enabled:false` sin claves |
| GET | `/api/notams` | `200 { enabled, notams, closures, source, updated }` | `503` si estaba habilitado y falla; `enabled:false` sin claves |

### 3.3 Mercados

| Method | Endpoint | Success | Degradación actual |
| :--- | :--- | :--- | :--- |
| GET | `/api/markets` | `200 MarketData[]` | `500 []` en fallo total |
| GET | `/api/oil` | `200 OilPrice[]` | `500 { error }` |
| GET | `/api/crypto` | `200 CryptoPrice[]` | `500 { error }` |
| GET | `/api/polymarket` | `200 { markets, count, updated }` | `503` en fallo |

### 3.4 Historial, export y salud

| Method | Endpoint | Query | Success | Notas |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/history` | `type` (req), `hours` 0.25..168, `conflict` | `200 { enabled, type, conflict, hours, count, records }` | `400` si `type` inválido; sin `DATA_DIR` `enabled:false` |
| GET | `/api/export` | `conflict`, `format=geojson\|json` | `200` GeoJSON/JSON | `400` formato inválido; usa `INTERNAL_BASE_URL` fijo (sin Host) |
| GET | `/api/health` | — | `200 { status, sources, circuitBreakers, checked }` | `ok\|degraded\|down`; no expone secretos |

#### `GET /api/export` (schema v2)

- `schemaVersion: 2` (no un campo `schema_version`).
- `metadata`: `conflict`, `generatedAt`, `source`, `features`, `truncated`, `filters`, `evidencePolicy`.
- Límite de **10 000 features**: se trunca y se marca `metadata.truncated: true`; no hay `413`.
- Cada feature incluye `claimClass` y `geoMethod`; **no** incluye `observed_at` ni `confidence` por feature.
- Usa `INTERNAL_BASE_URL` fijo o `http://127.0.0.1:${PORT}`; nunca el Host de la petición.
- `format=json` devuelve el estado compuesto de alerts/fires/drones/ships, sin metadata v2.

---

## 4. ENDPOINTS DE INTELIGENCIA (IMPLEMENTED)

### 4.1 `GET /api/intel/status`

Estado de capacidades y persistencia. **No** publicita IA como disponible si no lo está.

```json
{
  "product": "Inteligencia Abierta (IAO-X)",
  "generatedAt": "2026-12-04T12:00:00.000Z",
  "capabilities": {
    "evidenceStore": { "persistent": true, "mode": "jsonl" },
    "analystCases": { "persistent": true },
    "localAI": { "id": "ollama", "model": null, "configured": false, "localFirst": true },
    "graph": { "enabled": true, "projection": "read-time" },
    "fusion": { "enabled": true, "rules": ["CORR-ENTITY-TEMPORAL-001", "CORR-CONTRADICTION-001", "CORR-TREND-001"] }
  },
  "registry": { "...": "..." },
  "store": { "...": "..." }
}
```

### 4.2 `GET /api/intel/sources`

```json
{
  "summary": { "total": 40, "enabled": 39, "byType": { "rss": 28 } },
  "sources": [
    {
      "sourceId": "google-news-rss",
      "provider": "Google News RSS",
      "sourceType": "rss",
      "endpoint": "https://news.google.com/rss/search?...",
      "collectionMethod": "rss",
      "license": "public feed; link to original",
      "termsUrl": "https://news.google.com/",
      "attribution": "Google News / original publisher",
      "enabled": true,
      "pollingIntervalMs": 300000,
      "timeoutMs": 10000,
      "retryPolicy": { "maxAttempts": 2, "backoff": "exponential", "jitter": true },
      "rateLimit": null,
      "parser": "rss-v1",
      "schema": "https://schema.org/NewsArticle",
      "healthHost": "news.google.com"
    }
  ],
  "generatedAt": "2026-12-04T12:00:00.000Z"
}
```

### 4.3 `GET /api/intel/records`

**Query:**

| Param | Tipo | Default | Reglas |
| :--- | :--- | :--- | :--- |
| `q` | string | — | búsqueda textual simple (título/summary/entidades) |
| `kind` | enum | todos | `document\|article\|event\|claim`; inválido se ignora (no 400) |
| `sourceId` | string | todos | — |
| `hours` | number | 48 | 1..720 |
| `limit` | number | 200 | 1..1000 |

**200:**

```json
{ "records": [{ "...": "IntelRecord" }], "count": 12, "windowHours": 48 }
```

**Limitaciones actuales:** `kind` inválido no devuelve `400`; no hay cursor; no hay endpoint `/records/:id` (se usa el registro completo en la lista).

### 4.4 `GET /api/intel/provenance/:id`

Devuelve el registro canónico, su `provenance` y un bloque `integrity` **de deduplicación, no de firma criptográfica**.

```json
{
  "record": { "...": "IntelRecord" },
  "provenance": { "...": "Provenance" },
  "integrity": {
    "contentHash": "9f2c...",
    "algorithm": "sha256",
    "storage": "jsonl",
    "firstSeenAt": "2026-12-04T12:00:02.000Z",
    "ingestedAt": "2026-12-04T12:00:02.000Z",
    "note": "El hash identifica el contenido normalizado para deduplicación; no es una firma criptográfica del original."
  }
}
```

- `400 { error: 'invalid_id' }` si el UUID es inválido.
- `404 { error: 'not_found' }` si no existe en el store.
- No hay `prev_hash`/`record_hash` ni verificación de cadena.

### 4.5 `GET /api/intel/feed`

Ingesta el teatro activo (RSS) y devuelve registros + correlaciones. `force=1` solo ignora caché si `INTEL_ALLOW_FORCE=1`.

**200:**

```json
{
  "status": "ok",
  "evidencePolicy": "Cada registro conserva fuente, URL, fecha de publicación y fecha de captura. La calidad mide completitud, no veracidad.",
  "conflict": "iran-israel",
  "records": [{ "...": "IntelRecord" }],
  "correlations": [{ "...": "Correlation" }],
  "deduplicated": 12,
  "persisted": 140,
  "duplicates": 8,
  "failedFeeds": [],
  "degraded": false,
  "collectedAt": "2026-12-04T12:00:00.000Z"
}
```

- `503 { status: 'degraded', error: 'all_feeds_failed', ... }` si todos los feeds fallan y no hay registros.
- `200 { status: 'degraded' }` + `x-intel-degraded: 1` si algunos fallan.
- No inventa `records` desde una fuente caída.

### 4.6 `GET /api/intel/alerts`

Alertas deterministas sobre las últimas 48 h.

```json
{
  "status": "ok",
  "alerts": [
    {
      "ruleId": "RULE-CONFLICT-ACTIVITY-001",
      "trigger": "Airstrike reported in ...",
      "severity": "HIGH",
      "status": "OPEN",
      "evidenceIds": ["..."],
      "sourceIds": ["google-news-rss"],
      "confidence": { "value": null, "basis": "...", "calibrated": false },
      "singleSource": true,
      "timestamp": "...",
      "expiresAt": "...",
      "dedupeKey": "...",
      "note": "..."
    }
  ],
  "rules": [{ "id": "RULE-CONFLICT-ACTIVITY-001", "description": "Actividad de ataque reciente (6 h)" }],
  "evidenceCount": 120,
  "confidencePolicy": "Sin calibración empírica no se muestran porcentajes...",
  "generatedAt": "..."
}
```

### 4.7 `GET /api/intel/graph`

**Query:** `q`, `hours` 1..720 (default 168). No hay `depth` ni `limit` de nodos; los límites son internos (`600` nodos, `2000` aristas).

```json
{
  "nodes": [{ "id": "record:...", "label": "...", "type": "record", "meta": {} }],
  "edges": [{ "id": "edge:...", "source": "record:...", "target": "entity:iran", "type": "MENTIONS", "evidenceIds": ["..."], "ruleId": "GRAPH-ENTITIES-001" }],
  "stats": { "records": 20, "entities": 8, "sources": 3, "edges": 30, "truncated": false },
  "generatedAt": "...",
  "windowHours": 168,
  "query": null,
  "note": "Toda arista deriva de al menos un registro de evidencia. RELATED_TO indica co-ocurrencia, no causalidad."
}
```

### 4.8 `POST /api/intel/analyze`

**Body:**

```json
{
  "question": "¿Qué ocurrió en Tel Aviv?",
  "evidenceIds": ["uuid", "uuid"],
  "agentId": "REPORT-ANALYST"
}
```

- `question` 5..2000; `evidenceIds` 1..12; `agentId` opcional (10 roles).
- `400` JSON inválido o validación.
- `503` si no hay modelo local: `{ status: 'unavailable', reason: 'no_local_model', provider: {...} }`.
- `422` si la salida cita evidencia inexistente: `{ status: 'rejected', reason: 'invented_citations', inventedCitations: [...] }`.
- `200` con `status: 'ok' | 'abstained'` y `audit` (proveedor, modelo, `promptVersion`, `durationMs`, `injectionSuspected`).

**Ejemplo 200:**

```json
{
  "status": "ok",
  "output": {
    "status": "ok",
    "answer": "Dos reportes independientes describen un ataque...",
    "claims": [
      { "text": "Se reportó un ataque en Tel Aviv.", "classification": "SOURCE_CLAIM", "evidenceIds": ["..."] }
    ],
    "limitations": ["Una fuente es estatal y la otra no está verificada."],
    "usedEvidence": ["..."]
  },
  "audit": {
    "providerId": "ollama",
    "modelId": "llama3.1:8b",
    "promptVersion": "intel-analyst-v1",
    "agentId": "REPORT-ANALYST",
    "timestamp": "...",
    "inputRefs": ["..."],
    "evidenceRefs": ["..."],
    "durationMs": 1234,
    "injectionSuspected": [],
    "processingStatus": "COMPLETED"
  }
}
```

> Nota: el `status` superior y el `output.status` coexisten; la UI debe usar el superior para decidir y el `output` para mostrar.

---

## 5. CASOS (IMPLEMENTED)

### 5.1 `GET /api/cases`

**Query:** `limit` 1..200 (default 50).

```json
{
  "cases": [{ "...": "AnalystCase" }],
  "count": 1,
  "persistent": true,
  "warning": null
}
```

Sin `DATA_DIR`: `persistent:false`, `warning` con el texto de pérdida al reiniciar.

### 5.2 `POST /api/cases`

**Body:**

```json
{
  "title": "Ataque a infraestructura energética",
  "question": "¿Qué evidencia corrobora el ataque?",
  "tags": ["energy"],
  "evidenceIds": ["uuid"]
}
```

- `201 { case: AnalystCase, persistent: boolean }`.
- `400 { error: 'validation_failed', fields: [...] }`.
- `revision: 1`, `status: 'OPEN'`.

### 5.3 `GET /api/cases/:id`

- `200 { case }`; `400 { error: 'invalid_id' }`; `404 { error: 'not_found' }`.

### 5.4 `PATCH /api/cases/:id`

**Body (al menos un campo):**

```json
{
  "title": "...",
  "question": "...",
  "status": "MONITORING",
  "tags": ["..."],
  "evidenceIds": ["uuid"],
  "addNote": { "kind": "hypothesis", "text": "..." }
}
```

- `200 { case }` con `revision` incrementada.
- **No acepta `revision` esperada**; no hay `409` (last-write-wins). Es una brecha conocida (TASK-041).
- `evidenceIds` se acumulan (union, máx. 500); notas se acumulan (máx. 200).
- `history` embebido (máx. 50), sin archivo de auditoría separado.

### 5.5 `GET /api/cases/:id/export`

**Query:** `format=markdown|md|json|csv|geojson` (default markdown).

- `200` con `Content-Disposition` y el formato solicitado.
- `409 { error: 'no_evidence' }` si el caso no tiene evidencia resoluble.
- `400 { error: 'invalid_id' }` o formato inválido.
- El informe incluye `verifiedFacts` (procedencia completa, no verdad), `sourceClaims`, contradicciones, limitaciones, timeline, geo context, fuentes y evaluación del analista.
- No hay límite de tamaño explícito (brecha).

---

## 6. SSE (`/api/alerts/stream`)

**Response headers:** `text/event-stream`, `no-cache, no-transform`, `Connection: keep-alive`, `X-Accel-Buffering: no`.

**Frames:**
- Datos cada 15 s: `data: <AlertsResponse>\n\n`.
- Heartbeat cada 20 s: `: heartbeat\n\n`.
- Degradación: `event: degraded\ndata: {"error":"alerts_unavailable"}\n\n`.
- Cierre duro a los 30 min (`MAX_CONNECTION_MS`); el cliente reconecta.
- Cleanup de `pushTimer`, `heartbeatTimer`, `lifetimeTimer` en abort; `send` comprueba `closed`.

**Cliente:** `useAlertFeed` cae a polling si el stream falla.

---

## 7. RATE LIMITS (ACTUAL)

| Ruta | Límite | Ventana |
| :--- | :--- | :--- |
| `/api/telegram` | 20 | 60 s |
| `/api/health` | 10 | 60 s |
| `/api/intel/analyze` | 10 | 60 s |
| `/api/export` | 20 | 60 s |
| `/api/intel/*` | 120 | 60 s |
| `/api/cases/*` | 120 | 60 s |
| `/api/*` | 180 | 60 s |

- Clave: IP de confianza solo si `TRUST_PROXY=1`; si no, `local`.
- `MAX_BUCKETS=5000`; `prune` elimina buckets expirados.
- `429 { error: 'rate_limit_exceeded', retryAfter }` + `Retry-After`, `X-RateLimit-*`.

---

## 8. VERSIONADO Y BRECHAS

- No hay `schema_version` en las respuestas de inteligencia; `/api/export` usa `schemaVersion: 2`.
- Endpoints que **no existen**: `/api/intel/events`, `/api/intel/events/:id`, `/api/intel/fusion`, `/api/ai/*`. Los nombres reales son `records`, `feed`, `alerts`, `graph`, `provenance/:id`, `analyze`.
- `/api/intel/records` no tiene `400` para `kind` inválido ni paginación por cursor.
- `/api/cases` no tiene `DELETE`, `ARCHIVED` ni `409`.
- La forma de error no es uniforme.
- `/api/export` v2 no incluye `observed_at` ni `confidence` por feature; el export de caso sí incluye informe con procedencia.
