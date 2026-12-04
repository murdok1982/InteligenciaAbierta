# SYSTEM ARCHITECTURE & DESIGN SYSTEM BLUEPRINT

- **Project Name:** IRONSIGHT / InteligenciaAbierta (codename IAO-X)
- **Architecture Status:** `DRAFT`
- **Primary Runtime & Stack:** Node.js 22 + Next.js 16.4.6 (App Router, Route Handlers, `proxy.ts`) + React 19.3.1 + TypeScript estricto + Tailwind CSS 3.4 + Leaflet 1.9.4 + Zod 4.6.7 + Vitest 4.1.12; persistencia local-first append-only JSONL bajo `DATA_DIR`, sin base de datos obligatoria.
- **Last Updated By:** `@architect`
- **Snapshot:** 2026-12-04, commit `c53c7d6` + working tree (módulos `intel`, `ai`, `security` y rutas nuevas implementados, sin commit).

---

## 1. TECH STACK & PINNED DEPENDENCIES

| Layer | Technology / Package | Version | Purpose & Architectural Justification |
| :--- | :--- | :--- | :--- |
| **Frontend / UI** | React + Next.js App Router + Tailwind CSS | `19.3.1` / `16.4.6` / `3.4.19` | Dashboard CSR con Leaflet; tokens CSS existentes. |
| **Backend / API** | Next.js Route Handlers (`src/app/api/**/route.ts`) | `16.4.6` | Monolito modular: UI y API en un proceso, despliegue standalone. |
| **Runtime** | Node.js | `22` (`.nvmrc`) | `fetch`, streams, `node:crypto`, filesystem. |
| **Validation** | Zod | `4.6.7` | Entradas, salidas IA y esquemas de casos. |
| **Maps** | Leaflet + react-leaflet | `1.9.4` / `5.0.0` | Render de teatro; **todo HTML de popups/tooltips/divIcons exige `esc()`**. |
| **XML** | `@xmldom/xmldom` | `0.9.12` | Parseo RSS; XML malformado se rechaza. |
| **WebSocket** | `ws` | `8.23.1` | AIS opcional (aisstream.io). |
| **Persistence** | JSONL append-only + `node:fs/promises` | Nativo | Local-first, inspeccionable, sin DB obligatoria. |
| **Testing & QA** | Vitest + `@vitest/coverage-v8` | `4.1.12` | Unit e integración en Node; sin red real. |
| **Lint / Types** | ESLint 9 + `eslint-config-next` + TypeScript 5 estricto | `9` / `16.4.6` / `^5` | Gate de CI. |
| **AI (opcional)** | Ollama / OpenAI-compatible local | API nativa | IA local opt-in, sin SDK, sin nube por defecto. |

**Regla:** no se añaden dependencias runtime para el núcleo. Toda nueva dependencia requiere ADR y justificación de superficie de ataque.

---

## 2. DIRECTORY & MODULE TOPOLOGY

> **Regla para `@builder`:** prohibido crear archivos fuera de esta estructura sin actualizar este árbol y `TASKS.md`.

