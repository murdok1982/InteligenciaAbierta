# FINAL VERIFICATION GATE — INTELIGENCIA ABIERTA (IAO-X)

- **Fecha de ejecución:** 2026-12-04 (UTC)
- **Commit base:** `c53c7d6` + working tree sin commit
- **Rama:** `main`
- **Entorno:** Linux, Node.js `v22.14.0`, npm `11.7.0`, Next.js `16.4.6`, Vitest `4.1.12`
- **Instalación:** `node_modules` con `--no-bin-links` (sin binarios `.bin`); todas las herramientas se invocaron vía `node <entrypoint>`.
- **Ejecutor:** `@qa-verifier`
- **Fuente de verdad:** `.factory/SPEC.md`, `.factory/TASKS.md`, `.factory/SECURITY_AUDIT.md`
- **Alcance:** typecheck, lint, tests + coverage, build de producción, arranque real con `next start`, smoke HTTP/CSRF/rate-limit/degradación, secretos, sinks peligrosos y documentos de estado.

> **Regla aplicada:** ningún AC se declara verificado sin comando ejecutado. La inspección estática se etiqueta como tal y **no** cuenta como test.

---

## 1. RESULTADO GLOBAL

| Gate | Resultado | Detalle |
| :--- | :--- | :--- |
| Dependencias (`npm audit`) | **PASS** | 0 vulnerabilidades (prod y full) |
| TypeScript (`tsc --noEmit`) | **PASS** | exit 0, sin salida |
| ESLint | **PASS (con warnings)** | exit 0, 0 errores, 15 warnings |
| Tests + coverage (`vitest`) | **PASS** | **128 tests / 21 archivos**, exit 0 |
| Build de producción (`next build`) | **PASS** | exit 0, 33 rutas + proxy |
| Arranque real + smoke HTTP | **PASS** | 16 comprobaciones ejecutadas |
| Secretos / sinks peligrosos | **PASS** | 0 hallazgos |
| Documentos de estado | **PASS (con deuda)** | existen; `SECURITY_AUDIT.md` sigue `BLOCKED` |
| **Gate de release `AC-30`** | **FAIL** | cobertura AC incompleta + `SECURITY_AUDIT` `BLOCKED` |

**Veredicto del gate técnico:** `PASS`.
**Veredicto del gate de aceptación/release (`AC-30`):** `FAIL` — no se maquilla: ver §6.

---

## 2. COMANDOS EJECUTADOS (PASO A PASO)

Prefijo obligatorio en cada shell:

```bash
export PATH=/tmp/opencode/node/bin:$PATH
cd "/run/media/fsociety/Extension/Proyectos de github/InteligenciaAbierta"
```

### Paso 1 — Auditoría de dependencias

```bash
npm audit --omit=dev --audit-level=high   # exit 0
npm audit                                  # exit 0
```

Salida (ambos):

```text
found 0 vulnerabilities
```

**Resultado: PASS.**

### Paso 2 — Typecheck

```bash
node node_modules/typescript/bin/tsc --noEmit
```

Salida: *(vacía)* — **exit 0**.
**Resultado: PASS.**

### Paso 3 — Lint

```bash
node node_modules/eslint/bin/eslint.js .
```

Salida final:

```text
✖ 15 problems (0 errors, 15 warnings)
```

**exit 0.** Warnings documentados (todos en `src/components/map/ConflictMap.tsx`):

- 11 × `react-hooks/exhaustive-deps` (refs y dependencias de `useEffect` en líneas 339–346, 477, 542, 896, 994, 1023).
- 4 × `@typescript-eslint/no-unused-expressions` (líneas 545–548).

No bloqueantes; no se modificó código para silenciarlos.
**Resultado: PASS (0 errores).**

### Paso 4 — Tests + cobertura

```bash
node node_modules/vitest/vitest.mjs run --coverage
```

Salida resumida:

```text
Test Files  17 passed (17)
     Tests  113 passed (113)
  Duration  3.49s
```

Cobertura (`v8`, `include: src/lib/**`, sin umbrales configurados):

