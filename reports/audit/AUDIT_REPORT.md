# INFORME DE AUDITORÍA — FASE 0 / ESTADO REAL

- **Proyecto:** IRONSIGHT / InteligenciaAbierta (IAO-X)
- **Fecha:** 2026-12-04
- **Commit base:** `c53c7d6` + working tree sin commit
- **Alcance:** inventario funcional, baseline reproducible, deuda de seguridad/integridad, comparación con upstream y clasificación de cambios.
- **Método:** lectura de `src/`, `tests/`, configuración, Docker/CI; ejecución reportada por el orquestador (128 tests/15 archivos, typecheck, build, audit). El arquitecto no re-ejecutó la suite (sin `node`/`npm` en su PATH).

---

## 1. RESUMEN EJECUTIVO

- El proyecto pasó de 53 tests/7 archivos a **128 tests/15 archivos PASS**, con typecheck OK, build OK y 0 vulnerabilidades de dependencias.
- Se implementaron los módulos de inteligencia (`IntelRecord`, registry, normalize, store JSONL, collect, fusion, graph, alerts-rules, cases, report), IA local (`provider`, `prompt-guard`, `agents`, `orchestrator`, `audit-log`), seguridad (`upstream-policy`), 8 rutas `/api/intel/*`, 3 rutas `/api/cases*` y el workbench `/intelligence`.
- **No** se implementó hash chain, verificación de integridad criptográfica, control optimista de casos (`409`) ni confianza numérica.
- El sign-off de seguridad sigue **BLOCKED**: 3 HIGH con verificación parcial (XSS sumideros, export, redirect de allowlist), 2 MEDIUM parciales (degradación, integridad) y 1 LOW abierto (fuentes externas).
- El mayor riesgo residual es la **brecha entre código implementado y tests de integración HTTP/UI**: los unit tests no prueban los endpoints ni el render real.

---

## 2. BASELINE REPRODUCIBLE

| Comando | Resultado |
| :--- | :--- |
| `npm test` | 128 tests / 21 archivos PASS |
| `npm run typecheck` | OK |
| `npm run build` | OK |
| `npm audit --omit=dev --audit-level=high` | 0 |
| `npm run lint` | 0 errores; warnings históricos |

Reproducción completa en `reports/validation/BASELINE.md`.

---

## 3. INVENTARIO FUNCIONAL (IMPLEMENTED / TESTED / VERIFIED)

> `TESTED` = test presente y PASS en la suite reportada. `VERIFIED` = test + build + aceptación. `PARTIAL` = implementación incompleta o sin cobertura.

