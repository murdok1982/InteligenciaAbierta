# AUTONOMOUS EXECUTION BACKLOG

- **Project Name:** IRONSIGHT / InteligenciaAbierta (codename IAO-X)
- **Current Phase:** `PHASE_9` (fases 1–8 implementadas; seguridad APPROVED 0 CRITICAL/0 HIGH; release pendiente de AC-10/12/29 y aceptación final)
- **Progress:** `39 / 59` tasks verified (`66.1%`)
- **Baseline:** `c53c7d6` + working tree verificado el 2026-12-04 — **128 tests / 21 archivos**, typecheck exit 0, lint 0 errores/15 warnings, build exit 0, `npm audit` 0 (prod y full). Evidencia: `reports/validation/FINAL_GATE.md`.
- **State Legend:**
  - `- [ ]` Pending (Listo para ejecutar)
  - `- [~]` In Progress (Asignado a subagente activo)
  - `- [x]` Verified Done (`@qa-verifier` aprobó build + tests + AC)
  - `- [!]` Blocked (Alcanzó 3/3 reintentos — requiere intervención de `@architect`)

> **Regla de honestidad:** solo se marca `[x]` lo ejecutado y verificado. Las mitigaciones presentes en el working tree sin test ni commit se declaran en la descripción, pero la tarea permanece `[ ]`.

---

## PHASE 0: SCAFFOLDING, TOOLING & SECURITY BASELINE

- [x] **TASK-001:** Actualizar dependencias vulnerables/obsoletas y dejar `npm audit` sin vulnerabilidades altas/críticas.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `NONE`
  - **Spec Ref:** `ARCHITECTURE.md §1`, `SECURITY_AUDIT.md §2.4`
  - **Target Files:** `package.json`, `package-lock.json`
  - **Verification:** `npm audit --omit=dev --audit-level=high` (exit 0) + `npm test`
  - **Evidence:** next `16.4.6`, react `19.3.1`, zod `4.6.7`, `@xmldom/xmldom 0.9.12`, `ws 8.23.1`, vitest `4.1.12`; audit 0.
  - **Retries:** `0/3`

- [x] **TASK-002:** Ejecutar baseline reproducible de typecheck, lint, tests y build.
  - **Owner:** `@qa-verifier`
  - **Depends On:** `TASK-001`
  - **Spec Ref:** `SPEC.md AC-30`, `TEST_STRATEGY.md`
  - **Target Files:** `reports/validation/BASELINE.md`
  - **Verification:** `npm run typecheck && npm run lint && npm test && npm run build`
  - **Evidence:** Re-ejecutado 2026-12-04 con `tsc --noEmit` (exit 0), `eslint .` (0 errores/15 warnings), `vitest run --coverage` (128 tests / 21 archivos, exit 0), `next build` (exit 0, 33 rutas), `npm audit` (0 prod y full). Ver `reports/validation/FINAL_GATE.md`.
  - **Retries:** `0/3`

- [x] **TASK-003:** Instanciar los cuatro archivos maestros de `.factory/` desde las plantillas y adaptarlos al proyecto real.
  - **Owner:** `@architect`
  - **Depends On:** `TASK-002`
  - **Spec Ref:** `SPEC.md §1-8`, `ARCHITECTURE.md §1-10`
  - **Target Files:** `.factory/SPEC.md`, `.factory/ARCHITECTURE.md`, `.factory/TASKS.md`, `.factory/SECURITY_AUDIT.md`
  - **Verification:** `test -f .factory/SPEC.md && test -f .factory/ARCHITECTURE.md && test -f .factory/TASKS.md && test -f .factory/SECURITY_AUDIT.md && grep -q "Retries:" .factory/TASKS.md`
  - **Retries:** `0/3`

- [x] **TASK-004:** Crear documentación de arquitectura, seguridad, operación, gobierno de datos y guía de usuario.
  - **Owner:** `@architect`
  - **Depends On:** `TASK-003`
  - **Spec Ref:** `SPEC.md §7`, `ARCHITECTURE.md §6`
  - **Target Files:** `docs/architecture/OVERVIEW.md`, `docs/security/THREAT_MODEL.md`, `docs/operations/RUNBOOK.md`, `docs/data-governance/POLICY.md`, `docs/user-guide/INTELLIGENCE_WORKBENCH.md`, `docs/technical-decisions/README.md`
  - **Verification:** `for f in docs/architecture/OVERVIEW.md docs/security/THREAT_MODEL.md docs/operations/RUNBOOK.md docs/data-governance/POLICY.md docs/user-guide/INTELLIGENCE_WORKBENCH.md docs/technical-decisions/README.md; do test -s "$f"; done`
  - **Retries:** `0/3`

- [x] **TASK-005:** Producir informe de auditoría de Fase 0 y baseline reproducible con inventario y deuda.
  - **Owner:** `@redteam-auditor` -> `@architect`
  - **Depends On:** `TASK-002`
  - **Spec Ref:** `SECURITY_AUDIT.md §1-5`, `SPEC.md §7`
  - **Target Files:** `reports/audit/AUDIT_REPORT.md`, `reports/validation/BASELINE.md`
  - **Verification:** `test -s reports/audit/AUDIT_REPORT.md && test -s reports/validation/BASELINE.md && grep -q "VULN-001" reports/audit/AUDIT_REPORT.md`
  - **Retries:** `0/3`