```text
src/
├── app/
│   ├── page.tsx                     # Dashboard actual
│   ├── replay/page.tsx              # Replay JSONL
│   ├── intelligence/page.tsx        # Workbench implementado (pestañas)
│   ├── layout.tsx                   # Metadata, fuente Google (a autoalojar), provider
│   ├── globals.css                  # Tokens y utilidades visuales
│   └── api/
│       ├── acled/ alerts/ alerts/stream/ conflicts/ crypto/ drones/
│       ├── earthquakes/ export/ fires/ flights/ gdelt/ health/ history/
│       ├── markets/ news/ notams/ oil/ polymarket/ regional-alerts/
│       ├── ships/ strikes/ telegram/          # 22 handlers legacy
│       ├── intel/
│       │   ├── status/route.ts       # Capacidades + persistencia + IA
│       │   ├── sources/route.ts      # Registry + salud
│       │   ├── records/route.ts      # Consulta de evidencia
│       │   ├── feed/route.ts         # Ingesta + fusión del teatro
│       │   ├── alerts/route.ts       # Reglas deterministas
│       │   ├── graph/route.ts        # Proyección de grafo
│       │   ├── provenance/[id]/route.ts # Registro + procedencia
│       │   └── analyze/route.ts      # IA local con citas/abstención
│       └── cases/
│           ├── route.ts              # GET/POST
│           └── [id]/
│               ├── route.ts          # GET/PATCH
│               └── export/route.ts   # markdown/json/csv/geojson
├── components/
│   ├── map/ConflictMap.tsx           # Sumideros Leaflet
│   ├── map/strike-position.ts        # Referencia de lugar, sin jitter
│   ├── panels/*                      # Paneles del dashboard
│   ├── ui/*                          # PENDIENTE: primitivas/Skeleton/Empty/Error
│   └── intel/*                       # Workbench: Overview/Fusion/Sources/Graph/Cases/AI
├── lib/
│   ├── intel/
│   │   ├── types.ts                  # IntelRecord, Provenance, Geo, Correlation…
│   │   ├── source-registry.ts        # Contratos de fuentes + hosts
│   │   ├── normalize.ts              # Artículo -> IntelRecord + quality/entities
│   │   ├── store.ts                  # JSONL append-only + dedupe + memoria
│   │   ├── collect.ts                # Descubrimiento/fetch/ingesta
│   │   ├── fusion.ts                 # Dedupe semántico + correlaciones
│   │   ├── graph.ts                  # Nodos/aristas con evidencia
│   │   ├── alerts-rules.ts           # Reglas deterministas
│   │   ├── cases.ts                  # Casos + snapshots JSONL
│   │   ├── case-schema.ts            # Zod de casos
│   │   └── report.ts                 # Informe markdown/json/csv/geojson
│   ├── ai/
│   │   ├── types.ts                  # Interfaz LLM
│   │   ├── provider.ts               # Ollama + OpenAI-compatible local
│   │   ├── prompt-guard.ts           # Delimitadores + validación de citas
│   │   ├── agents.ts                 # 10 roles declarativos
│   │   ├── orchestrator.ts           # Evidencia -> salida -> auditoría
│   │   └── audit-log.ts              # ai-audit-YYYYMM.jsonl (hash de pregunta)
│   ├── security/
│   │   └── upstream-policy.ts        # Allowlist + bloqueo IP privadas
│   ├── escapeHtml.ts                 # esc()
│   ├── telegramText.ts               # extractor de texto plano
│   ├── fetcher.ts                    # timeout + maxBytes + XML estricto
│   ├── upstream.ts                   # breaker + stale + allowlist
│   ├── schemas.ts                    # Zod de upstream
│   ├── history.ts                    # JSONL legado 7 días
│   ├── conflicts/                    # 3 teatros
│   └── hooks.ts                      # polling/SSE
├── proxy.ts                          # CSP nonce + headers + rate limit
└── types/index.ts                    # Tipos UI existentes
tests/
├── intel.test.ts                     # normalize/fusión/grafo/alertas/reporte
├── store.test.ts                     # store JSONL + casos
├── ai-guard.test.ts                  # prompt injection + citas
├── security-headers.test.ts          # CSP + rate limit + CSRF
├── security-policy.test.ts           # allowlist/SSRF
├── escape.test.ts                    # esc + XML + size cap
└── legacy: cache/classify/conflicts/fetcher/hebrew/history/schemas
```

**Fronteras:**
- `src/lib/intel/**` y `src/lib/ai/**` son TypeScript puro, sin React ni APIs de navegador.
- Las rutas validan, llaman a `lib`, serializan y mapean errores; no contienen reglas de dominio.
- `source-registry.ts` y `upstream-policy.ts` son la única fuente de hosts; ningún módulo debe hardcodear una URL externa.
- `ConflictMap.tsx` es el único componente con HTML Leaflet; debe reutilizar `esc()` y `strike-position.ts`.

---

## 3. DATA LAYER & SCHEMA CONTRACTS

> Modelo completo, invariantes y brechas en `.factory/DATA_MODEL.md`. Aquí se resume lo que el código implementa.

### 3.1 Persistencia real

```text
DATA_DIR/
├── intel-YYYYMMDD.jsonl      # evidencia: { storedAt, record: IntelRecord }
├── cases-YYYY-MM.jsonl       # casos: { storedAt, case: AnalystCase }
└── ai-audit-YYYYMM.jsonl            # auditoría IA: questionHash, estado, outputHash
```