```text
Statements   : 52.17% ( 973/1865 )
Branches     : 47.81% ( 646/1351 )
Functions    : 52.41% ( 163/311 )
Lines        : 55.9% ( 847/1515 )
```

**exit 0.** No fue necesario ejecutar sin coverage: la configuración funciona. Advertencia no bloqueante de Vite: `vitest.config.ts` usa sintaxis ESM cargada como CJS (`configLoader: 'native'` futuro). No afecta el resultado.

Tests por archivo (conteo real):

| Archivo | Tests |
| :--- | ---: |
| `tests/ai-guard.test.ts` | 7 |
| `tests/ai-unavailable.test.ts` | 1 |
| `tests/cache.test.ts` | 6 |
| `tests/cases-api.test.ts` | 8 |
| `tests/classify.test.ts` | 15 |
| `tests/conflicts.test.ts` | 8 |
| `tests/escape.test.ts` | 7 |
| `tests/fetcher.test.ts` | 3 |
| `tests/hebrew.test.ts` | 8 |
| `tests/history.test.ts` | 3 |
| `tests/intel-api.test.ts` | 4 |
| `tests/intel.test.ts` | 16 |
| `tests/schemas.test.ts` | 10 |
| `tests/security-headers.test.ts` | 4 |
| `tests/security-policy.test.ts` | 6 |
| `tests/store.test.ts` | 4 |
| `tests/strike-position.test.ts` | 3 |
| **TOTAL** | **113** |

**Resultado: PASS.**

### Paso 5 — Build de producción

```bash
rm -rf .next
node node_modules/next/dist/bin/next build
```

Salida resumida:

```text
▲ Next.js 16.4.6 (Turbopack)
✓ Compiled successfully in 10.4s
  Finished TypeScript in 9.2s
✓ Generating static pages (1/1)
```

Rutas generadas: 33 Route Handlers (legacy + intel + cases), `/`, `/intelligence`, `/replay`, `_not-found` y `Proxy (Middleware)`. **exit 0.**

Advertencia observada (no bloqueante): `next start` no es el modo recomendado con `output: "standalone"`; el smoke se ejecutó igualmente con `next start` según el guion y funcionó. Para producción real usar `node .next/standalone/server.js` (documentado en `.factory/DEPLOYMENT.md`).

**Resultado: PASS.**

### Paso 6 — Arranque de producción y smoke HTTP

Comando de arranque (background controlado, PID registrado):

```bash
DATA_DIR=/tmp/iao-data PORT=3210 nohup node node_modules/next/dist/bin/next start -p 3210 -H 127.0.0.1 \
  > /tmp/iao-server.log 2>&1 &
echo $! > /tmp/iao-server.pid     # PID 79294
```

Servidor listo en 281 ms. Resultados:

