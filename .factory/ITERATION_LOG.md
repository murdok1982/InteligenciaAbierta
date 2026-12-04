# REGISTRO DE ITERACIONES — IRONSIGHT / IAO-X

> Registro cronológico de cambios, evidencia y decisiones. Cada entrada debe poder reconstruirse desde el commit indicado. No se registran afirmaciones sin comando o artefacto.

---

## ITER-000 — Línea base heredada

- **Fecha:** 2026-12-04
- **Commit:** `c53c7d6` (`feat: tercer teatro Taiwan/China + creditos de mantenimiento en README`)
- **Fase:** pre-Fase 0
- **Acción:** inventario del repositorio: 22 Route Handlers, 3 teatros, dashboard, `/replay`, persistencia JSONL, AIS/ACLED/FAA opcionales.
- **Evidencia:** `find src -type f`, `git log --oneline -5`.
- **Hallazgos:** tipos ad hoc, jitter en geocodificación de strikes, XSS potencial en Leaflet, SSRF en export, sin CSP, rate limit spoofeable, rutas con 200 vacío.
- **Siguiente:** Fase 0.

---

## ITER-001 — Upgrade de dependencias y auditoría

- **Fecha:** 2026-12-04
- **Fase:** 0
- **Acción:** actualización a `next 16.4.6`, `react/react-dom 19.3.1`, `zod 4.6.7`, `@xmldom/xmldom 0.9.12`, `ws 8.23.1`, `vitest 4.1.12`; `npm audit fix`.
- **Evidencia:** `npm audit --audit-level=high` → 0 vulnerabilidades; `package.json`/`package-lock.json` modificados (sin commit al momento de esta entrada).
- **Riesgos:** lockfile sin commit; reproducibilidad depende de `npm ci` con el lockfile actual.
- **Siguiente:** baseline completo.

---

## ITER-002 — Baseline reproducible

- **Fecha:** 2026-12-04
- **Fase:** 0
- **Acción:** ejecución de typecheck, lint, tests y build.
- **Evidencia:**
  - `npm test` → 53 tests / 7 archivos PASS.
  - `npm run typecheck` → PASS (tipos de `@xmldom/xmldom` corregidos).
  - `npm run lint` → 0 errores, 16 warnings (`react-hooks/exhaustive-deps`, fuente custom).
  - `npm run build` → PASS.
- **Artefacto:** `reports/validation/BASELINE.md`.
- **Limitación:** el shell del arquitecto no tiene `node`/`npm` en PATH; los resultados se citan del orquestador y deben re-ejecutarse en el gate.
- **Siguiente:** auditoría y documentación.

---

## ITER-003 — Auditoría adversarial de Fase 0

- **Fecha:** 2026-12-04
- **Fase:** 0
- **Acción:** revisión de superficie HTTP, render Leaflet, upstream, rate limit, SSE, Telegram, AIS y dependencias.
- **Evidencia:** `reports/audit/AUDIT_REPORT.md`; `.factory/SECURITY_AUDIT.md`.
- **Resultado:** 0 CRITICAL, 4 HIGH, 8 MEDIUM, 2 LOW; sign-off `BLOCKED`.
- **Hallazgos HIGH:** VULN-001 XSS Leaflet, VULN-002 SSRF export, VULN-003 upstream sin allowlist/size, VULN-004 sin CSP/headers.
- **Siguiente:** Fase 1.

---

## ITER-004 — Documentación SDD y plan de ejecución

- **Fecha:** 2026-12-04
- **Fase:** 0
- **Acción:** creación de `.factory/{SPEC,ARCHITECTURE,TASKS,SECURITY_AUDIT}.md` desde plantillas maestras; añadidos `DATA_MODEL`, `API_CONTRACTS`, `SOURCE_REGISTRY`, `AI_GOVERNANCE`, `TEST_STRATEGY`, `DEPLOYMENT`, ADR-001..006, PHASE-0..9, docs y reports.
- **Evidencia:** archivos creados; `grep -c "Retries:" .factory/TASKS.md`; `ls .factory/PHASES`.
- **Resultado:** 30 AC, 59 tareas atómicas, 6 ADR, 10 fases, threat model/runbook/política/guía.
- **Nota:** no se modificó código fuente, `package.json` ni tests en esta iteración.
- **Siguiente:** revisión de salida de Fase 0 (TASK-008) y Fase 1.

---

## ITER-005 — Mitigaciones parciales en working tree (no verificadas)

