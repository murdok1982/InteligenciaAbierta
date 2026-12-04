# AGENTS.md — INTELIGENCIA ABIERTA (IAO-X)

Guía operativa para agentes que trabajen en este repositorio. La fuente de verdad
del producto está en `.factory/` (SPEC, ARCHITECTURE, TASKS, SECURITY_AUDIT,
DATA_MODEL, API_CONTRACTS, AI_GOVERNANCE, TEST_STRATEGY, DEPLOYMENT).

## Producto

Plataforma OSINT local-first: recopila fuentes públicas, normaliza con
procedencia, deduplica, correlaciona evidencia, construye un grafo y asiste al
analista con IA local que cita evidencia o se abstiene. **No** genera objetivos,
trayectorias ni instrucciones operativas.

## Comandos

```bash
npm ci
npm run dev            # desarrollo
npm run typecheck
npm run lint
npm test
npm run build
npm run verify         # typecheck + lint + test + build
npm audit --omit=dev --audit-level=high
```

`DATA_DIR` activa persistencia JSONL (evidencia, casos, historial, auditoría IA).
Sin `DATA_DIR` todo es memoria acotada y la UI lo declara.

## Reglas de ingeniería

1. **No fabricar estado.** Si una fuente falla, devolver `503`/`degraded` o
   `stale` identificado; nunca `200` con datos vacíos como si fueran reales.
2. **No fabricar inteligencia.** La confianza numérica solo existe con
   calibración empírica; hoy es `null` y se muestra “No calibrada”.
3. **Procedencia obligatoria.** Todo registro conserva fuente, URL, licencia,
   atribución, `publishedAt`, `firstSeenAt`, `ingestedAt` (UTC) y `contentHash`.
4. **IA con abstención.** Sin modelo local → `503 no_local_model`. Citas
   inventadas → `422 invented_citations`. La IA nunca escribe en el store.
5. **Seguridad de sumideros.** Todo HTML de Leaflet (`bindPopup`,
   `bindTooltip`, `divIcon.html`) pasa por `esc()`; nunca interpolar datos
   externos sin escapar. URLs externas solo `http(s)`.
6. **SSRF.** Los fetch de servidor pasan por `fetchUpstream` /
   `src/lib/security/upstream-policy.ts` (allowlist, HTTPS, sin IP privadas,
   revalidación de redirects, límite de cuerpo).
7. **Secretos.** Solo variables de entorno. Nunca en logs, respuestas, registry
   ni commits.
8. **Sin auth multiusuario.** Es un modo local de un operador. No exponer el
   puerto sin proxy TLS + autenticación.
9. **Idempotencia.** Deduplicar por `contentHash`; escrituras JSONL serializadas.
10. **Tests.** Toda corrección de seguridad o comportamiento debe añadir/ajustar
    una prueba. No borrar tests para hacer pasar CI.

## Mapa del código

- `src/app/api/<feed>/route.ts` — conectores OSINT existentes.
- `src/app/api/intel/*` — feed, sources, graph, alerts, records, provenance,
  status, analyze.
- `src/app/api/cases/*` — casos, notas, export.
- `src/lib/intel/*` — canon, registry, normalize, store, fusion, graph,
  alerts-rules, report, cases.
- `src/lib/ai/*` — provider (Ollama/OpenAI-compatible), agents, prompt-guard,
  orchestrator, audit-log.
- `src/lib/security/*` — allowlist anti-SSRF.
- `src/proxy.ts` — CSP nonce, cabeceras, rate limit, CSRF.
- `src/components/map/*` — Leaflet endurecido.
- `src/components/intel/*` — Analyst Workbench.

## Flujo de trabajo

1. Leer `.factory/TASKS.md` y elegir la tarea pendiente de mayor prioridad.
2. Inspeccionar antes de editar; no reescribir trabajo ajeno sin justificarlo.
3. Implementar completo (sin TODO/FIXME/placeholders).
4. Añadir tests y ejecutar `npm run verify`.
5. Actualizar `.factory/TASKS.md` con evidencia y `reports/audit`/`ITERATION_LOG`.
6. Un commit atómico por cambio lógico.

## Limitaciones conocidas

Sin auth/RBAC, sin PostgreSQL/PostGIS, sin cadena de hashes, sin Playwright,
sin NER calibrado, sin calibración de confianza, sin verificación factual
automática. Ver `README.md §10` y `.factory/ARCHITECTURE.md`.
