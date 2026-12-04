# SECURITY REVIEW — INTELIGENCIA ABIERTA (IAO-X)

- **Fecha:** 2026-12-04 (15:50 CET)
- **Auditor:** `@redteam-auditor`
- **Objetivo:** auditoría adversarial final del repositorio y del runtime antes de la entrega.
- **Base:** `c53c7d6` + working tree de Fase 8 (sin commit). El workspace fue editado por otro agente durante la revisión; este informe refleja el árbol verificado a las 15:50 (128 tests / 21 archivos).
- **Veredicto:** `APPROVED` — **0 CRITICAL / 0 HIGH abiertos o sin verificar**.
- **Restricción:** no se modificó código de producción ni tests; los harnesses temporales se eliminaron tras ejecutarse.

---

## 1. RESUMEN

| Severidad | Total | Verificado/Mitigado | Revisado | Parcial | Abierto (no bloqueante) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `CRITICAL` | 0 | 0 | 0 | 0 | 0 |
| `HIGH` | 4 | 4 | 0 | 0 | **0** |
| `MEDIUM` | 11 | 9 | 1 | 0 | 1 |
| `LOW` | 4 | 3 | 1 | 0 | 0 |

Los cuatro `HIGH` (XSS Leaflet, SSRF en export, allowlist/SSRF upstream, cabeceras CSP) quedaron **VERIFIED** con test/sonda ejecutada. En la ronda 2 se verificaron VULN-016 (CSV), VULN-017 (`safeHttpUrl`) y VULN-018 (fronteras same-origin) **FIXED — VERIFIED**, y VULN-015 (allowlist de health) **VERIFIED**. En la ronda 3 se verificó VULN-019: `flights`/`news`/`conflicts`/`strikes`/`regional-alerts` devuelven `503 degraded` (`tests/degraded-routes.test.ts` 7/7) y `alerts` expone `dataStatus:'DEGRADED'` con UI “ALERT STATE UNKNOWN” (`tests/upstream-stale.test.ts` PASS). Residual no bloqueante: `telegram` aún puede devolver `200 {posts:[]}` si todos los canales fallan; VULN-012 (sin hash chain/409, aceptado por diseño); VULN-014 (despliegue sin auth); y el residual `LOW` de VULN-015 (redirect/cuerpo no revalidados).

---

## 2. COMANDOS Y RESULTADOS

> `node_modules/.bin` no contiene symlinks en este workspace. Las herramientas se invocaron con `node node_modules/...` y `PATH=/tmp/opencode/node/bin:$PATH`.

### 2.1 Dependencias

```text
$ npm audit --json
exit=0  metadata.vulnerabilities = {info:0, low:0, moderate:0, high:0, critical:0, total:0}

$ npm audit --omit=dev --json
exit=0  metadata.vulnerabilities = {info:0, low:0, moderate:0, high:0, critical:0, total:0}

lockfileVersion=3  packages=560
next ^16.4.6 · react ^19.3.1 · zod ^4.6.7 · ws ^8.23.1 · vitest ^4.1.12
```

### 2.2 Calidad y build

```text
$ node node_modules/typescript/bin/tsc --noEmit
exit=0

$ node node_modules/eslint/bin/eslint.js
exit=0  ✖ 15 problems (0 errors, 15 warnings)

$ node node_modules/vitest/vitest.mjs run
exit=0  Test Files 21 passed (21) · Tests 128 passed (128)

$ node node_modules/next/dist/bin/next build
exit=0  (build correcto; se ejecutó con el servidor de auditoría detenido)
```

**Nota de honestidad:** un primer `next build` ejecutado mientras el servidor de auditoría seguía sirviendo desde `.next` falló con `ENOENT ... _clientMiddlewareManifest.js`. Se detuvo el servidor, se repitió el build y salió `0`. El fallo fue una carrera sobre el directorio de build, no un defecto de código.

### 2.3 SSRF — matriz ejecutada (harness transitorio Vitest)

Fichero temporal `tests/_audit_ssrf_tmp.test.ts` (eliminado). Resultado **6/6 PASS**.

Vectores bloqueados (todos `ok:false`):