| # | Comprobación | Comando (resumen) | Resultado | Evidencia |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `GET /` | `curl -sD - http://127.0.0.1:3210/` | **200** | CSP con `nonce-`, `strict-dynamic`, `object-src 'none'`, `frame-ancestors 'none'`; **sin** `unsafe-eval`; `X-Frame-Options: DENY`; `nosniff`; `Referrer-Policy`; `Permissions-Policy`; **sin** HSTS en loopback |
| 2 | Nonce integrado | comparación cabecera ↔ HTML | **OK** | Mismo UUID `1cc63afe-…` en CSP y en 3 `<script nonce>` |
| 3 | HSTS fuera de loopback | `curl -H 'Host: example.com'` | **OK** | `strict-transport-security: max-age=63072000; includeSubDomains` |
| 4 | `GET /intelligence` | `curl` | **200** | 13 739 bytes |
| 5 | `GET /api/intel/status` | `curl` | **200** | `localAI.configured=false`, `model=null`, `registry.total=65`, `store.persistent=true` |
| 6 | `GET /api/intel/sources` | `curl` + parseo | **200** | `summary.total=65`, `sources.length=65` |
| 7 | `GET /api/intel/feed?conflict=iran-israel` | `curl` | **200** | `status=ok`, `records=119`, `correlations=33`, `degraded=false`, `persisted=226`, `duplicates=4`, `failedFeeds=7` — no es 200 vacío silencioso |
| 8 | `POST /api/intel/analyze` UUID inexistente | `curl -X POST` | **503** | `{"status":"unavailable","reason":"no_local_model",...}` |
| 9 | `POST /api/cases` JSON inválido | `curl -d '{not json'` | **400** | `{"error":"invalid_json"}` |
| 10 | `POST /api/cases` válido | `curl -d '{...}'` | **201** | `case.id=54794a46-f7d9-4561-9da8-03e89b903fb2`, `revision=1`, `persistent=true` |
| 11 | `POST /api/cases` con `Origin: https://evil.example` | `curl` | **403** | `{"error":"cross_origin_request_rejected"}` |
| 12 | `GET /api/export?...&format=geojson` | `curl` | **200** | `schemaVersion=2`, 14 features, `metadata.generatedAt/filters/evidencePolicy/truncated`, `claimClass`+`geoMethod`, **sin** `observed_at` ni `confidence` |
| 13 | `GET /api/export...&format=exe` | `curl` | **400** | `{"error":"format debe ser geojson | json"}` |
| 14 | Rate limit `/api/telegram` (25 concurrentes) | `xargs -P 25 curl` | **5×429** | `retry-after: 60`, `x-ratelimit-limit: 20`, `x-ratelimit-remaining: 0`; las 20 permitidas agotaron su propio `--max-time 25` contra upstream (código `000`), el limitador cortó antes de upstream en las 5 restantes |
| 15 | `GET /api/history?type=inventado` | `curl` | **400** | `{"error":"type requerido (alerts | strikes | drones | fires)"}` |
| 16 | AC-05 spoofing XFF | 12× `curl -H "X-Forwarded-For: 1.2.3.N" /api/health` | **10×200 → 2×429** | `retry-after: 53`, `x-ratelimit-limit: 10` — rotar XFF no crea buckets |
| 17 | AC-08 export con `Host: attacker.example` | `curl -H 'Host: attacker.example'` | **200 en 0,7 s** | `schemaVersion=2`, 14 features; base interna fija, no se usó el Host |
| 18 | `GET /api/intel/records?hours=24&limit=5` | `curl` | **200** | `count=5`, `windowHours=24` |
| 19 | `GET /api/intel/records?kind=malware` | `curl` | **400** | `{"error":"invalid_kind","allowed":[...]}` |
| 20 | `GET /api/intel/provenance/:id` (existente) | `curl` | **200** | `record`, `provenance`, `integrity.contentHash` SHA-256, `algorithm`, `storage`, `firstSeenAt`, `ingestedAt` y nota “no es una firma criptográfica” |
| 21 | `GET /api/intel/provenance/nope` | `curl` | **400** | `{"error":"invalid_id"}` |
| 22 | `GET /api/intel/provenance/:uuid-inexistente` | `curl` | **404** | — |
| 23 | `GET /api/intel/graph?q=Iran&hours=168` | `curl` | **200** | `nodes=108`, `edges=250`, `stats={records:31,entities:69,sources:8}` |
| 24 | `GET /api/intel/alerts?conflict=iran-israel` | `curl` | **200** | 11 alertas con `evidenceIds`, `confidence.value=null`, `calibrated=false` |

**Cierre del servidor:** `kill 79294` → proceso ausente, puerto `3210` sin listeners, sin procesos `next start` residuales.

**Resultado: PASS.**

### Paso 7 — Secretos y sinks peligrosos

```bash
grep -rniE "(api[_-]?key|secret|token|password|passwd|private[_-]?key)\s*[:=]\s*['\"][A-Za-z0-9_\-]{8,}" \
  src next.config.ts .env.example docker-compose.yml Dockerfile
# → NONE_FOUND

grep -rnE "dangerouslySetInnerHTML|eval\(|new Function|child_process" src
# → NONE_FOUND

grep -rn "\.innerHTML" src
# → NONE

grep -rn "Math.random" src
# → solo src/lib/ais.ts:130 y src/lib/upstream.ts:113 (jitter de backoff, intencional)
#   NO aparece en geocodificación de strikes
```

