# ESTRATEGIA DE PRUEBAS Y VERIFICACIÓN — IRONSIGHT / IAO-X

- **Estado:** `PARTIAL` — 128 tests / 21 archivos reportados PASS; typecheck OK; build OK; `npm audit` 0.
- **Runner:** Vitest 4.1.12, entorno `node`, alias `@ -> src`; `include: tests/**/*.test.ts`.
- **Fecha:** 2026-12-04.
- **Regla:** un AC solo se marca `[x]` si tiene test/comando ejecutado y aceptación; los unit tests de dominio no sustituyen un test HTTP del endpoint.

---

## 1. OBJETIVOS

1. Demostrar cada `AC-XX` con evidencia ejecutable.
2. Impedir regresiones de seguridad (XSS, SSRF, CSP, rate limit, prompt injection).
3. Verificar determinismo y no-invención (fechas, geo, confianza, citas).
4. Verificar degradación y límites (503, size cap, SSE, Telegram, AIS).
5. Mantener el ciclo rápido: sin red real, sin sleeps largos.

---

## 2. ESTADO REAL DE LA SUITE

| Archivo | Tests | Cubre |
| :--- | :--- | :--- |
| `tests/escape.test.ts` | 9 | `esc()`, parser Telegram, XML malformado, `readTextWithLimit` |
| `tests/security-policy.test.ts` | 5 | allowlist, HTTP, IP privadas/metadata, credenciales, puertos |
| `tests/security-headers.test.ts` | 4 | CSP nonce/headers, CSRF cross-origin, rate limit/spoofing |
| `tests/intel.test.ts` | 15 | normalize, provenance, calidad, fusión, grafo, alertas, reporte, registry |
| `tests/store.test.ts` | 4 | store JSONL (persistencia/dedupe/query) y casos (create/update/history) |
| `tests/ai-guard.test.ts` | 7 | prompt injection, delimitadores, citas inventadas, abstención, JSON inválido |
| `tests/ai-unavailable.test.ts` | 1 | sin modelo → `unavailable/no_local_model` |
| `tests/strike-position.test.ts` | 3 | referencia de lugar sin jitter, tooltip aproximado |
| `tests/cache.test.ts` | 6 | TTL/LRU legacy |
| `tests/classify.test.ts` | 15 | clasificación de alertas/aeronaves |
| `tests/conflicts.test.ts` | 8 | registro de teatros |
| `tests/fetcher.test.ts` | 3 | XML/Atom |
| `tests/hebrew.test.ts` | 8 | traducciones |
| `tests/history.test.ts` | 3 | JSONL legado |
| `tests/schemas.test.ts` | 10 | Zod upstream |

**Total reportado:** 128 tests / 21 archivos PASS.

**Sin cobertura todavía:**
- Test HTTP de `/api/intel/*` y `/api/cases/*`.
- Test de sumideros Leaflet (AC-02).
- Test de export sin Host (AC-08) y de `schemaVersion:2`.
- Test de SSE cleanup, Telegram concurrencia/límites, AIS backoff.
- Test de degradación 503/stale uniforme.
- Soak/perf.
- Auditoría UI automatizada (no hay `scripts/audit-ui.mjs`).

---

## 3. COMANDOS

```bash
npm test
npm test -- tests/escape.test.ts
npm test -- tests/security-policy.test.ts tests/security-headers.test.ts
npm test -- tests/intel.test.ts tests/store.test.ts
npm test -- tests/ai-guard.test.ts tests/ai-unavailable.test.ts
npm test -- tests/strike-position.test.ts
npm run test:coverage     # configurado; sin umbral
npm run typecheck
npm run build
npm run verify
npm audit --omit=dev --audit-level=high
```

`npm run verify` encadena typecheck + lint + test + build.

---

## 4. AISLAMIENTO

- **Sin red real:** no hay tests que llamen upstream; los tests de seguridad/IA no requieren red.
- **Fake timers:** recomendado para SSE/backoff (pendiente).
- **Filesystem:** `tests/store.test.ts` usa `mkdtemp(os.tmpdir())`, `DATA_DIR`, cleanup en `afterAll`.
- **Env:** `ai-unavailable` guarda/restaura `OLLAMA_MODEL`, `AI_MODEL`, `AI_BASE_URL`.
- **Singletons:** `store`/`cases` se importan dinámicamente tras fijar `DATA_DIR`; `resetAlertState` existe para alertas.

---

## 5. MATRIZ AC → TEST/COMANDO REAL