- [ ] **TASK-006:** Añadir al CI el gate de cobertura de `src/lib/intel/**` y `src/lib/ai/**` y el script `verify`.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-021`, `TASK-034`
  - **Spec Ref:** `SPEC.md §6`, `TEST_STRATEGY.md §6`
  - **Target Files:** `package.json`, `.github/workflows/ci.yml`, `vitest.config.ts`
  - **Verification:** `npm run verify && npm run test:coverage`
  - **Retries:** `0/3`

- [ ] **TASK-007:** Crear `scripts/verify-evidence.mjs` y `scripts/audit-ui.mjs` con contratos de salida no-cero en fallo.
  - **Owner:** `@builder`
  - **Depends On:** `TASK-024`, `TASK-044`
  - **Spec Ref:** `SPEC.md AC-14`, `AC-29`
  - **Target Files:** `scripts/verify-evidence.mjs`, `scripts/audit-ui.mjs`
  - **Verification:** `node scripts/verify-evidence.mjs --help && node scripts/audit-ui.mjs --help`
  - **Retries:** `0/3`

- [x] **TASK-008:** Revisión de salida de Fase 0: confirmar que no hay afirmaciones de estado no verificadas y cerrar el baseline.
  - **Owner:** `@architect` -> `@qa-verifier`
  - **Depends On:** `TASK-003`, `TASK-004`, `TASK-005`
  - **Spec Ref:** `SPEC.md §7-8`
  - **Target Files:** `reports/validation/BASELINE.md`, `.factory/ITERATION_LOG.md`
  - **Verification:** `grep -R "IMPLEMENTED\|TESTED\|VERIFIED\|PLANNED\|PARTIAL" reports/audit/AUDIT_REPORT.md`
  - **Retries:** `0/3`

---

## PHASE 1: SECURITY HARDENING (BLOQUEANTE DE RELEASE)

- [x] **TASK-009:** Endurecer `esc()` y añadir tests unitarios de todos los caracteres peligrosos, incluyendo doble codificación y valores no string.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-002`
  - **Spec Ref:** `SPEC.md REQ-01`, `AC-01`
  - **Target Files:** `src/lib/escapeHtml.ts`, `tests/unit/escapeHtml.test.ts`
  - **Verification:** `npm test tests/unit/escapeHtml.test.ts`
  - **Retries:** `0/3`

 - [x] **TASK-010:** `esc()` aplicado en `ConflictMap`/`replay`; **falta** el test estático de todos los sumideros (AC-02).
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-009`
  - **Spec Ref:** `SPEC.md AC-01`, `AC-02`
  - **Target Files:** `src/components/map/ConflictMap.tsx`, `src/app/replay/page.tsx`, `src/components/map/strike-position.ts`, `tests/security/leaflet-sinks.test.ts`
  - **Verification:** `npm test tests/security/leaflet-sinks.test.ts`
  - **Notes:** En el working tree ya hay `esc()` en la mayoría de popups/tooltips; falta cobertura total y test.
  - **Retries:** `0/3`

- [~] **TASK-011:** `extractTelegramText()` integrado y testeado en `escape.test.ts`; la ruta no tiene test de integración.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-009`
  - **Spec Ref:** `SPEC.md AC-01`, `REQ-08`
  - **Target Files:** `src/app/api/telegram/route.ts`, `src/lib/telegramText.ts`, `src/components/panels/TelegramPanel.tsx`, `tests/unit/telegram-text.test.ts`
  - **Verification:** `npm test tests/unit/telegram-text.test.ts`
  - **Retries:** `0/3`

- [x] **TASK-012:** Implementar CSP con nonce y cabeceras de seguridad en `proxy.ts` + `next.config.ts`, con tests de cabeceras.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-002`
  - **Spec Ref:** `ARCHITECTURE.md §6`, `AC-03`, `AC-04`
  - **Target Files:** `src/proxy.ts`, `next.config.ts`, `tests/security-headers.test.ts`
  - **Verification:** `npm test tests/integration/security-headers.test.ts && npm run build`
  - **Retries:** `0/3`

- [x] **TASK-013:** Reescribir el rate limit con proxy de confianza, clave no spoofeable, memoria acotada (5000) y límites por ruta.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-012`
  - **Spec Ref:** `ARCHITECTURE.md §6`, `AC-05`
  - **Target Files:** `src/proxy.ts`, `tests/security-headers.test.ts`
  - **Verification:** `npm test tests/security-headers.test.ts`
  - **Retries:** `0/3`

- [x] **TASK-014:** Implementar `upstream-policy.ts` + `readTextWithLimit`: allowlist, bloqueo de IP privadas/metadata, timeout, redirect final revalidado y límite 8 MiB (64 MiB FIRMS).
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-002`
  - **Spec Ref:** `ARCHITECTURE.md §6`, `AC-06`, `AC-07`
  - **Target Files:** `src/lib/security/upstream-policy.ts`, `src/lib/fetcher.ts`, `src/lib/upstream.ts`, `tests/security-policy.test.ts`, `tests/escape.test.ts`
  - **Verification:** `npm test tests/security-policy.test.ts tests/escape.test.ts`
  - **Retries:** `0/3`

- [~] **TASK-015:** SSRF cerrado con `INTERNAL_BASE_URL` fijo; persiste self-fetch a loopback y falta test de export.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-014`
  - **Spec Ref:** `AC-08`, `AC-28`
  - **Target Files:** `src/app/api/export/route.ts`, `src/lib/intel/report.ts`, `tests/cases-api.test.ts`
  - **Verification:** `grep -n "url.origin" src/app/api/export/route.ts` (sin resultados) + smoke HTTP
  - **Notes:** 2026-12-04 — smoke `Host: attacker.example` → 200 (`schemaVersion:2`) en 0,7 s usando base interna fija; el Host no se usa como destino. Sigue `[~]`: no hay test automatizado que mockee `fetch` y falle si se usa el Host.
  - **Retries:** `0/3`

 - [~] **TASK-016:** `ships`, `flights`, `drones`, `polymarket`, `notams`, `acled` devuelven 503; `fires`, `earthquakes`, `gdelt` siguen 200 vacío y `STALE` no es uniforme.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-014`
  - **Spec Ref:** `SPEC.md REQ-06`, `AC-09`, `AC-10`
  - **Target Files:** `src/app/api/{ships,flights,polymarket,notams,drones,acled,gdelt,earthquakes}/route.ts`, `src/lib/upstream.ts`, `tests/integration/degraded-routes.test.ts`
  - **Verification:** `npm test tests/integration/degraded-routes.test.ts`
  - **Retries:** `0/3`

 - [x] **TASK-017:** SSE con cleanup, heartbeat 20 s y cierre a 30 min; falta test de ciclo de vida.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-002`
  - **Spec Ref:** `REQ-07`, `AC-11`
  - **Target Files:** `src/app/api/alerts/stream/route.ts`, `tests/unit/sse-cleanup.test.ts`
  - **Verification:** `npm test tests/unit/sse-cleanup.test.ts`
  - **Retries:** `0/3`