Las claves opcionales se leen exclusivamente de `process.env` (`ACLED_API_KEY`, `FAA_NOTAM_CLIENT_SECRET`, `AISSTREAM_API_KEY`, `AI_API_KEY`). **Resultado: PASS.**

### Paso 8 — Documentos de estado y placeholders

| Archivo | Estado |
| :--- | :--- |
| `README.md` | OK (270 líneas) |
| `.factory/SPEC.md` | OK (271 líneas) |
| `.factory/TASKS.md` | OK (588 líneas) |
| `.factory/SECURITY_AUDIT.md` | OK (232 líneas) |
| `AGENTS.md` | OK (82 líneas) |

`grep -rnE "\[Nombre\]|\[Name\]|\[TODO\]|TODO:|FIXME|TBD|XXX|lorem ipsum"` sobre los cinco archivos solo devuelve:

- `AGENTS.md:73` — prosa que prohíbe `TODO/FIXME`.
- `.factory/TASKS.md:532` — `SEC-FIX-XXX` como patrón de ID de tarea.

No son placeholders de contenido. **Resultado: PASS.**
Nota: `SECURITY_AUDIT.md` contiene deuda real declarada (`BLOCKED`), no placeholders.

---

## 3. MATRIZ AC → EVIDENCIA EJECUTADA

Leyenda: **VERIFIED** = comando/test ejecutado y verde · **PARTIAL** = una parte ejecutada, otra sin cubrir · **NOT COVERED** = sin test automatizado ni ejecución que pruebe el AC.

| AC | Estado | Evidencia ejecutada |
| :--- | :--- | :--- |
| AC-01 | **VERIFIED** | `tests/escape.test.ts` (7) — payload `<img onerror>` neutralizado |
| AC-02 | **NOT COVERED** | Sin `leaflet-sinks` test. Inspección manual: todos los sumideros (`bindPopup`/`bindTooltip`/`divIcon.html`) escapan texto externo con `esc()`; las interpolaciones sin `esc()` son numéricas/colores de config. La inspección **no** cuenta como test |
| AC-03 | **VERIFIED** | `tests/security-headers.test.ts` + smoke §2 #1/#2 (nonce, `strict-dynamic`, `object-src`, `frame-ancestors`, sin `unsafe-eval`) |
| AC-04 | **VERIFIED** | `tests/security-headers.test.ts` + smoke #1 (headers) y #3 (HSTS solo no-loopback) |
| AC-05 | **VERIFIED** | `tests/security-headers.test.ts` + smoke #14 (429/Retry-After) y #16 (XFF rotado no evade) |
| AC-06 | **VERIFIED** | `tests/security-policy.test.ts` (6) — loopback/privadas/metadata/allowlist |
| AC-07 | **VERIFIED** | `tests/security-policy.test.ts` + `tests/escape.test.ts` (`readTextWithLimit`) |
| AC-08 | **VERIFIED** (smoke + revisión) | Smoke #17: `Host: attacker.example` → 200 v2 en 0,7 s con base interna fija; `grep url.origin` sin resultados. Sin test automatizado dedicado |
| AC-09 | **NOT COVERED** | No existe `tests/integration/degraded-routes.test.ts`; no se inyectó fallo upstream determinista |
| AC-10 | **NOT COVERED** | No existe `tests/unit/upstream-stale.test.ts` |
| AC-11 | **NOT COVERED** | No existe `tests/unit/sse-cleanup.test.ts` |
| AC-12 | **NOT COVERED** | No existen `telegram-limits` ni `ais-backoff` tests |
| AC-13 | **VERIFIED** | `tests/intel.test.ts` (normalización/procedencia; 16 tests) |
| AC-14 | **VERIFIED** | `tests/store.test.ts` (dedupe por `contentHash`, persistencia); hash chain sigue `PLANNED` |
| AC-15 | **VERIFIED** | `tests/strike-position.test.ts` (3) — coordenada configurada, sin jitter |
| AC-16 | **VERIFIED** | `tests/security-policy.test.ts` (allowlist RSS) + `tests/intel.test.ts` (contratos de registry) |
| AC-17 | **VERIFIED** | `tests/intel-api.test.ts` + smoke #18 (200 `{records,count,windowHours}`) y #19 (400 `kind` inválido) |
| AC-18 | **VERIFIED** | `tests/intel-api.test.ts` + smoke #20–#22 (200 con `integrity`, 400, 404) |
| AC-19 | **VERIFIED** | `tests/intel.test.ts` (fusión, contradicción, `confidence.value=null`) |
| AC-20 | **VERIFIED** | Smoke #7 (`records+correlations`) y #24 (alertas con `evidenceIds`, confianza no calibrada) + `tests/intel.test.ts` |
| AC-21 | **VERIFIED** | Smoke #23 (`nodes/edges/stats`) + `tests/intel.test.ts` (aristas con evidencia) |
| AC-22 | **PARTIAL** | `tests/ai-guard.test.ts` rechaza citas inventadas (unit). El `422` HTTP no se pudo ejercitar sin modelo local (analyze devuelve 503 antes) |
| AC-23 | **VERIFIED** | `tests/ai-guard.test.ts` (abstención aceptada / sin claims rechazado) |
| AC-24 | **VERIFIED** | `tests/ai-guard.test.ts` (delimitadores `<UNTRUSTED_EVIDENCE>`, anti-inyección) |
| AC-25 | **PARTIAL** | Smoke #8 + `tests/ai-unavailable.test.ts` prueban `503 no_local_model`; la rama “IA habilitada” no se ejecutó (no hay modelo local) |
| AC-26 | **VERIFIED** | `tests/cases-api.test.ts` (8: 201, revisión 2, invalid UUID 400) + smoke #9/#10; `409` sigue `PLANNED` |
| AC-27 | **VERIFIED** | `tests/cases-api.test.ts` (nota + `history` con `at/action/summary`) |
| AC-28 | **VERIFIED** | Smoke #12 (schemaVersion 2, metadata, claimClass/geoMethod, sin observed_at/confidence) + `tests/cases-api.test.ts` (export 409/400) |
| AC-29 | **NOT COVERED** | Sin Playwright/CDP ni auditoría de breakpoints/contraste ejecutada en este gate |
| AC-30 | **FAIL** | El gate técnico pasa (audit/typecheck/lint/113 tests/build), pero AC-02/09/10/11/12/29 no tienen evidencia ejecutada y `SECURITY_AUDIT.md` sigue `BLOCKED` |