- **Append-only**, escritura serializada por archivo con `appendFile`.
- **Dedupe** por `record.contentHash` (`seenHashes`), no por ID.
- **Sin hash chain** ni verificación de integridad (brecha conocida).
- Sin `DATA_DIR`: memoria acotada (5 000 registros, 500 casos) y `persistent:false`.
- Retención de evidencia: 30 días; poda oportunista cada hora.
- Línea corrupta: se ignora al leer; no se repara ni se falla el store completo.

### Entity: `IntelRecord` (canónico)

| Field | Type | Constraints | Security / Notes |
| :--- | :--- | :--- | :--- |
| `id` | UUID | `randomUUID()` | No derivado de texto. |
| `kind` | enum | `document/article/event/claim` | — |
| `sourceId` | string | registry | Debe existir. |
| `sourceUrl` | URL \| null | — | Puede ser null. |
| `publishedAt` | ISO \| null | futuro > 5 min → null | No se inventa. |
| `firstSeenAt` / `lastSeenAt` / `ingestedAt` | ISO | UTC | Distintos de `publishedAt`. |
| `title` | string(1..500) | plano | Se escapa en render. |
| `summary` | string \| null | <= 8 000 | Plano. |
| `contentHash` | sha256 | dedupe | No es hash de integridad. |
| `provenance` | object | obligatorio | Fuente, URL, licencia, atribución, método. |
| `classification` | enum | `UNCLASSIFIED/PUBLIC/SENSITIVE_AGGREGATED` | — |
| `processingStatus` | enum | `RAW/NORMALIZED/ENRICHED/QUARANTINED/FAILED` | — |
| `claimClass` | enum | `OBSERVED_FACT/SOURCE_CLAIM/ANALYST_ASSESSMENT/AI_HYPOTHESIS/UNVERIFIED/CONTRADICTED` | IA nunca se mezcla con hechos. |
| `quality` | object | `completeness-v1` 0..100 | Completitud, no verdad. |
| `confidence` | object | `value:null` | No calibrada; no se muestran %. |
| `entities` | array | regex | `organization/person/location/country/topic/unknown`. |
| `topics` | string[] | regex | — |
| `geo` | object \| null | referencia | `place`, `precisionKm`, `aggregation`. |
| `relations` | array | `SUPPORTS/CONTRADICTS/RELATED_TO` | — |

### Entity: `AnalystCase`

| Field | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | UUID | path validado | — |
| `title` | string(3..200) | Zod | — |
| `question` | string(5..2000) | Zod | — |
| `status` | enum | `OPEN/MONITORING/CLOSED` | — |
| `tags` | string[] | <= 20 | — |
| `evidenceIds` | UUID[] | <= 100 crear, 500 acumulado | Se resuelven contra el store. |
| `notes` | array | <= 200 | `note/hypothesis/assessment`. |
| `revision` | integer | incrementa | **No se exige en PATCH** (last-write-wins). |
| `history` | array | <= 50 | Embebido; no hay archivo de auditoría separado. |

### 3.2 Migración a PostgreSQL/PostGIS/pgvector

Documentada, **no implementada**. Tablas objetivo: `intel_records`, `intel_provenance`, `cases`, `case_notes`, `case_evidence`; `geo geography(Point,4326)`; `pgvector` solo si se aprueba RAG. Se conservan `id`, `contentHash` y `provenance`. No hay `record_hash` que conservar.

---

## 4. API & SERVER CONTRACTS

> Detalle completo en `.factory/API_CONTRACTS.md`.