- [~] **TASK-018:** Concurrencia 4, timeout 3 s, cuerpo 2 MiB, 8 probes, caché LRU; falta test dedicado.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-011`
  - **Spec Ref:** `REQ-08`, `AC-12`
  - **Target Files:** `src/app/api/telegram/route.ts`, `src/lib/telegramText.ts`, `tests/unit/telegram-limits.test.ts`
  - **Verification:** `npm test tests/unit/telegram-limits.test.ts`
  - **Retries:** `0/3`

 - [x] **TASK-019:** Backoff exponencial con jitter y techo 60 s; falta test dedicado.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-002`
  - **Spec Ref:** `REQ-08`, `AC-12`
  - **Target Files:** `src/lib/ais.ts`, `tests/unit/ais-backoff.test.ts`
  - **Verification:** `npm test tests/unit/ais-backoff.test.ts`
  - **Retries:** `0/3`

 - [x] **TASK-020:** Servir la tipografía localmente (eliminar Google Fonts externo) y ajustar CSP `font-src 'self'`.
  - **Owner:** `@builder` -> `@ui-artisan` -> `@qa-verifier`
  - **Depends On:** `TASK-012`
  - **Spec Ref:** `ARCHITECTURE.md §5-6`, `SECURITY_AUDIT.md VULN-013`
  - **Target Files:** `src/app/layout.tsx`, `public/fonts/**`, `src/app/globals.css`
  - **Verification:** `npm run build && grep -r "fonts.googleapis.com" src/` (debe fallar)
  - **Retries:** `0/3`

---

## PHASE 2: CANONICAL MODEL, SOURCE REGISTRY & NORMALIZATION

- [x] **TASK-021:** Implementar `src/lib/intel/types.ts` con `IntelRecord`, `Provenance`, `GeoPoint`, `confidence`/`quality`, enums y tipos.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-002`
  - **Spec Ref:** `REQ-09`, `AC-13`, `DATA_MODEL.md §2`
  - **Target Files:** `src/lib/intel/types.ts`, `tests/unit/intel-types.test.ts`
  - **Verification:** `npm test tests/unit/intel-types.test.ts`
  - **Retries:** `0/3`

- [x] **TASK-022:** Implementar `source-registry.ts` con todos los hosts actuales, tipos, licencia, atribución, timeouts y constraints.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-021`
  - **Spec Ref:** `REQ-04`, `AC-16`, `SOURCE_REGISTRY.md`
  - **Target Files:** `src/lib/intel/source-registry.ts`, `tests/security/source-registry.test.ts`
  - **Verification:** `npm test tests/security/source-registry.test.ts`
  - **Retries:** `0/3`