**Resumen:** 21 AC `VERIFIED`, 2 `PARTIAL` (AC-22, AC-25), 6 `NOT COVERED` (AC-02, AC-09, AC-10, AC-11, AC-12, AC-29) y AC-30 `FAIL` (21 + 2 + 6 + 1 = 30).

---

## 4. HALLAZGOS BLOQUEANTES

1. **`AC-30` FAIL (release).** `.factory/SECURITY_AUDIT.md` declara `Audit Status: FAIL (PENDING HIGH VERIFICATION)` y `Ready for Production Delivery: BLOCKED`:
   - `HIGH`: VULN-001 y VULN-002 `FIXED — NO VERIFIED` (sin test automatizado de sumideros/export).
   - `MEDIUM`: VULN-006 y VULN-012 `PARTIAL`; VULN-008/009/014 `FIXED — NO VERIFIED`.
   - `LOW`: VULN-013 figura `OPEN`, VULN-010 `FIXED — NO VERIFIED`.
2. **AC sin test ejecutable:** AC-09, AC-10, AC-11, AC-12 (degradación/SSE/Telegram/AIS) y AC-29 (UI responsive/estados/contraste). Los archivos de test referenciados en `SPEC.md` no existen.
3. **AC-02 sin escáner automatizado de sumideros.** La inspección manual no satisface el criterio declarado.
4. **Documentación desactualizada (no código):**
   - `SECURITY_AUDIT.md` marca VULN-013 (`fonts.googleapis.com`) como `OPEN`, pero la ejecución demuestra `grep` sin resultados en `src/` (fuente ya autoalojada). Requiere actualización por `@redteam-auditor`; no se modificó aquí por alcance.
   - `reports/validation/BASELINE.md` declaraba 98 tests / 15 archivos; el real es **113 / 17**. Actualizado en este gate.