- **Fecha:** 2026-12-04
- **Fase:** 0/1 (transición)
- **Acción observada:** el working tree contiene `src/lib/escapeHtml.ts`, `src/lib/telegramText.ts`, `src/components/map/strike-position.ts`; `ConflictMap.tsx` y `replay/page.tsx` importan `esc()`; `fetchWithLoaded`/tipos ajustados en `fetcher.ts`; `next.config.ts` añade `poweredByHeader:false`.
- **Evidencia:** `git status --short`; `grep -n "esc(" src/components/map/ConflictMap.tsx`; `grep -rn "Math.random" src/` sin resultados.
- **Estado:** `PARTIAL`; no hay tests de regresión ni commit. No se marca `[x]` en TASKS.
- **Riesgo:** confundir mitigación visual con cierre de VULN-001/VULN-011.
- **Siguiente:** TASK-009..011 con tests y commit atómico.

---

## ITER-006 — Cierre de Fase 0 (pendiente)

- **Fecha:** objetivo 2026-12-04/05
- **Fase:** 0
- **Criterio:** TASK-008 (revisión) completado; TASK-006 (cobertura) y TASK-007 (scripts) pendientes.
- **Evidencia requerida:** `npm run verify` + `npm audit --omit=dev --audit-level=high`; revisión de `AUDIT_REPORT`.
- **Estado:** `PARTIAL` — 008 completado; 006/007 pendientes.

---

## PLANTILLA PARA NUEVAS ITERACIONES

```markdown
## ITER-XXX — Título

- **Fecha:** YYYY-MM-DD
- **Commit:** hash
- **Fase:** N
- **Acción:** qué se cambió y por qué.
- **Evidencia:** comandos + exit codes + artefactos.
- **Resultado:** estado medible.
- **Riesgos / deuda:** lo que queda.
- **Siguiente:** tarea/fase.
```

---

## ITER-007 — Implementación real de inteligencia, IA, casos, seguridad y workbench

- **Fecha:** 2026-12-04
- **Commit:** working tree sobre `c53c7d6` (sin commit al cierre de esta entrada)
- **Fase:** 1–7 (implementación), 8 (verificación parcial)
- **Acción:** se implementaron los módulos `src/lib/intel/*` (`types`, `source-registry`, `normalize`, `store`, `collect`, `fusion`, `graph`, `alerts-rules`, `cases`, `case-schema`, `report`), `src/lib/ai/*` (`types`, `provider`, `prompt-guard`, `agents`, `orchestrator`, `audit-log`), `src/lib/security/upstream-policy.ts`, las rutas `/api/intel/*` (feed, sources, graph, alerts, records, provenance/:id, status, analyze), `/api/cases*`, el workbench `/intelligence` con pestañas y CSP/rate limit/CSRF en `proxy.ts`.
- **Evidencia reportada:** 128 tests / 21 archivos PASS; `npm run typecheck` OK; `npm run build` OK; `npm audit` 0.
- **Correcciones de realidad aplicadas a la documentación:**
  - `IntelEvent` → `IntelRecord`; no hay `event_id` ni `theater` en el registro.
  - No hay hash chain ni `record_hash`; solo `contentHash` SHA-256 para dedupe.
  - No hay `/api/intel/events`, `/api/intel/fusion`, `/api/ai/*`; sí `/records`, `/feed`, `/alerts`, `/graph`, `/provenance/:id`, `/analyze`.
  - No hay confianza numérica: `confidence.value = null`.
  - Casos: snapshots con `revision`/`history`, sin `409` ni archivo de auditoría separado.
  - `/api/export`: `schemaVersion: 2`, 10 000 features, sin `observed_at`/`confidence` por feature.
  - Docker: bind `127.0.0.1:3000:3000`, `DATA_DIR=/data`, healthcheck `/api/intel/status`.
- **Riesgos/deuda:** tests HTTP de intel/casos/export, sumideros Leaflet, SSE/Telegram/AIS, degradación `fires/earthquakes/gdelt`, UI 375/768/1440, hash chain/409, fuentes locales.
- **Siguiente:** TASK-010/015/016/017/018/019/049/052/055 y verificación final de `@redteam-auditor`.

---

## ITER-008 — Reconciliación documental (segunda ronda)

- **Fecha:** 2026-12-04
- **Fase:** 8
- **Acción:** se corrigieron `.factory/*`, `docs/*` y `reports/*` para eliminar endpoints/mecanismos inexistentes (cadena de hashes, versionado optimista, confianza numérica, `/api/intel/events`, `/api/intel/fusion`, `/api/ai/*`) y reflejar el estado real verificado.
- **Evidencia:** `grep` de endpoints contra `src/app/api/**`; `ls tests` (15 archivos); lectura de `src/lib/intel/types.ts`, `store.ts`, `cases.ts`, `proxy.ts`, `export/route.ts`, `docker-compose.yml`.
- **Resultado:** SPEC/ARCHITECTURE/DATA_MODEL/API_CONTRACTS/AI_GOVERNANCE/SOURCE_REGISTRY/TEST_STRATEGY/DEPLOYMENT/SECURITY_AUDIT/TASKS/ITERATION_LOG y reports alineados; 22/59 tareas verificadas.
- **Siguiente:** cerrar brechas de test y firmar seguridad.