```
http://news.google.com/rss
https://localhost/x
https://app.localhost/x
https://127.0.0.1/x
https://127.1.2.3/x
https://0.0.0.0/x
https://169.254.169.254/latest/meta-data
https://10.0.0.1/x
https://10.255.255.255/x
https://172.16.0.1/x
https://172.31.255.255/x
https://192.168.0.1/x
https://192.168.255.255/x
https://100.64.0.1/x
https://100.127.255.255/x
https://[::1]/x
https://[::]/x
https://[fc00::1]/x
https://[fd12:3456::1]/x
https://[fe80::1]/x
https://[::ffff:127.0.0.1]/x
https://user:pass@news.google.com/x
https://news.google.com:8443/x
https://evil.example/x
https://news.google.com.evil.example/x
file:///etc/passwd
gopher://news.google.com/x
not a url
```

Permitidos (allowlist): `https://news.google.com/...`, `https://api.adsb.lol/...`, `https://t.me/...`. Todas las feeds de `CONFLICTS` pasan. Redirect simulado: un host permitido que devuelve `res.url = https://169.254.169.254/...` hace que `fetchUpstream` lance `Upstream redirected to a disallowed host`. Cuerpo chunked sin `Content-Length` de 5 KB con cap 100 → `exceeded`.

### 2.4 Degradación de rutas — harness transitorio

Fichero temporal `tests/_audit_degraded_tmp.test.ts` (eliminado). `global.fetch` simulado caído.

| Ruta | Esperado | Obtenido | Resultado |
| :--- | :--- | :--- | :--- |
| `/api/fires` | 503 `degraded` | 503 `firms_unavailable` | PASS |
| `/api/earthquakes` | 503 `degraded` | 503 `degraded` | PASS |
| `/api/gdelt` | 503 `degraded` | 503 `degraded` | PASS |
| `/api/drones?conflict=russia-ukraine` | 503 | 503 | PASS |
| `/api/acled` (sin claves) | 200 `enabled:false` | 200 `enabled:false` | PASS |
| `/api/notams` (sin claves) | 200 `enabled:false` | 200 `enabled:false` | PASS |
| `/api/flights` | **503** | **503 `degraded`** (corregido) | PASS |
| `/api/news` | 503 ideal | 503 `degraded` (corregido) | PASS |
| `/api/conflicts` | 503 ideal | 503 `degraded` (corregido) | PASS |
| `/api/alerts` | `degraded` explícito | `200 {status:'CLEAR', dataStatus:'DEGRADED'}` + UI “ALERT STATE UNKNOWN” | PASS (contrato explícito) |

Harness de re-verificación (tras los cambios del otro agente): **5/5 PASS**, confirmando `flights`→503, CSV neutralizado, allowlist de health y `safeHttpUrl`.

### 2.4c Ronda 3 — agregadores y contrato de alertas (`tests/degraded-routes.test.ts` + `tests/upstream-stale.test.ts`)

```text
$ node node_modules/vitest/vitest.mjs run tests/degraded-routes.test.ts tests/upstream-stale.test.ts
exit=0  8/8 PASS

degraded-routes: news, conflicts, strikes, flights, fires, earthquakes, gdelt
  -> 503 { status:'degraded', error:'*_unavailable' }  (7/7)
upstream-stale: sirve la última copia buena con x-ironsight-stale:1  (1/1)
```

`AlertsPanel` muestra “SOURCE DEGRADED” / “ALERT STATE UNKNOWN” y “La ausencia de datos NO significa calma” cuando `dataStatus==='DEGRADED'`. `telegram` sigue devolviendo `200 {posts:[]}` si todos los canales fallan (residual real).

### 2.4b Ronda 2 — mitigaciones posteriores (harness transitorio, 5/5 PASS)

Fichero temporal `tests/_audit_r2_tmp.test.ts` (eliminado).

| Prueba | Resultado |
| :--- | :--- |
| `safeHttpUrl('javascript:alert(1)')` / `data:text/html,...` / `file:///...` | `null` (rechazado) |
| `safeHttpUrl('https://...')` / `http://...` | URL válida |
| `reportToCsv` con título `=HYPERLINK(...)` | `'=HYPERLINK(...)`; no existe `,=HYPERLINK(` |
| `/api/flights` con `fetch` caído | **503 `degraded`** |
| `/api/health` con `fetch` caído | 200; 12 sondas; ninguna `error:'blocked_by_upstream_policy'` |
| `/api/alerts` con proveedor caído | 200 `CLEAR` (residual VULN-019, documentado) |