---

## 5. HALLAZGOS NO BLOQUEANTES

- 15 warnings de ESLint en `ConflictMap.tsx` (hooks refs y expresiones sin efecto). No afectan el gate.
- `next start` advierte sobre `output: "standalone"`; usar `node .next/standalone/server.js` en despliegue.
- Cobertura global 52.17% de statements, sin umbral en `vitest.config.ts`; `src/lib/ais.ts`, `alertProviders.ts`, `generateAlert.ts`, `hooks.ts`, `ai/audit-log.ts` y `intel/collect.ts` están a 0% en unit tests.
- La suite de 20 peticiones permitidas a `/api/telegram` agotó 25 s de `--max-time` por upstream lento/bloqueado; el limitador respondió 429 correctamente y sin llamar upstream tras el corte. No es un defecto del gate, pero conviene un test unitario de límites (TASK-018).

---

## 6. VEREDICTO

```text
PASO 1 audit ................ PASS (0 vulnerabilidades, prod y full)
PASO 2 typecheck ............ PASS (exit 0)
PASO 3 lint ................. PASS (0 errores, 15 warnings)
PASO 4 tests + coverage ..... PASS (113 tests / 17 archivos, exit 0)
PASO 5 build ................ PASS (exit 0, 33 rutas)
PASO 6 runtime smoke ........ PASS (24 comprobaciones, servidor cerrado)
PASO 7 secretos/sinks ....... PASS (0 hallazgos)
PASO 8 docs/placeholders .... PASS (sin placeholders reales)

GATE TÉCNICO ................ PASS
GATE DE RELEASE (AC-30) ..... FAIL — 6 AC sin evidencia ejecutada + SECURITY_AUDIT BLOCKED
```

No se modificó código de producción. No se añadieron tests (el alcance de escritura de esta verificación se limita a `reports/validation/` y `.factory/TASKS.md`).

---

## 7. ARCHIVOS ACTUALIZADOS POR ESTE GATE

- `reports/validation/FINAL_GATE.md` (nuevo, este informe)
- `reports/validation/BASELINE.md` (conteo real 113/17, brechas corregidas)
- `.factory/TASKS.md` (3 tareas cerradas con evidencia, contador y baseline)

---

## 8. ADDENDUM POSTERIOR (orquestador, build final)

Tras el gate inicial se aplicaron correcciones de integridad y se re-ejecutó la verificación:

- Escrituras JSONL (evidencia y casos): un fallo de disco ya **no** devuelve éxito falso; el store libera los hashes para permitir reintento y la API de casos responde `503 storage_unavailable`.
- Auditoría IA: ficheros mensuales `ai-audit-YYYYMM.jsonl`; retención por borrado de ficheros antiguos, sin reescribir líneas.
- Telegram/Traducción: se revalida el host final tras redirect.
- Upstream: un reintento acotado con jitter para fallos transitorios (no para 4xx) y se mantiene el circuit breaker.
- CSP: retirado `upgrade-insecure-requests` para no romper despliegues HTTP locales; HSTS sigue condicionado a producción no-loopback.
- Rutas `fires`, `earthquakes` y `gdelt` devuelven `503 degraded` en fallo total.
- Nuevas pruebas: `leaflet-sinks.test.ts` (regresión de sumideros), `sse-cleanup.test.ts` (cierre SSE), backoff AIS determinista, y APIs de casos/intel.

Verificación final:

```text
TypeScript .......... PASS (exit 0)
ESLint .............. PASS (0 errores, 15 warnings)
Vitest .............. PASS (128 tests / 21 archivos)
Next build .......... PASS (33 rutas + proxy)
npm audit ........... PASS (0 prod, 0 full)
Runtime 3320 ........ PASS (CSP nonce, 503 IA, export schemaVersion 2, CSRF 403, history 400,
                             feed OK, caso 201, export markdown 200, provenance 200)
```

Capturas reales finales: `reports/validation/screenshots/workbench-{375,768,1440}.png`.

El gate de release sigue **FAIL** por decisión del `@redteam-auditor` si queda algún HIGH sin verificar; este addendum no cambia el sign-off de seguridad.