| Method | Endpoint | Auth / Role | Input | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| GET | `/api/intel/status` | analyst | — | `200` capacidades | — |
| GET | `/api/intel/sources` | analyst | — | `200 { summary, sources }` | — |
| GET | `/api/intel/records` | analyst | `q,kind,sourceId,hours,limit` | `200 { records, count }` | 200 silencioso ante kind inválido |
| GET | `/api/intel/feed` | analyst | `conflict,force` | `200 { records, correlations }` | `503` si todos fallan |
| GET | `/api/intel/alerts` | analyst | — | `200 { alerts, rules }` | — |
| GET | `/api/intel/graph` | analyst | `q,hours` | `200 { nodes, edges, stats }` | — |
| GET | `/api/intel/provenance/:id` | analyst | UUID | `200 { record, provenance, integrity }` | `400, 404` |
| POST | `/api/intel/analyze` | analyst (opt-in) | `AnalyzeSchema` | `200 ok/abstained` | `400, 422, 503` |
| GET/POST | `/api/cases` | analyst | `CaseCreateSchema` | `200/201` | `400` |
| GET/PATCH | `/api/cases/:id` | analyst | `CaseUpdateSchema` | `200` | `400, 404` |
| GET | `/api/cases/:id/export` | analyst | `format` | `200 md/json/csv/geojson` | `400, 404, 409` |
| GET | `/api/export` | analyst | `conflict,format` | `200 geojson/json` | `400` |
| GET | `/api/health` | analyst | — | `200` | — |
| GET | `/api/alerts/stream` | analyst | `conflict` | SSE | — |

**Reglas transversales:**
- `proxy.ts` aplica CSP/headers y rate limit a todas las rutas; también rechaza escrituras cross-origin (`403`).
- Los handlers declaran `runtime = 'nodejs'` cuando usan filesystem/IA.
- No hay envelope único todavía; los códigos se están unificando en Fase 8.
- No existen `/api/intel/events`, `/api/intel/fusion` ni `/api/ai/*`; los nombres reales son `records`, `feed`, `alerts`, `graph`, `provenance/:id`, `analyze`.

---

## 5. UI DESIGN SYSTEM (`@ui-artisan` CONTRACT)

- **Aesthetic Personality:** consola OSINT de sala de crisis: densa, azul-acero, acentos cian para “live”, ámbar para advertencia, rojo para peligro, púrpura exclusivo para IA/derivados.
- **Color Tokens (globals.css existentes + nuevos):**
  - `--bg-canvas: #0a0e17` (`--bg-primary`) | `--bg-surface: #1a1f2e` (`--bg-panel`) | `--bg-elevated: #141924` (`--bg-panel-header`)
  - `--border-subtle: #1e3a5f` | `--border-strong: #2a4a73` (nuevo) | `--border-glow: #00d4ff`
  - `--text-primary: #e2e8f0` | `--text-secondary: #94a3b8` | `--text-muted: #64748b` (nuevo)
  - `--accent-primary: #00d4ff` | `--accent-foreground: #0a0e17`
  - `--status-success: #00ff88` | `--status-warning: #ffaa00` | `--status-danger: #ff3366` | `--status-info: #00aaff`
  - `--ai-accent: #aa66ff` (solo IA/derivados)
- **Typography & Rhythm:** JetBrains Mono (fallback `'Fira Code', 'Cascadia Code', ui-monospace, monospace`); escala 4 px; radios `--radius-sm: 4px`, `--radius-md: 8px`, `--radius-lg: 12px`; cuerpo 12–13 px, títulos 11 px uppercase.
- **Mandatory Component Standards:**
  - Todo panel asíncrono: `<IntelSkeleton />`, `<IntelEmpty />`, `<IntelError onRetry />`.
  - Todo dato derivado lleva badge `DERIVED`/`AI` y enlace a evidencia.
  - Formularios con validación inline, `aria-invalid`, submit `aria-busy`.
  - `focus-visible` cian de 2 px y nombre accesible.
- **Responsive:** 12 columnas en 1440, 6 en 768, 1 en 375; mapa mínimo 320 px; sin scroll horizontal.
- **Prohibiciones:** `dangerouslySetInnerHTML`; HTML Leaflet sin `esc()`; colores fuera de tokens (salvo capas existentes en migración).

---

## 6. SECURITY & INFRASTRUCTURE HARDENING