| # | Funcionalidad | Estado | Evidencia / brecha |
| :--- | :--- | :--- | :--- |
| 1 | Dashboard `/` con mapa Leaflet y paneles | `IMPLEMENTED`; `VERIFIED` build | Sin test E2E; sumideros parcialmente testeados |
| 2 | Replay `/replay` | `IMPLEMENTED` | Sin test; usa `esc()` |
| 3 | 3 teatros (`iran-israel`, `russia-ukraine`, `taiwan-china`) | `IMPLEMENTED`; `TESTED` | `tests/conflicts.test.ts` |
| 4 | News RSS | `IMPLEMENTED` | Sin test de ruta |
| 5 | Strikes/geocodificación | `IMPLEMENTED`; `TESTED` | `tests/strike-position.test.ts` |
| 6 | Telegram scraping | `IMPLEMENTED`; `TESTED` parser | `tests/escape.test.ts`; sin test de ruta/límites |
| 7 | Alerts REST + SSE | `IMPLEMENTED` | Sin test; SSE hardening sin test |
| 8 | Drones (Neptun) | `IMPLEMENTED`; 503 | Sin test |
| 9 | Flights (adsb.lol) | `IMPLEMENTED`; 503 | Sin test |
| 10 | Ships/AIS | `IMPLEMENTED`; 503 | Sin test |
| 11 | FIRMS | `IMPLEMENTED`; 200 vacío en fallo | Sin test |
| 12 | USGS | `IMPLEMENTED`; 200 vacío en fallo | Sin test |
| 13 | GDELT | `IMPLEMENTED`; 200 vacío en fallo | Sin test |
| 14 | ACLED | `IMPLEMENTED`; 503/`enabled:false` | Sin test |
| 15 | NOTAM | `IMPLEMENTED`; 503/`enabled:false` | Sin test |
| 16 | Regional alerts | `IMPLEMENTED` | Sin test |
| 17 | Markets/Oil/Crypto | `IMPLEMENTED`; 500 | Sin test |
| 18 | Polymarket | `IMPLEMENTED`; 503 | Sin test |
| 19 | History/Replay JSONL | `IMPLEMENTED`; `TESTED` | `tests/history.test.ts` |
| 20 | Export `/api/export` v2 | `IMPLEMENTED` | `schemaVersion:2`, 10k, sin `observed_at`/`confidence`; sin test HTTP |
| 21 | Health | `IMPLEMENTED` | Sin test |
| 22 | Rate limit/CSRF/CSP | `IMPLEMENTED`; `TESTED` | `tests/security-headers.test.ts` |
| 23 | Allowlist/size cap | `IMPLEMENTED`; `TESTED` | `tests/security-policy.test.ts`, `tests/escape.test.ts` |
| 24 | `IntelRecord`/provenance/quality | `IMPLEMENTED`; `TESTED` | `tests/intel.test.ts` |
| 25 | Store JSONL dedupe | `IMPLEMENTED`; `TESTED` | `tests/store.test.ts`; **sin hash chain** |
| 26 | Source registry | `IMPLEMENTED`; `TESTED` | `tests/intel.test.ts`; `/api/intel/sources` sin test HTTP |
| 27 | Collect/feed | `IMPLEMENTED` | `/api/intel/feed`; sin test HTTP |
| 28 | Fusion | `IMPLEMENTED`; `TESTED` | `tests/intel.test.ts`; confianza null |
| 29 | Graph | `IMPLEMENTED`; `TESTED` | `tests/intel.test.ts`; sin test HTTP |
| 30 | Alerts rules | `IMPLEMENTED`; `TESTED` | `tests/intel.test.ts` |
| 31 | Records/provenance APIs | `IMPLEMENTED` | Sin test HTTP |
| 32 | Status/sources APIs | `IMPLEMENTED` | Sin test HTTP |
| 33 | AI provider/orchestrator | `IMPLEMENTED`; `TESTED` unit | `tests/ai-guard.test.ts`, `tests/ai-unavailable.test.ts` |
| 34 | AI analyze API | `IMPLEMENTED` | Sin test HTTP/E2E con modelo |
| 35 | Cases store/API | `IMPLEMENTED`; `TESTED` unit | `tests/store.test.ts`; sin test HTTP ni `409` |
| 36 | Case export | `IMPLEMENTED` | Sin test HTTP |
| 37 | Workbench `/intelligence` + tabs | `IMPLEMENTED` | Verificación UI/estados pendiente |
| 38 | Docker bind local/healthcheck | `IMPLEMENTED` | Sin prueba de restore/RC |

---

## 4. DEUDA Y RIESGOS

| ID | Deuda | Severidad | Evidencia | Tarea |
| :--- | :--- | :--- | :--- | :--- |
| D-01 | Sin test estático de sumideros Leaflet | `HIGH` | Solo `esc()` test; no recorre `ConflictMap`/`replay` | TASK-010 |
| D-02 | Export sin test HTTP/SSRF/schema v2 | `HIGH` | `/api/export` corregido, sin test | TASK-015/048 |
| D-02b | Allowlist sin test de redirect a host no permitido | `HIGH` | `security-policy` cubre hosts/IPs, no redirect | TASK-014 |
| D-03 | Sin hash chain/verificación de integridad | `MEDIUM` | `store.ts` solo `contentHash` | TASK-025 |
| D-04 | Casos sin control optimista/`409` ni auditoría separada | `MEDIUM` | `cases.ts` last-write-wins | TASK-041/042 |
| D-05 | Degradación incompleta (fires/earthquakes/gdelt 200 vacío) | `MEDIUM` | rutas | TASK-016 |
| D-06 | `STALE` no uniforme | `MEDIUM` | solo upstream/drones | TASK-016 |
| D-07 | Sin tests SSE/Telegram/AIS | `MEDIUM` | implementación sin test | TASK-017/018/019 |
| D-08 | Sin tests HTTP de intel/cases | `MEDIUM` | unit only | TASK-051 |
| D-09 | UI verificada parcialmente: 1440 real; 375/768 por reglas CSS; contraste automático pendiente | `MEDIUM` | `reports/validation/UI_MATRIX.md` | TASK-049/053 |
| D-10 | Fuentes Google externas | `LOW` | `layout.tsx` | TASK-020 |
| D-11 | Retención 30 días hardcodeada | `LOW` | `store.ts` | TASK-024 |
| D-12 | Confianza no calibrada (correcto, pero sin plan de calibración) | `LOW` | `NOT_CALIBRATED` | Fase futura |
| D-13 | Sin cobertura/umbral | `LOW` | `vitest.config.ts` | TASK-006 |
| D-14 | Sin `scripts/audit-ui.mjs` | `LOW` | `package.json` | TASK-007 |