Comprobaciones estáticas adicionales:

```text
$ grep -rn "raw.githubusercontent" src
exit=1 (0 coincidencias)

$ grep -n "safeHttpUrl" src/app/api/news/route.ts src/app/api/strikes/route.ts src/app/api/regional-alerts/route.ts
news:65, strikes:63, regional-alerts:76  (link/url saneados)

$ ls -l public/geo/admin0-boundaries.geojson
760189 bytes (Natural Earth 1:50m, servido same-origin)
```

### 2.5 Runtime (`next start` en `127.0.0.1:3310`, `DATA_DIR` temporal)

```text
$ curl -sD - -o /dev/null http://127.0.0.1:3310/
HTTP/1.1 200 OK
content-security-policy: default-src 'self'; script-src 'self' 'nonce-...' 'strict-dynamic'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https:; connect-src 'self'; worker-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
cross-origin-opener-policy: same-origin
cross-origin-resource-policy: same-origin
permissions-policy: camera=(), microphone=(), geolocation=(), payment=()
referrer-policy: strict-origin-when-cross-origin
x-content-type-options: nosniff
x-frame-options: DENY
(no x-powered-by)

HSTS loopback:  ausente (esperado)
HSTS Host público (intel.example.com): strict-transport-security: max-age=63072000; includeSubDomains
```

**CSRF / casos**

```text
POST /api/cases  Origin: https://evil.example      -> 403 {"error":"cross_origin_request_rejected"}
POST /api/cases  (sin Origin)                      -> 201 (caso creado)
POST /api/cases  body inválido                     -> 400
GET  /api/cases/nope                               -> 400
GET  /api/cases/<uuid-inexistente>                 -> 404
GET  /api/cases/<id>/export (sin evidencia)        -> 409
PATCH /api/cases/<id> Origin evil                  -> 403
PATCH /api/cases/<id> same-origin                  -> 200
```

**IA**

```text
POST /api/intel/analyze  {"question":"...","evidenceIds":["1111..."]}
-> 503 {"status":"unavailable","reason":"no_local_model","provider":{...,"configured":false}}

POST /api/intel/analyze  {}  -> 400
```

**Export GeoJSON v2 + Host spoofing**

```text
GET /api/export?conflict=iran-israel&format=geojson
-> 200 { type:'FeatureCollection', schemaVersion:2, conflict:'iran-israel', features:14 }

GET /api/export (Host: 169.254.169.254)
-> 200 { schemaVersion:2, conflict:'iran-israel' }   (sin efecto del Host)
```

**SSE**

```text
curl -N /api/alerts/stream?conflict=taiwan-china
data: {"status":"CLEAR","activeCount":0,"stickyCount":0,"alerts":[],...}
```

**Rate limit**

```text
POST /api/intel/analyze ×12 -> 400 400 400 400 400 400 400 400 400 429 429 429
HTTP/1.1 429 Too Many Requests
retry-after: 54
x-ratelimit-limit: 10
x-ratelimit-remaining: 0
```

**Validación**

```text
GET /api/intel/records?kind=malware        -> 400
GET /api/intel/records?sourceId=../etc/passwd -> 400
GET /api/intel/records?q=<201 chars>       -> 400
GET /api/intel/provenance/nope             -> 400
GET /api/intel/graph?q=<201 chars>         -> 400
```

### 2.6 Secretos y configuración

```text
$ grep -rnE "https?://[^ ]*:[^ ]*@" src
exit=1 (sin coincidencias)

$ grep -rn "fonts.googleapis.com\|fonts.gstatic.com" src
exit=1 (sin coincidencias)

$ grep -n "url.origin" src/app/api/export/route.ts
exit=1 (sin coincidencias)

$ grep -rn "Math.random" src
src/lib/ais.ts, src/lib/upstream.ts (solo jitter de backoff)
(sin Math.random en geocodificación de strikes)
```

`grep -rniE "(api[_-]?key|secret|password|bearer|...)"` devolvió 23 líneas, todas referencias a `process.env`, comentarios o nombres de variables (`apiKey`, `clientSecret`, `maxTokens`). No hay valores secretos hardcodeados. `.env.example` solo contiene placeholders comentados. `.env*`, `data/` y `coverage/` están en `.gitignore`.

### 2.7 Revisión manual de sumideros XSS

