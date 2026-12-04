# PHASE 1 — SECURITY HARDENING (GATE BLOQUEANTE)

- **Estado:** `PARTIAL` — controles implementados; faltan tests de SSE/Telegram/AIS/sumideros/export
- **Owner:** `@builder` -> `@redteam-auditor` -> `@qa-verifier`
- **Dependencias:** PHASE 0 (baseline)
- **Objetivo:** cerrar los 4 hallazgos HIGH y los riesgos MEDIUM/LOW de ejecución antes de añadir cualquier feature de inteligencia.

## TAREAS

| ID | Tarea | AC |
| :--- | :--- | :--- |
| TASK-009 | Endurecer `esc()` + tests | AC-01 |
| TASK-010 | Escape total de sumideros Leaflet + test estático | AC-01, AC-02 |
| TASK-011 | `extractTelegramText()` integrado y render seguro | AC-01 |
| TASK-012 | CSP con nonce + cabeceras | AC-03, AC-04 |
| TASK-013 | Rate limit con proxy de confianza + memoria acotada | AC-05 |
| TASK-014 | `upstream-guard`: allowlist, IP privadas, size cap | AC-06, AC-07 |
| TASK-015 | Eliminar SSRF de `/api/export` | AC-08 |
| TASK-016 | Degradación 503/stale explícita | AC-09, AC-10 |
| TASK-017 | SSE cleanup/heartbeat/duración | AC-11 |
| TASK-018 | Límites de Telegram | AC-12 |
| TASK-019 | Backoff AIS | AC-12 |
| TASK-020 | Fuentes locales + `font-src 'self'` | AC-03 (pendiente) |

## ORDEN DE EJECUCIÓN

```text
009 → 010 → 011
012 → 013
014 → 015 → 016
017, 018, 019
020
```

## EXIT CRITERIA

1. `tests/unit/escapeHtml.test.ts`, `tests/security/leaflet-sinks.test.ts` pasan.
2. `curl -sI http://127.0.0.1:3000/` muestra CSP con nonce y las 4 cabeceras.
3. `X-Forwarded-For` spoofeado no crea buckets ilimitados; `429` con `Retry-After`.
4. Hosts privados y cuerpos > 8 MiB (64 MiB FIRMS) bloqueados con error controlado.
5. `/api/export` no invoca `fetch` al Host de la petición (test con mock que falla).
6. Rutas de fuente caída devuelven `503` sin stale y `200 STALE` con stale.
7. SSE abortado no deja timers ni enqueue posterior.
8. Telegram ≤ 4 concurrentes, 2 MiB; AIS backoff 1→60 s.
9. `npm audit` sigue en 0; build pasa.

## VERIFICACIÓN

```bash
npm test tests/unit/escapeHtml.test.ts tests/security/leaflet-sinks.test.ts
npm test tests/integration/security-headers.test.ts
npm test tests/unit/rate-limit.test.ts tests/integration/rate-limit-proxy.test.ts
npm test tests/unit/upstream-guard.test.ts
npm test tests/integration/export.test.ts
npm test tests/integration/degraded-routes.test.ts
npm test tests/unit/sse-cleanup.test.ts
npm run build
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| CSP rompe Leaflet o estilos inline | `style-src 'unsafe-inline'` documentado; probar mapa en navegador. |
| Nonce incompatible con páginas estáticas | Forzar dinámico solo en HTML; API sin nonce. |
| Allowlist rompe un proxy local legítimo | Configurar `TRUST_PROXY` y documentar; allowlist solo upstream. |
| Test de sumideros demasiado frágil | AST de TypeScript o allowlist mantenida; revisar en cada PR de mapa. |

## ARTEFACTOS

`src/lib/security/**`, `src/lib/escapeHtml.ts`, `src/lib/telegramText.ts`, `src/app/api/export/route.ts`, rutas degradadas, `tests/{unit,security,integration}/**`, `.factory/SECURITY_AUDIT.md` actualizado.