| AC | Evidencia actual | Estado |
| :--- | :--- | :--- |
| AC-01 | `tests/escape.test.ts` | `TESTED` |
| AC-02 | **No hay** escáner de sumideros; solo `esc()` | `PLANNED` |
| AC-03 | `tests/security-headers.test.ts` (CSP/nonce) | `TESTED` |
| AC-04 | `tests/security-headers.test.ts` (headers) | `TESTED` |
| AC-05 | `tests/security-headers.test.ts` (429/spoofing) | `TESTED` |
| AC-06 | `tests/security-policy.test.ts` | `TESTED` |
| AC-07 | `tests/escape.test.ts` (`readTextWithLimit`) | `TESTED` |
| AC-08 | **No hay** test de `/api/export`; revisión de código | `PARTIAL` |
| AC-09 | **No hay** test de rutas degradadas | `PLANNED` |
| AC-10 | **No hay** test de stale uniforme | `PLANNED` |
| AC-11 | **No hay** test de SSE cleanup | `PLANNED` |
| AC-12 | **No hay** test de Telegram/AIS | `PLANNED` |
| AC-13 | `tests/intel.test.ts` | `TESTED` |
| AC-14 | `tests/store.test.ts` | `TESTED` |
| AC-15 | `tests/strike-position.test.ts` | `TESTED` |
| AC-16 | `tests/intel.test.ts` (`listSources`) | `TESTED` |
| AC-17 | **No hay** test HTTP de `/api/intel/records` | `PARTIAL` |
| AC-18 | **No hay** test HTTP de `/api/intel/provenance/:id` | `PARTIAL` |
| AC-19 | `tests/intel.test.ts` (fusión) | `TESTED` |
| AC-20 | `tests/intel.test.ts` (fuse/alerts); sin HTTP | `PARTIAL` |
| AC-21 | `tests/intel.test.ts` (grafo); sin HTTP | `PARTIAL` |
| AC-22 | `tests/ai-guard.test.ts` | `TESTED` |
| AC-23 | `tests/ai-guard.test.ts` (abstención) | `TESTED` |
| AC-24 | `tests/ai-guard.test.ts` (inyección) | `TESTED` |
| AC-25 | `tests/ai-unavailable.test.ts`; sin E2E Ollama | `PARTIAL` |
| AC-26 | `tests/store.test.ts` (revision/history); sin HTTP/409 | `PARTIAL` |
| AC-27 | `tests/store.test.ts` (history embebido) | `TESTED` |
| AC-28 | **No hay** test HTTP de export; revisión de código | `PARTIAL` |
| AC-29 | `reports/validation/UI_MATRIX.md` parcial (1440 real; 375/768 CSS); sin contraste automático | `PARTIAL` |
| AC-30 | 128 tests/typecheck/build/audit reportados | `PARTIAL` |

---

## 6. GATES

```yaml
# CI actual (.github/workflows/ci.yml)
npm ci
npm audit --omit=dev --audit-level=high
npm run lint
npm run typecheck
npm test
npm run build
```

Añadir en TASK-052/006: `npm audit --audit-level=high`, cobertura con umbral y tests de seguridad faltantes.

| Gate | Umbral | Estado |
| :--- | :--- | :--- |
| Typecheck | 0 errores | PASS |
| Lint | 0 errores | PASS (warnings históricos) |
| Tests | 0 fallos | PASS (98) |
| Build | exit 0 | PASS |
| Audit | 0 high/critical | PASS |
| Cobertura | >= 80 % `lib/intel`/`lib/ai` | No medida |
| Seguridad | tests clave | Parcial |
| UI | auditoría 375/768/1440 | Pendiente |

---

## 7. PRUEBAS DE SEGURIDAD EXISTENTES

### 7.1 Escape y límites (`escape.test.ts`)

- Payload `<img onerror>` neutralizado.
- Comillas escapadas; `undefined`/número.
- Doble codificación `&amp;lt;` no se decodifica a `<`.
- XML malformado rechazado.
- `readTextWithLimit` corta por `Content-Length` y lee dentro del límite.

### 7.2 Allowlist (`security-policy.test.ts`)

- Hosts registrados permitidos.
- HTTP, loopback, privadas, metadata, credenciales y puertos raros bloqueados.
- `assertUpstreamUrl` lanza con motivo saneado.

### 7.3 Headers/rate limit (`security-headers.test.ts`)

- CSP con nonce, `frame-ancestors`, `object-src`, HSTS.
- `X-Frame-Options`, `nosniff`, `Referrer-Policy`.
- CSRF: POST cross-origin → 403.
- Rate limit Telegram → 429 + `Retry-After`.
- XFF no confiable sin `TRUST_PROXY`.

### 7.4 IA (`ai-guard.test.ts`, `ai-unavailable.test.ts`)

- Delimitadores inyectados neutralizados.
- Prompt envuelve evidencia como no confiable.
- Citas inventadas rechazadas.
- Respuesta `ok` sin claims rechazada.
- Abstención válida.
- JSON inválido/esquema incorrecto rechazado.
- Sin modelo → `unavailable`.

---

## 8. BRECHAS DE TEST PRIORITARIAS

1. Escáner de sumideros Leaflet (AC-02).
2. Integración HTTP de records/provenance/feed/alerts/graph/analyze.
3. Export SSRF/schema v2 (AC-08/28).
4. Degradación 503/stale (AC-09/10).
5. SSE cleanup (AC-11).
6. Telegram/AIS límites (AC-12).
7. Casos concurrencia/revisión (AC-26) y export de caso.
8. UI/estados/responsive (AC-29).
9. Soak/perf.
10. Cobertura con umbral.

---

## 9. EVIDENCIA

Cada tarea `[x]` debe registrar:

```text
Fecha:
Commit:
Comando:
Exit code:
Salida resumida:
AC cubiertos:
Limitaciones:
```

Los 128 tests actuales son la evidencia del baseline; cualquier afirmación adicional requiere comando y resultado.