- **Modelo de confianza:** instancia local de un operador; sin auth de aplicación. Exposición en red exige reverse proxy TLS + auth.
- **XSS:** `esc()` en todo texto externo de `bindPopup`/`bindTooltip`/`divIcon.html`; `telegramText.ts` devuelve texto plano; sin `dangerouslySetInnerHTML`; CSP como defensa en profundidad.
- **CSP actual (`proxy.ts`):**
  ```text
  default-src 'self';
  script-src 'self' 'nonce-<N>' 'strict-dynamic' (dev: + unsafe-eval/inline);
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com data:;
  img-src 'self' data: blob: https:;
  connect-src 'self';
  worker-src 'self' blob:;
  frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self';
  frame-ancestors 'none'; upgrade-insecure-requests (prod).
  ```
  `style-src` y `img-src https:` son concesiones documentadas; `script-src` no incluye `unsafe-inline`/`unsafe-eval` en producción.
- **Cabeceras:** `nosniff`, `DENY`, `strict-origin-when-cross-origin`, `Permissions-Policy`, COOP/CORP, `X-DNS-Prefetch-Control: off`, `poweredByHeader:false`; HSTS solo en producción y host no loopback.
- **CSRF:** `proxy.ts` rechaza métodos no seguros con `Origin` distinto de `Host` (`403`), aunque no hay cookies.
- **Rate limit:** buckets por IP de confianza + regla; `TRUST_PROXY` obligatorio para aceptar XFF; `MAX_BUCKETS=5000`; límites §7 de API_CONTRACTS; `Retry-After`.
- **SSRF:** `upstream-policy.ts` allowlist de hosts, solo HTTPS/443, sin credenciales, bloqueo de loopback/privadas/metadata, redirect final revalidado; `upstream.ts` aplica `assertUpstreamUrl`.
- **Size cap:** `readTextWithLimit` (8 MiB default; 64 MiB FIRMS; 2 MiB Telegram; 2 MiB cache); `Content-Length` + stream + abort.
- **Degradación:** varias rutas ya devuelven `503`; quedan `fires`, `earthquakes`, `gdelt` con 200 vacío (TASK-016).
- **Errores:** se está migrando a envelope; hoy conviven formas. No hay stack traces al cliente en las rutas nuevas.
- **Secretos:** claves opcionales en entorno; `.env*` ignorado; nunca en `/api/health` ni `/api/intel/status`.
- **AI:** proveedor local (loopback por defecto), salida validada, citas verificadas, abstención, sin tools, auditoría con hash de pregunta.

---

## 7. ARCHITECTURAL DECISION RECORDS (ADR) & CIRCUIT BREAKER LOG

> ADR completos en `.factory/ADR/`.

- **ADR-001 — Monolito modular Next.js local-first, sin nuevas dependencias runtime.** Un proceso Node 22; UI+API; JSONL; sin DB obligatoria. Consecuencia: sin escala horizontal.
- **ADR-002 — Persistencia append-only JSONL y migración documentada a PostgreSQL/PostGIS/pgvector.** Sin DB; dedupe por `contentHash`; hash chain **no implementado** (brecha). Consecuencia: integridad depende de permisos/backups.
- **ADR-003 — `IntelRecord` canónico con provenance obligatoria, tiempos distintos y geometría honesta.** Consecuencia: se rechaza/omite lo que no cumple; menos cobertura.
- **ADR-004 — Fusión y grafo deterministas, sin ML en la ruta crítica.** Dedupe semántico, correlaciones, confianza no calibrada; sin causalidad. Consecuencia: menos sofisticación, más explicabilidad.
- **ADR-005 — IA local opt-in con citas, abstención y sin acciones.** Ollama/OpenAI-compatible local; validación de citas; auditoría. Consecuencia: requiere modelo/hardware.
- **ADR-006 — Escape Leaflet, allowlist upstream, CSP con nonce y proxy de confianza.** Cierra SSRF/XSS/headers; `style-src` concesión. Consecuencia: mantener registry y proxy.

### 7.1 Circuit Breaker Log

| Task ID | Attempt | Failure Symptom / Stack Trace Summary | Root Cause & Architectural Fix (`@architect`) |
| :--- | :--- | :--- | :--- |
| — | — | Sin bloqueos 3/3 registrados. | — |

---

## 8. RUNTIME DATA FLOW