---

## 5. COMPARACIÓN CON UPSTREAM

Revisión de los cambios upstream de IRONSIGHT (NoblerWorks-HQ). Clasificación:

| Cambio upstream | Clase | Acción | Motivo |
| :--- | :--- | :--- | :--- |
| `escapeHtml.ts` (`esc`) | `SECURITY_FIX` | **Portado** | Cierra XSS en HTML de Leaflet. |
| `telegramText.ts` (`extractTelegramText`) | `SECURITY_FIX` / `REFACTOR` | **Portado** | Texto plano, sin HTML; decode amp last. |
| `strike-position.ts` (sin jitter) | `DATA_INTEGRITY_FIX` | **Portado** | Elimina coordenadas inventadas; tooltip aproximado. |
| Bumps next/react/zod/xmldom/ws/vitest | `DEPENDENCY_UPDATE` | **Portado** | `npm audit` 0; tipos corregidos. |
| Refactors cosméticos/UI/copy | `NO_PORT` | Rechazado | Sin impacto de seguridad; evita scope creep. |
| Nuevas fuentes/features no auditadas | `NO_PORT` | Rechazado | No hay tests ni revisión de licencia. |

**Clases usadas:** `SECURITY_FIX`, `DATA_INTEGRITY_FIX`, `BUG_FIX`, `REFACTOR`, `DEPENDENCY_UPDATE`, `NO_PORT`.

---

## 6. LO QUE NO SE DEBE AFIRMAR

1. Que existe cadena de hashes o verificación criptográfica: **no existe**.
2. Que `/api/intel/provenance/:id` devuelve una firma: devuelve `contentHash` de dedupe.
3. Que los casos tienen `409`/`If-Match`: **no**.
4. Que la confianza es numérica/calibrada: `value` es `null`.
5. Que `/api/intel/events`, `/api/intel/fusion` o `/api/ai/*` existen: **no**.
6. Que `STALE`/`data_status` se propaga en todas las rutas: **no**.
7. Que `fires`, `earthquakes`, `gdelt` devuelven 503: siguen 200 vacío.
8. Que `/intelligence` está verificado visualmente: implementado, pendiente de auditoría UI.

---

## 7. TOP 10 PRIORIDADES

1. **TASK-010** — test estático de sumideros Leaflet (AC-02).
2. **TASK-015/048** — test HTTP de export (SSRF/schema v2) (AC-08/28).
3. **TASK-016** — 503/stale uniforme en fires/earthquakes/gdelt (AC-09/10).
4. **TASK-051** — tests HTTP de intel/cases.
5. **TASK-017** — test SSE cleanup.
6. **TASK-018/019** — tests Telegram/AIS.
7. **TASK-041/042** — control optimista/auditoría de casos.
8. **TASK-049/053** — viewport real 375/768 y contraste WCAG; la matriz existe pero es parcial.
9. **TASK-025** — decidir/implementar hash chain o aceptar riesgo.
10. **TASK-055** — re-auditoría y sign-off.

---

## 8. CONCLUSIÓN

La implementación es sustancial y el baseline técnico es verde. La documentación anterior contenía afirmaciones aspiracionales (IntelEvent, hash chain, endpoints inexistentes); esta versión las corrige. **El release sigue bloqueado** por verificación de seguridad y cobertura de integración/UI, no por falta de funcionalidad.