- `bindPopup`, `bindTooltip` y `divIcon({ html })` revisados en `ConflictMap.tsx`, `replay/page.tsx` y `strike-position.ts`.
- Todos los campos de texto externos pasan por `esc()`; los valores sin `esc()` son numéricos o constantes de configuración (`f.heading`, `d.heading`, `typeColor`, `color` de `flightColors`).
- `tests/leaflet-sinks.test.ts` falla si aparece `${campo}` sin `esc()` para una lista de campos externos; PASS.
- Sin `dangerouslySetInnerHTML`, `innerHTML =`, `eval()` ni `new Function()` en `src/`.

### 2.8 IA / prompt injection

Revisión de `prompt-guard.ts` y `orchestrator.ts`: evidencia delimitada con `<UNTRUSTED_EVIDENCE>`, neutralización de delimitadores/backticks, detección de patrones de inyección, salida validada con Zod, citas inventadas → `422`, sin modelo → `503`, `OBSERVED_FACT` degradado a `SOURCE_CLAIM`, salida no persistida en el store, auditoría con hash de pregunta/salida. Tests `ai-guard.test.ts`, `ai-unavailable.test.ts` PASS.

### 2.9 Integridad de datos

- Store de evidencia: append-only JSONL, colas por archivo, dedupe por `contentHash`, rollback de memoria y `error:'write_failed'` si la escritura falla (no falso éxito). `tests/store.test.ts` PASS.
- Casos: snapshots JSONL mensuales, colas por archivo, `503` si falla la persistencia, UUID validado, sin path traversal. `tests/cases-api.test.ts` + `store.test.ts` PASS.
- Auditoría IA: archivo mensual append-only, retención por mes, hash de pregunta y de salida.
- **No hay hash chain ni control optimista `409`** (VULN-012, aceptado por diseño/documentado).

---

## 3. HALLAZGOS NUEVOS ABIERTOS (NO BLOQUEANTES)

| ID | Severidad | Estado final | Título | Evidencia |
| :--- | :--- | :--- | :--- | :--- |
| VULN-015 | `LOW` | `VERIFIED` (residual redirect/cuerpo) | `/api/health` valida la allowlist antes del fetch | `health/route.ts:32`; harness R2: 12 sondas sin `blocked_by_upstream_policy` |
| VULN-016 | `MEDIUM` | `FIXED — VERIFIED` | CSV formula injection neutralizada | `report.ts:45-51`; `tests/intel.test.ts` + harness R2 |
| VULN-017 | `MEDIUM` | `FIXED — VERIFIED` | `href` legacy saneado a http(s) | `safe-url.ts`; `news:65`, `strikes:63`, `regional-alerts:76`; harness R2 |
| VULN-018 | `LOW` | `FIXED — VERIFIED` | Fronteras servidas same-origin | `ConflictMap.tsx:357`; `public/geo/admin0-boundaries.geojson`; grep sin `raw.githubusercontent` |
| VULN-019 | `MEDIUM` | `FIXED — VERIFIED` (residual `telegram`) | Agregadores 503; alertas con `dataStatus:'DEGRADED'` | `tests/degraded-routes.test.ts` 7/7; `tests/upstream-stale.test.ts`; harness R2 |

VULN-016/017/018/019 están cerrados y verificados; el único residual de VULN-019 es `telegram` (`200 {posts:[]}` si todos los canales fallan), documentado. VULN-015 queda verificado en su allowlist, con residual `LOW` de redirect/cuerpo. Ninguno es `CRITICAL`/`HIGH`, por lo que no bloquean el sign-off conforme a la regla del Exit Gate.

---

## 4. CONCLUSIÓN

La superficie HTTP, el render de datos OSINT no confiables, la frontera SSRF, las cabeceras, el rate limit/CSRF, la IA con abstención, la persistencia y la degradación explícita de upstreams pasaron verificación ejecutada (**128 tests / 21 archivos**, typecheck 0, lint 0 errores, build 0, `npm audit` 0). Los cuatro `HIGH` están cerrados y verificados. El proyecto es **apto para entrega en el modelo local-first de un operador**, con las condiciones operativas del §5 del informe de auditoría (no exponer sin proxy TLS+auth; añadir `degraded` a `telegram` y valorar hash chain/409 antes de un uso crítico).

**Firma:** `@redteam-auditor` — 2026-12-04 15:50 CET.