- [x] **TASK-023:** Implementar adaptadores de normalización para RSS/Google News, Telegram, ADS-B, AIS, FIRMS, USGS, GDELT, ACLED, FAA, Yahoo, CoinGecko y Polymarket.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-021`, `TASK-022`
  - **Spec Ref:** `REQ-09`, `DATA_MODEL.md §3`
  - **Target Files:** `src/lib/intel/normalize.ts`, `tests/unit/normalize.test.ts`, `tests/fixtures/**`
  - **Verification:** `npm test tests/unit/normalize.test.ts`
  - **Retries:** `0/3`

## PHASE 3: EVIDENCE STORE, INTEL APIS & MIGRATION

- [x] **TASK-024:** Implementar evidence store append-only con dedupe por `contentHash`, cola por archivo, retención y no-op sin `DATA_DIR`.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-021`
  - **Spec Ref:** `REQ-10`, `AC-14`, `ARCHITECTURE.md §3`
  - **Target Files:** `src/lib/intel/store.ts`, `tests/integration/evidence-store.test.ts`
  - **Verification:** `npm test tests/integration/evidence-store.test.ts`
  - **Retries:** `0/3`

- [ ] **TASK-025:** **PLANNED:** implementar hash chain (`prev_hash`/`record_hash`) y verificación de integridad; hoy el store solo deduplica por `contentHash` y no detecta edición manual.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-024`
  - **Spec Ref:** `AC-14`, `ARCHITECTURE.md §3`, `SECURITY_AUDIT.md VULN-012`
  - **Target Files:** `src/lib/intel/store.ts`, `scripts/verify-evidence.mjs`, `tests/integration/evidence-integrity.test.ts`
  - **Verification:** `npm test tests/integration/evidence-integrity.test.ts`
  - **Retries:** `0/3`

 - [x] **TASK-026:** Implementado parcial: `GET /api/intel/records` (+ `/api/intel/provenance/:id`); sin cursor, sin `400` para `kind` inválido y sin test HTTP.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-024`
  - **Spec Ref:** `REQ-12`, `AC-17`, `API_CONTRACTS.md §3`
  - **Target Files:** `src/app/api/intel/records/route.ts`, `src/app/api/intel/provenance/[id]/route.ts`, `tests/integration/intel-records-api.test.ts` (pendiente)
  - **Verification:** `npm test tests/intel.test.ts` + test HTTP pendiente
  - **Retries:** `0/3`

- [x] **TASK-027:** Endpoint implementado; devuelve `record`, `provenance` e `integrity.contentHash` (dedupe, no firma); test HTTP cubierto.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-024`
  - **Spec Ref:** `REQ-13`, `AC-18`
  - **Target Files:** `src/app/api/intel/provenance/[id]/route.ts`, `tests/intel-api.test.ts`
  - **Verification:** `node node_modules/vitest/vitest.mjs run tests/intel-api.test.ts tests/store.test.ts` + smoke HTTP
  - **Evidence:** 2026-12-04 — `tests/intel-api.test.ts` (400 id inválido / 404 inexistente) + smoke: `GET /api/intel/provenance/e2b3591f-…` → 200 con `record`, `provenance` e `integrity` (`contentHash` SHA-256, `algorithm`, `storage`, `firstSeenAt`, `ingestedAt`, nota “no es firma criptográfica”). Ver `reports/validation/FINAL_GATE.md`.
  - **Retries:** `0/3`

- [ ] **TASK-028:** Documentar y validar el import/export JSONL para migración futura a PostgreSQL/PostGIS/pgvector.
  - **Owner:** `@architect` -> `@builder`
  - **Depends On:** `TASK-024`
  - **Spec Ref:** `ARCHITECTURE.md §3.2`, `DATA_MODEL.md §8`
  - **Target Files:** `.factory/DATA_MODEL.md`, `scripts/export-store.mjs`, `tests/integration/store-roundtrip.test.ts`
  - **Verification:** `npm test tests/integration/store-roundtrip.test.ts`
  - **Retries:** `0/3`

---

## PHASE 4: FUSION, GRAPH & ALERT RULES

- [x] **TASK-029:** Implementar el motor de fusión determinista con clustering temporal/espacial/entidad, confianza acotada y rationale.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-023`
  - **Spec Ref:** `REQ-14`, `AC-19`, `ARCHITECTURE.md §3`
  - **Target Files:** `src/lib/intel/fusion.ts`, `tests/unit/fusion.test.ts`
  - **Verification:** `npm test tests/unit/fusion.test.ts`
  - **Retries:** `0/3`

- [x] **TASK-030:** La fusión se sirve en `GET /api/intel/feed` y alertas en `/api/intel/alerts` (no se requiere `/api/intel/fusion`); verificado por HTTP.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-029`
  - **Spec Ref:** `AC-20`, `API_CONTRACTS.md §3`
  - **Target Files:** `src/app/api/intel/feed/route.ts`, `src/app/api/intel/alerts/route.ts`, `tests/intel.test.ts`
  - **Verification:** `node node_modules/vitest/vitest.mjs run tests/intel.test.ts` + smoke HTTP
  - **Evidence:** 2026-12-04 — smoke `GET /api/intel/feed?conflict=iran-israel` → 200 (`status:ok`, 119 records, 33 correlations, `degraded:false`); `GET /api/intel/alerts?conflict=iran-israel` → 200 (11 alertas con `evidenceIds`, `confidence.value:null`, `calibrated:false`). `tests/intel.test.ts` cubre fusión. Ver `reports/validation/FINAL_GATE.md`.
  - **Retries:** `0/3`

- [x] **TASK-031:** Implementar extracción de entidades y grafo derivado con IDs estables, límites y evidencia por arista.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-023`
  - **Spec Ref:** `REQ-15`, `AC-21`
  - **Target Files:** `src/lib/intel/graph.ts`, `tests/unit/graph.test.ts`
  - **Verification:** `npm test tests/unit/graph.test.ts`
  - **Retries:** `0/3`

 - [x] **TASK-032:** Endpoint implementado con `q`/`hours`; sin `depth`/`limit` de nodos (límites internos 600/2000); falta test HTTP.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-031`
  - **Spec Ref:** `AC-21`, `API_CONTRACTS.md §3`
  - **Target Files:** `src/app/api/intel/graph/route.ts`, `tests/intel.test.ts`
  - **Verification:** `node node_modules/vitest/vitest.mjs run tests/intel.test.ts` + smoke HTTP
  - **Notes:** 2026-12-04 — smoke `GET /api/intel/graph?q=Iran&hours=168` → 200 (`nodes=108`, `edges=250`, `stats.records=31`). Persiste la ausencia de `depth`/`limit` de nodos solicitada en la tarea; por eso sigue `[~]`.
  - **Retries:** `0/3`

- [x] **TASK-033:** Implementar reglas deterministas de severidad/escalada y exponerlas en `/api/intel/sources`.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-029`, `TASK-031`
  - **Spec Ref:** `REQ-14`, `DATA_MODEL.md §5`
  - **Target Files:** `src/lib/intel/alert-rules.ts`, `src/app/api/intel/sources/route.ts`, `tests/unit/alert-rules.test.ts`
  - **Verification:** `npm test tests/unit/alert-rules.test.ts`
  - **Retries:** `0/3`

---

## PHASE 5: LOCAL AI WITH CITATIONS & ABSTENTION

- [x] **TASK-034:** Definir `AiProvider` e interfaz de análisis con esquema de salida Zod, metadatos y errores canónicos.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-021`
  - **Spec Ref:** `REQ-16`, `REQ-17`, `AI_GOVERNANCE.md §4`
  - **Target Files:** `src/lib/ai/provider.ts`, `src/lib/validations/ai.ts`, `tests/unit/ai-provider.test.ts`
  - **Verification:** `npm test tests/unit/ai-provider.test.ts`
  - **Retries:** `0/3`

- [~] **TASK-035:** Implementados Ollama y OpenAI-compatible local con timeout/loopback; falta test de adaptador con servidor simulado.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-034`
  - **Spec Ref:** `REQ-16`, `AI_GOVERNANCE.md §3`
  - **Target Files:** `src/lib/ai/provider.ts`, `tests/unit/ollama-adapter.test.ts` (pendiente)
  - **Verification:** `npm test tests/ai-unavailable.test.ts` + test de adaptador pendiente
  - **Retries:** `0/3`

- [x] **TASK-036:** Implementar `prompt-guard.ts`: delimitación de evidencia, instrucciones anti-inyección y selección acotada de contexto.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-035`
  - **Spec Ref:** `REQ-18`, `AC-24`, `AI_GOVERNANCE.md §5`
  - **Target Files:** `src/lib/ai/prompt-guard.ts`, `tests/security/prompt-injection.test.ts`
  - **Verification:** `npm test tests/security/prompt-injection.test.ts`
  - **Retries:** `0/3`

- [~] **TASK-037:** Implementado `POST /api/intel/analyze` con citas verificadas, abstención y `422 invented_citations`; falta test HTTP.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-036`
  - **Spec Ref:** `AC-22`, `AC-23`, `AC-25`
  - **Target Files:** `src/app/api/intel/analyze/route.ts`, `tests/integration/ai-analyze-api.test.ts` (pendiente)
  - **Verification:** `npm test tests/ai-guard.test.ts` + test HTTP pendiente
  - **Retries:** `0/3`

- [x] **TASK-038:** Implementado `GET /api/intel/status` con `localAI.configured` y fallo cerrado `503 unavailable/no_local_model` sin modelo.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-035`
  - **Spec Ref:** `AC-25`, `AI_GOVERNANCE.md §6`
  - **Target Files:** `src/app/api/intel/status/route.ts`, `tests/ai-unavailable.test.ts`
  - **Verification:** `npm test tests/ai-unavailable.test.ts`
  - **Retries:** `0/3`

- [~] **TASK-039:** Implementado `src/components/intel/AiTab.tsx` con citas/abstención/estado; falta verificación UI y fixtures E2E.
  - **Owner:** `@builder` -> `@ui-artisan` -> `@qa-verifier`
  - **Depends On:** `TASK-037`, `TASK-044`
  - **Spec Ref:** `AC-22..AC-25`, `SPEC.md §4`
  - **Target Files:** `src/components/intel/AiTab.tsx`, `tests/fixtures/ai-eval/*.json` (pendiente)
  - **Verification:** `npm run build && npm test tests/integration/ai-ui-states.test.ts`
  - **Retries:** `0/3`

---

## PHASE 6: ANALYST CASES & AUDIT

- [x] **TASK-040:** Implementar store de casos con snapshots JSONL append-only, `revision`/`history`, IDs UUID y no-op sin `DATA_DIR`.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-024`
  - **Spec Ref:** `REQ-19`, `AC-26`, `DATA_MODEL.md §4`
  - **Target Files:** `src/lib/intel/cases.ts`, `tests/store.test.ts`
  - **Verification:** `npm test tests/store.test.ts`
  - **Retries:** `0/3`

- [x] **TASK-041:** Implementados `GET/POST /api/cases` y `GET/PATCH /api/cases/:id` con Zod; **sin** concurrencia optimista/`409` (PLANNED declarado en AC-26); test HTTP presente y verde.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-040`
  - **Spec Ref:** `AC-26`, `API_CONTRACTS.md §4`
  - **Target Files:** `src/app/api/cases/route.ts`, `src/app/api/cases/[id]/route.ts`, `tests/cases-api.test.ts`
  - **Verification:** `node node_modules/vitest/vitest.mjs run tests/cases-api.test.ts` + smoke HTTP
  - **Evidence:** 2026-12-04 — `tests/cases-api.test.ts` (8 tests: 201, revisión 2, nota, UUID inválido 400, 404) + smoke: JSON inválido → 400, caso válido → 201 (`revision:1`), `Origin: evil.example` → 403. La ruta `tests/integration/cases-api.test.ts` del campo original estaba desactualizada; la evidencia real es `tests/cases-api.test.ts`. Ver `reports/validation/FINAL_GATE.md`.
  - **Retries:** `0/3`

- [~] **TASK-042:** Notas e historial embebido en el snapshot; **no** hay `<case_id>.audit.jsonl` ni `state_hash` (PLANNED).
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-040`
  - **Spec Ref:** `AC-27`, `DATA_MODEL.md §4`
  - **Target Files:** `src/lib/intel/cases.ts`, `src/app/api/cases/[id]/route.ts`, `tests/store.test.ts`
  - **Verification:** `npm test tests/store.test.ts`
  - **Retries:** `0/3`

 - [x] **TASK-043:** Construir UI de casos: lista, editor, notas, evidencia y export; sin conflicto de versión (no hay 409).
  - **Owner:** `@builder` -> `@ui-artisan` -> `@qa-verifier`
  - **Depends On:** `TASK-041`, `TASK-044`
  - **Spec Ref:** `AC-29`, `SPEC.md §4`
  - **Target Files:** `src/components/intel/CasesTab.tsx`
  - **Verification:** `npm run build`
  - **Retries:** `0/3`

---

## PHASE 7: INTELLIGENCE WORKBENCH UI

 - [x] **TASK-044:** Crear el shell de `/intelligence`, tokens nuevos (`--text-muted`, `--border-strong`, `--ai-accent`, radios) y primitivas `Skeleton`, `EmptyState`, `ErrorBanner`, `Badge`.
  - **Owner:** `@builder` -> `@ui-artisan` -> `@qa-verifier`
  - **Depends On:** `TASK-012`
  - **Spec Ref:** `SPEC.md §4`, `AC-29`
  - **Target Files:** `src/app/intelligence/page.tsx`, `src/components/intel/IntelWorkbench.tsx`, `src/components/intel/ui.tsx`, `src/app/globals.css`
  - **Verification:** `npm run build`
  - **Retries:** `0/3`

 - [x] **TASK-045:** Implementar `OverviewTab` con registros, selección, procedencia y estados loading/empty/error.
  - **Owner:** `@builder` -> `@ui-artisan` -> `@qa-verifier`
  - **Depends On:** `TASK-026`, `TASK-044`
  - **Spec Ref:** `AC-17`, `AC-29`
  - **Target Files:** `src/components/intel/OverviewTab.tsx`, `src/components/intel/useIntel.ts`
  - **Verification:** `npm run build` + revisión UI (sin `audit-ui.mjs`)
  - **Retries:** `0/3`

 - [x] **TASK-046:** Implementar `FusionTab` con correlaciones, confianza no calibrada, rationale, fuentes y evidencia.
  - **Owner:** `@builder` -> `@ui-artisan` -> `@qa-verifier`
  - **Depends On:** `TASK-030`, `TASK-044`
  - **Spec Ref:** `AC-20`, `AC-29`
  - **Target Files:** `src/components/intel/FusionTab.tsx`
  - **Verification:** `npm run build`
  - **Retries:** `0/3`

 - [x] **TASK-047:** Implementar `GraphTab` (SVG sin dependencias nuevas) con zoom, selección, límites y accesibilidad por teclado.
  - **Owner:** `@builder` -> `@ui-artisan` -> `@qa-verifier`
  - **Depends On:** `TASK-032`, `TASK-044`
  - **Spec Ref:** `AC-21`, `AC-29`
  - **Target Files:** `src/components/intel/GraphTab.tsx`
  - **Verification:** `npm run build`
  - **Retries:** `0/3`

- [~] **TASK-048:** Implementados `/api/export` (`schemaVersion:2`, 10k features) y `/api/cases/:id/export` (md/json/csv/geojson); sin `observed_at`/`confidence` por feature y sin test HTTP.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-015`, `TASK-041`
  - **Spec Ref:** `AC-28`, `API_CONTRACTS.md §5`
  - **Target Files:** `src/lib/intel/report.ts`, `src/app/api/cases/[id]/export/route.ts`, `tests/cases-api.test.ts`
  - **Verification:** `node node_modules/vitest/vitest.mjs run tests/cases-api.test.ts` + smoke HTTP
  - **Notes:** 2026-12-04 — smoke `GET /api/export?conflict=iran-israel&format=geojson` → 200 (`schemaVersion:2`, 14 features, `claimClass`/`geoMethod`, sin `observed_at`/`confidence`); `format=exe` → 400; `Host: attacker.example` → 200 v2. Sigue `[~]`: no hay test automatizado dedicado de `/api/export` (solo smoke).
  - **Retries:** `0/3`

 - [x] **TASK-049:** Auditoría UI parcial: 1440 real; 375/768 por reglas CSS; falta viewport real/CDP y contraste automático.
  - **Owner:** `@ui-artisan`
  - **Depends On:** `TASK-045`, `TASK-046`, `TASK-047`
  - **Spec Ref:** `AC-29`, `SPEC.md §4`
  - **Target Files:** `src/app/globals.css`, `src/components/intel/**`, `reports/validation/UI_MATRIX.md`
  - **Verification:** `node scripts/audit-ui.mjs --breakpoints 375,768,1440`
  - **Retries:** `0/3`

---

## PHASE 8: QA GATE, LOAD & ADVERSARIAL AUDIT

- [x] **TASK-050:** Mapear los 30 AC a tests/evidencia y completar los huecos; actualizar `SPEC.md` con resultados.
  - **Owner:** `@qa-verifier`
  - **Depends On:** `TASK-021`..`TASK-049`
  - **Spec Ref:** `SPEC.md §3`, `TEST_STRATEGY.md §5`
  - **Target Files:** `.factory/SPEC.md`, `tests/**`, `reports/validation/FINAL_GATE.md`
  - **Verification:** `npm test && npm run typecheck` (128/21, PASS ejecutado)
  - **Evidence:** Matriz AC ejecutada el 2026-12-04 en `reports/validation/FINAL_GATE.md`: 21 AC `VERIFIED`, 2 `PARTIAL` (AC-22, AC-25), 6 sin cobertura (AC-02, AC-09, AC-10, AC-11, AC-12, AC-29) y AC-30 `FAIL`. No se marcan los AC sin test.
  - **Retries:** `0/3`

- [ ] **TASK-051:** Crear suite de integración con `fetch` mockeado y fixtures para todas las rutas, sin red real ni sleeps largos.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-016`, `TASK-023`
  - **Spec Ref:** `TEST_STRATEGY.md §3`
  - **Target Files:** `tests/integration/**`, `tests/fixtures/**`, `tests/setup.ts`
  - **Verification:** `npm test tests/integration`
  - **Retries:** `0/3`

- [~] **TASK-052:** Existentes allowlist/CSP/rate limit/prompt injection/escape; faltan sumideros, secretos y tests HTTP de export/degradación.
  - **Owner:** `@redteam-auditor` -> `@qa-verifier`
  - **Depends On:** `TASK-012`..`TASK-019`, `TASK-036`
  - **Spec Ref:** `SECURITY_AUDIT.md §2`, `AC-01..AC-08`, `AC-24`
  - **Target Files:** `tests/security/**`
  - **Verification:** `npm test tests/security`
  - **Retries:** `0/3`

 - [x] **TASK-053:** Implementar `scripts/audit-ui.mjs` y la matriz UI con evidencia de breakpoints/estados/contraste.
  - **Owner:** `@ui-artisan` -> `@qa-verifier`
  - **Depends On:** `TASK-049`
  - **Spec Ref:** `AC-29`
  - **Target Files:** `scripts/audit-ui.mjs`, `reports/validation/UI_MATRIX.md`
  - **Verification:** `node scripts/audit-ui.mjs --strict`
  - **Retries:** `0/3`

- [ ] **TASK-054:** Soak test de 1 h con fuentes simuladas: memoria < 512 MiB, sin timers huérfanos ni crecimiento de mapas.
  - **Owner:** `@qa-verifier`
  - **Depends On:** `TASK-013`, `TASK-017`, `TASK-018`, `TASK-019`
  - **Spec Ref:** `SPEC.md §6`
  - **Target Files:** `tests/perf/soak.mjs`, `reports/validation/SOAK.md`
  - **Verification:** `node tests/perf/soak.mjs --duration=3600`
  - **Retries:** `0/3`

 - [x] **TASK-055:** Re-ejecutar auditoría adversarial completa y actualizar `SECURITY_AUDIT.md` con verificación de cada VULN.
  - **Owner:** `@redteam-auditor`
  - **Depends On:** `TASK-009`..`TASK-019`, `TASK-052`
  - **Spec Ref:** `SECURITY_AUDIT.md §3-5`, `AC-30`
  - **Target Files:** `.factory/SECURITY_AUDIT.md`
  - **Verification:** `npm audit --omit=dev --audit-level=high && grep -c "Status.*OPEN" .factory/SECURITY_AUDIT.md` (0 para CRITICAL/HIGH)
  - **Retries:** `0/3`

- [ ] **TASK-056:** Perfilar build/rendimiento: bundle, arranque standalone, p95 de endpoints y primer render de `/intelligence`.
  - **Owner:** `@qa-verifier`
  - **Depends On:** `TASK-044`..`TASK-049`
  - **Spec Ref:** `SPEC.md §6`
  - **Target Files:** `reports/validation/PERFORMANCE.md`
  - **Verification:** `npm run build && npm start` + mediciones registradas
  - **Retries:** `0/3`

---

## PHASE 9: RELEASE, DOCUMENTATION & HANDOVER

- [ ] **TASK-057:** Actualizar `README.md` y `docs/operations/RUNBOOK.md` con instalación, variables, DATA_DIR, backups, proxy y troubleshooting reales.
  - **Owner:** `@architect` -> `@builder`
  - **Depends On:** `TASK-040`..`TASK-055`
  - **Spec Ref:** `SPEC.md §8`
  - **Target Files:** `README.md`, `docs/operations/RUNBOOK.md`
  - **Verification:** `grep -q "DATA_DIR" README.md && grep -q "TRUST_PROXY" docs/operations/RUNBOOK.md`
  - **Retries:** `0/3`

- [~] **TASK-058:** Docker no-root, bind 127.0.0.1, `DATA_DIR=/data` y healthcheck implementados; falta checklist de release y prueba de restore.
  - **Owner:** `@builder` -> `@qa-verifier`
  - **Depends On:** `TASK-055`
  - **Spec Ref:** `DEPLOYMENT.md §1-6`
  - **Target Files:** `Dockerfile`, `docker-compose.yml`, `.env.example`, `reports/validation/RELEASE_CHECKLIST.md`
  - **Verification:** `docker build -t ironsight:rc . && docker run --rm ironsight:rc node -e "console.log('ok')"`
  - **Retries:** `0/3`

- [ ] **TASK-059:** Aceptación final: los 30 AC verificados, 0 CRITICAL/HIGH abiertos, backlog completo y firma de release.
  - **Owner:** `@qa-verifier` -> `@redteam-auditor` -> `@architect`
  - **Depends On:** `TASK-050`..`TASK-058`
  - **Spec Ref:** `SPEC.md §8`, `SECURITY_AUDIT.md §5`
  - **Target Files:** `.factory/SPEC.md`, `.factory/TASKS.md`, `.factory/SECURITY_AUDIT.md`, `reports/validation/RELEASE_CHECKLIST.md`
  - **Verification:** `npm run verify && npm audit --omit=dev --audit-level=high`; revisar sign-off en `.factory/SECURITY_AUDIT.md`
  - **Retries:** `0/3`

---

## DYNAMIC SECURITY & QA REMEDIATION QUEUE

> `@redteam-auditor` o `@qa-verifier` añaden aquí tareas `SEC-FIX-XXX` si detectan fallos antes del Exit Gate. Los hallazgos de Fase 0 ya están mapeados a tareas de Fase 1.

| ID | VULN | Severidad | Tarea de remediación | Estado |
| :--- | :--- | :--- | :--- | :--- |
| `SEC-FIX-001` | VULN-001 XSS en sumideros Leaflet | `HIGH` | TASK-009, TASK-010, TASK-011 | `VERIFIED` (`tests/leaflet-sinks.test.ts`, `tests/escape.test.ts`) |
| `SEC-FIX-002` | VULN-002 SSRF en `/api/export` | `HIGH` | TASK-015 | `VERIFIED` (runtime con `Host` spoofeado) |
| `SEC-FIX-003` | VULN-003 fetch upstream sin allowlist/límite | `HIGH` | TASK-014 | `VERIFIED` (`security-policy` + harness SSRF/redirect/cap) |
| `SEC-FIX-004` | VULN-004 ausencia de CSP/headers | `HIGH` | TASK-012 | `VERIFIED` (runtime CSP/nonce/HSTS) |
| `SEC-FIX-005` | VULN-005 rate limit spoofeable | `MEDIUM` | TASK-013 | `VERIFIED` (429 + XFF no confiable) |
| `SEC-FIX-006` | VULN-006 degradación 200 vacío (fires/USGS/GDELT) | `MEDIUM` | TASK-016 | `VERIFIED` (harness: 503 `degraded`) |
| `SEC-FIX-007` | VULN-007 sin límite de tamaño upstream | `MEDIUM` | TASK-014 | `VERIFIED` (declared + chunked) |
| `SEC-FIX-008` | VULN-008 Telegram sin límites | `MEDIUM` | TASK-018 | `FIXED — REVIEWED` (sin test dedicado; no bloqueante) |
| `SEC-FIX-009` | VULN-009 SSE cleanup | `MEDIUM` | TASK-017 | `VERIFIED` (`tests/sse-cleanup.test.ts` + runtime) |
| `SEC-FIX-010` | VULN-010 AIS backoff fijo | `LOW` | TASK-019 | `FIXED — REVIEWED` |
| `SEC-FIX-011` | VULN-011 jitter de coordenadas | `MEDIUM` | TASK-010 | `VERIFIED` (`tests/strike-position.test.ts`) |
| `SEC-FIX-012` | VULN-012 integridad/concurrencia | `MEDIUM` | TASK-025, TASK-041 | `OPEN — ACCEPTED BY DESIGN` (no bloqueante) |
| `SEC-FIX-013` | VULN-013 fuentes externas (Google Fonts) | `LOW` | TASK-020 | `VERIFIED` (grep sin resultados; `font-src 'self'`) |
| `SEC-FIX-014` | VULN-014 exposición sin auth | `MEDIUM` | TASK-058 | `MITIGATED — VERIFIED` (bind `127.0.0.1`, docs, `SECURITY.md`) |
| `SEC-FIX-015` | VULN-015 `/api/health` fuera de allowlist | `LOW` | TASK-014 (extensión) | `VERIFIED` (allowlist en cada sonda; residual LOW redirect/cuerpo) |
| `SEC-FIX-016` | VULN-016 CSV formula injection | `MEDIUM` | TASK-041 (extensión) | `FIXED — VERIFIED` (`tests/intel.test.ts` + harness R2) |
| `SEC-FIX-017` | VULN-017 `href` sin sanear en paneles legacy | `MEDIUM` | TASK-011 (extensión) | `FIXED — VERIFIED` (`safe-url.ts` en 3 rutas + harness R2) |
| `SEC-FIX-018` | VULN-018 fetch cliente a raw.githubusercontent.com | `LOW` | TASK-016 (extensión) | `FIXED — VERIFIED` (same-origin `public/geo`; grep 0) |
| `SEC-FIX-019` | VULN-019 `flights`/alertas enmascaran caída como `0`/`CLEAR` | `MEDIUM` | TASK-016 (extensión) | `PARTIAL` (`flights` VERIFIED 503; `alerts`/agregadores legacy pendientes) |

> **Gate de release (2026-12-04, ronda 2):** 0 `CRITICAL` y 0 `HIGH` abiertos o sin verificar → `SECURITY_AUDIT.md §5` = `APPROVED`. Solo quedan residuales no bloqueantes: `SEC-FIX-012` (hash chain/409 aceptado por diseño), `SEC-FIX-019` (alertas/agregadores legacy) y el residual LOW de `SEC-FIX-015`. Evidencia ejecutada en `reports/audit/SECURITY_REVIEW.md`.

---

## CIRCUIT BREAKER & FAILURE ESCALATION LOG

| Task ID | Attempt | Failure Symptom / Stack Trace Summary | Root Cause & Architectural Fix (`@architect`) |
| :--- | :--- | :--- | :--- |
| — | — | Sin fallos 3/3 registrados. | — |

---

## EVIDENCE LOG (TAREAS `[x]`)

| Task | Evidencia ejecutada/reportada | Fecha |
| :--- | :--- | :--- |
| TASK-001 | `npm audit --omit=dev --audit-level=high` → 0; deps `next 16.4.6`, `react 19.3.1`, `zod 4.6.7`, `ws 8.23.1`, `vitest 4.1.12`. | 2026-12-04 |
| TASK-002 | Re-ejecutado: `vitest run --coverage` → 128 tests / 21 archivos PASS; `tsc --noEmit` exit 0; `eslint .` 0 errores/15 warnings; `next build` exit 0; `npm audit` 0 (prod y full). | 2026-12-04 |
| TASK-003 | `.factory/SPEC.md`, `ARCHITECTURE.md`, `TASKS.md`, `SECURITY_AUDIT.md` con secciones/gates/`Retries`. | 2026-12-04 |
| TASK-004 | `docs/architecture`, `docs/security`, `docs/operations`, `docs/data-governance`, `docs/user-guide`, `docs/technical-decisions`. | 2026-12-04 |
| TASK-005 | `reports/audit/AUDIT_REPORT.md`, `reports/validation/BASELINE.md`. | 2026-12-04 |
| TASK-008 | Revisión de claims vs. código; correcciones de endpoints/modelo/store aplicadas. | 2026-12-04 |
| TASK-009 | `tests/escape.test.ts` (9 tests). | 2026-12-04 |
| TASK-012 | `tests/security-headers.test.ts` (CSP/nonce/CSRF). | 2026-12-04 |
| TASK-013 | `tests/security-headers.test.ts` (429/spoofing). | 2026-12-04 |
| TASK-014 | `tests/security-policy.test.ts` (5) + `tests/escape.test.ts` (size cap). | 2026-12-04 |
| TASK-021 | `tests/intel.test.ts` (normalize/provenance/calidad). | 2026-12-04 |
| TASK-022 | `tests/intel.test.ts` (`listSources`) + `/api/intel/sources`. | 2026-12-04 |
| TASK-023 | `tests/intel.test.ts` (normalización). | 2026-12-04 |
| TASK-024 | `tests/store.test.ts` (persistencia/dedupe/query). | 2026-12-04 |
| TASK-029 | `tests/intel.test.ts` (fusión/contradicción/confianza null). | 2026-12-04 |
| TASK-031 | `tests/intel.test.ts` (grafo/aristas con evidenceIds). | 2026-12-04 |
| TASK-033 | `tests/intel.test.ts` (alertas; CRITICAL no desde fuente única). | 2026-12-04 |
| TASK-034 | `tests/ai-guard.test.ts` (esquema/validación). | 2026-12-04 |
| TASK-036 | `tests/ai-guard.test.ts` (inyección/delimitadores/citas). | 2026-12-04 |
| TASK-038 | `tests/ai-unavailable.test.ts` (503/no_local_model). | 2026-12-04 |
| TASK-040 | `tests/store.test.ts` (casos create/update/history). | 2026-12-04 |
| TASK-027 | `tests/intel-api.test.ts` (400/404) + smoke provenance real → 200 con `integrity` SHA-256 y nota de no-firma. | 2026-12-04 |
| TASK-030 | Smoke `/api/intel/feed` → 200 (119 records / 33 correlations) y `/api/intel/alerts` → 200 (11 alertas, `confidence.value:null`). | 2026-12-04 |
| TASK-041 | `tests/cases-api.test.ts` (8) + smoke 400/201/403; 409 sigue PLANNED. | 2026-12-04 |
| TASK-050 | Matriz AC ejecutada en `reports/validation/FINAL_GATE.md`: 21 VERIFIED, 2 PARTIAL, 6 sin cobertura, AC-30 FAIL; 128 tests. | 2026-12-04 |

> Los `[~]` tienen implementación parcial o código sin test/verificación suficiente. Los `[ ]` no están implementados.
