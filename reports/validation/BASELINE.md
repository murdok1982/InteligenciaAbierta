# BASELINE DE VERIFICACIÓN — IRONSIGHT / IAO-X

- **Fecha:** 2026-12-04
- **Commit base:** `c53c7d6` + working tree sin commit
- **Entorno:** Node.js 22 (`.nvmrc`), Linux, npm con lockfile
- **Alcance:** typecheck, lint, tests, build y auditoría de dependencias.
- **Nota:** el arquitecto no tiene `node`/`npm` en el PATH de su shell; los resultados de la suite actual fueron reportados por el orquestador y se registran aquí como evidencia. Cualquier re-ejecución debe actualizar este archivo.

---

## 1. RESULTADOS ACTUALES

| Comando | Resultado | Evidencia |
| :--- | :--- | :--- |
| `npm test` | **128 tests / 21 archivos PASS** | re-ejecutado 2026-12-04 (Ver §1.1) |
| `npm run test:coverage` | **PASS** — 52.17% stmts / 47.81% branches, sin umbral | re-ejecutado 2026-12-04 |
| `npm run typecheck` | **OK** (`tsc --noEmit`, exit 0) | re-ejecutado 2026-12-04 |
| `npm run build` | **OK** (`next build`, exit 0, 33 rutas) | re-ejecutado 2026-12-04 |
| `npm audit --omit=dev --audit-level=high` | **0 vulnerabilidades** | re-ejecutado 2026-12-04 |
| `npm audit` (full) | **0 vulnerabilidades** | re-ejecutado 2026-12-04 |
| `npm run lint` | 0 errores; 15 warnings (`react-hooks/exhaustive-deps`, `no-unused-expressions`) | re-ejecutado 2026-12-04 |
| Smoke runtime | `/`, `/intelligence`, `/api/intel/*`, `/api/cases*` OK; 65 fuentes; 119 registros / 33 correlaciones en feed; IA `configured:false`; CSRF 403; rate limit 429; export v2 | `reports/validation/FINAL_GATE.md` |

**Histórico:** el baseline inicial de Fase 0 registró 53 tests / 7 archivos. La implementación de intel/AI/security/store añadió tests hasta 98/15. La incorporación de `tests/intel-api.test.ts` y `tests/cases-api.test.ts` (más tests añadidos en `intel.test.ts`/`security-policy.test.ts`) deja el total real en **128 tests / 21 archivos**.

### 1.1 Re-ejecución de referencia

- Fecha: **2026-12-04**.
- Invocación sin binarios `.bin` (instalación `--no-bin-links`):
  `node node_modules/vitest/vitest.mjs run --coverage`,
  `node node_modules/typescript/bin/tsc --noEmit`,
  `node node_modules/eslint/bin/eslint.js .`,
  `node node_modules/next/dist/bin/next build`.
- Resultado: 19/19 archivos, 128 tests, exit 0 en typecheck/lint/build, audit 0.
- Informe completo y matriz AC: `reports/validation/FINAL_GATE.md`.

---

## 2. TESTS POR ARCHIVO

| Archivo | Tests | Dominio |
| :--- | :--- | :--- |
| `tests/escape.test.ts` | 7 | `esc`, Telegram parser, XML, size cap |
| `tests/security-policy.test.ts` | 6 | allowlist/SSRF |
| `tests/security-headers.test.ts` | 4 | CSP, headers, CSRF, rate limit |
| `tests/intel.test.ts` | 16 | normalize, provenance, fusión, grafo, alertas, reporte, registry |
| `tests/intel-api.test.ts` | 4 | validación HTTP `/api/intel/*` |
| `tests/store.test.ts` | 4 | store JSONL + casos |
| `tests/cases-api.test.ts` | 8 | API HTTP de casos + export |
| `tests/ai-guard.test.ts` | 7 | prompt injection, citas, abstención |
| `tests/ai-unavailable.test.ts` | 1 | IA deshabilitada |
| `tests/strike-position.test.ts` | 3 | referencia de lugar sin jitter |
| `tests/cache.test.ts` | 6 | TTL/LRU |
| `tests/classify.test.ts` | 15 | clasificación |
| `tests/conflicts.test.ts` | 8 | teatros |
| `tests/fetcher.test.ts` | 3 | XML/Atom |
| `tests/hebrew.test.ts` | 8 | traducción |
| `tests/history.test.ts` | 3 | JSONL legado |
| `tests/schemas.test.ts` | 10 | Zod upstream |
| **TOTAL** | **113** | **17 archivos** |

---

## 3. INVENTARIO VERIFICADO