```text
Upstream (RSS / Telegram / ADS-B / AIS / FIRMS / USGS / GDELT / ACLED / FAA / Yahoo / CoinGecko / Polymarket)
        │
        ▼
[upstream-policy] allowlist + IP privadas + HTTPS
        │
        ▼
[upstream.ts] timeout + breaker + stale + size cap
        │
        ▼
[collect.ts] descubre feeds del teatro → [normalize.ts] IntelRecord
        │
        ├─► [store.ts] JSONL append-only + dedupe contentHash
        ├─► [fusion.ts] dedupe semántico + correlaciones
        ├─► [graph.ts] nodos/aristas con evidencia
        └─► [alerts-rules.ts] severidad/estado determinista
        │
        ▼
/api/intel/{feed,records,alerts,graph,status,sources}
        │
        ├─► /api/cases (snapshots + history)
        └─► /api/intel/analyze (opt-in) → Ollama local → validación → ai-audit-YYYYMM.jsonl
        │
        ▼
Dashboard (/) · Replay (/replay) · Workbench (/intelligence, implementado; verificación UI pendiente)
```

**Separación verdad/derivado:** solo `IntelRecord` se persiste como evidencia. `Correlation`, `KnowledgeGraph`, `AlertRuleResult` y `AIOutput` son derivados con referencias a `record.id`.

---

## 9. OBSERVABILITY, PERFORMANCE & TESTING

- **Health:** `/api/health` (fuentes/breakers), `/api/intel/status` (store/IA/casos), `/api/intel/sources` (registry).
- **Logs:** `console.error` en servidor; no hay logger estructurado todavía. `ai-audit-YYYYMM.jsonl` para IA.
- **Presupuestos:** API local p95 < 300 ms; upstream p95 < 3 s; memoria < 512 MiB; store append < 5 ms/registro.
- **Testing:** Vitest; 128 tests / 21 archivos (legacy + intel/store/AI/security). Cobertura de `lib/intel`/`lib/ai` aún no medida; gate en TASK-006.
- **Build:** `output: "standalone"`; CI lint/typecheck/test/build.

---

## 10. CURRENT STATE VS TARGET (DRIFT CONTROL)

| Área | Estado real 2026-12-04 | Objetivo | Tarea |
| :--- | :--- | :--- | :--- |
| XSS Leaflet | `esc()` wired + test de `esc`/parser; falta test de sumideros | Cobertura total + test estático | TASK-010 |
| CSP/headers | Implementado en `proxy.ts` + test | Verificación en runtime/build | TASK-012 |
| Rate limit | Implementado, XFF solo con `TRUST_PROXY`, memoria acotada 5000 + test | Ajustar límites/observabilidad | TASK-013 |
| SSRF/allowlist | `upstream-policy` + `assertUpstreamUrl` + test | Cubrir redirects y errores de ruta | TASK-014 |
| Size cap | `readTextWithLimit` + test | Unificar límites y códigos | TASK-014 |
| Export | `schemaVersion:2`, límite 10k, base interna fija; sin `observed_at`/`confidence` | Composición interna sin self-fetch + completar metadata | TASK-015, TASK-048 |
| Degradación | ships/flights/polymarket/notams/drones/acled 503; fires/earthquakes/gdelt 200 vacío | 503/stale uniforme | TASK-016 |
| SSE | Cleanup + heartbeat + 30 min | Test de ciclo de vida | TASK-017 |
| Telegram/AIS | Límites/backoff implementados | Tests dedicados | TASK-018/019 |
| Modelo canónico | `IntelRecord` + provenance + quality + confidence | Test de validación Zod explícito | TASK-021 |
| Store | JSONL append-only + dedupe; **sin hash chain** | Integridad/verificación | TASK-024/025 |
| APIs intel | `/records`, `/provenance/:id`, `/feed`, `/alerts`, `/graph`, `/status`, `/sources` | Contratos/envelope/paginación | TASK-026/027/030/032 |
| Fusión/grafo | Implementados y testeados | API de fusión dedicada si se requiere | TASK-029/031 |
| IA | Provider/orchestrator/guard/audit + UI AI implementados; tests unitarios | Verificación UI/E2E | TASK-037/038/039 |
| Casos | Store/API/export implementados + test | Concurrencia/auditoría separada | TASK-041/042 |
| Workbench | `/intelligence` + pestañas implementadas; verificación UI pendiente | Auditoría visual/estados | TASK-044..049 |
| Integridad | Sin hash chain | Decidir si se implementa | ADR-002/TASK-025 |