- **33 Route Handlers**:
  - Legacy (22): acled, alerts, alerts/stream, conflicts, crypto, drones, earthquakes, export, fires, flights, gdelt, health, history, markets, news, notams, oil, polymarket, regional-alerts, ships, strikes, telegram.
  - Intel (8): status, sources, records, provenance/:id, feed, alerts, graph, analyze.
  - Cases (3): cases, cases/:id, cases/:id/export.
- **UI:** dashboard `/`, replay `/replay`, workbench `/intelligence` (pestañas Overview/Fusion/Sources/Graph/Cases/AI).
- **Persistencia:** `DATA_DIR/intel-YYYYMMDD.jsonl`, `cases-YYYY-MM.jsonl`, `ai-audit-YYYYMM.jsonl`; sin `DATA_DIR`, memoria.
- **Seguridad:** CSP nonce/headers/CSRF/rate limit en `proxy.ts`; allowlist en `upstream-policy.ts`; `readTextWithLimit`; SSE heartbeat/30 min; Telegram 4/2 MiB/8 probes; AIS backoff.
- **Fusión/grafo:** reglas deterministas, confianza `null`; grafo `record/entity/source` con `evidenceIds`.
- **IA:** Ollama/OpenAI-compatible local, Zod, citas, abstención, auditoría.
- **Casos:** snapshots con `revision`/`history`; export md/json/csv/geojson.

---

## 4. REPRODUCCIÓN

```bash
node -v                 # v22.x
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run verify
npm audit --omit=dev --audit-level=high
```

Para una verificación aislada:

```bash
npm test -- tests/escape.test.ts tests/security-policy.test.ts tests/security-headers.test.ts
npm test -- tests/intel.test.ts tests/store.test.ts
npm test -- tests/ai-guard.test.ts tests/ai-unavailable.test.ts tests/strike-position.test.ts
```

---

## 5. EVIDENCIA DE RUNTIME

- `reports/validation/SMOKE.md`: primera pasada de servidor de producción con `DATA_DIR` temporal; CSP/nonce, 65 fuentes, caso/nota/export/provenance, UUID inválido 400, CSRF 403.
- `reports/validation/FINAL_GATE.md` (2026-12-04): re-ejecución completa con `next start`; feed con 119 registros / 33 correlaciones, 65 fuentes, IA `configured:false`, 503 `no_local_model`, export `schemaVersion:2`, rate limit 429 con `Retry-After`, 128 tests.
- `reports/validation/UI_MATRIX.md`: 1440 real; 768/375 por reglas CSS, pendiente viewport real/CDP; estados y ARIA revisados; contraste automático pendiente.
- `reports/benchmarks/README.md`: presupuestos, sin benchmarks formales medidos.

## 6. WARNINGS CONOCIDOS

- 15 warnings de ESLint en `ConflictMap.tsx` (11 `react-hooks/exhaustive-deps`, 4 `no-unused-expressions`); no bloqueantes.
- `SECURITY_AUDIT.md` marca VULN-013 (`fonts.googleapis.com`) como `OPEN`, pero `grep` no encuentra fuentes externas en `src/`: la fuente ya está autoalojada. Pendiente actualizar el informe de auditoría (no el código).
- Sin umbral de cobertura configurado (52% de statements en `src/lib/**`).

---

## 7. BRECHAS DEL BASELINE

1. ~~No hay tests HTTP de `/api/intel/*` ni `/api/cases/*`.~~ Cubierto por `tests/intel-api.test.ts` (4) y `tests/cases-api.test.ts` (8), más smoke de `/api/intel/*`.
2. No hay test automatizado de sumideros Leaflet (AC-02); solo inspección manual de `ConflictMap.tsx`/`replay/page.tsx`.
3. No hay test automatizado de export (SSRF/schema v2); el smoke de `FINAL_GATE.md` verificó `Host: attacker.example` → 200 v2 y la estructura del GeoJSON.
4. No hay tests de degradación 503/stale, SSE, Telegram, AIS (AC-09..AC-12).
5. No hay auditoría UI registrada 375/768/1440 en este gate (AC-29).
6. No hay hash chain ni verificación de integridad (PLANNED, declarado).
7. No hay control optimista de casos (`409`; PLANNED, declarado).

---

## 8. CONCLUSIÓN

El baseline actual es **verde en typecheck (0), lint (0 errores/15 warnings), 128 tests, build y dependencias (0)**, y ya cubre la integración HTTP de `/api/intel/*` y `/api/cases/*`, el export v2 y el smoke de seguridad de cabeceras/CSRF/rate limit. **No cubre** AC-02 (sumideros), AC-09..AC-12 (degradación/SSE/Telegram/AIS) ni AC-29 (UI), y `SECURITY_AUDIT.md` sigue `BLOCKED`. No se debe declarar release sin cerrar esas brechas y la verificación de `@redteam-auditor`. Detalle: `reports/validation/FINAL_GATE.md`.
