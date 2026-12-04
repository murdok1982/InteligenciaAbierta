# VISIÓN GENERAL DE ARQUITECTURA — IRONSIGHT / IAO-X

- **Estado:** `DRAFT`
- **Baseline:** `c53c7d6` + working tree de Fase 0 (2026-12-04)
- **Documento canónico:** `.factory/ARCHITECTURE.md` (este documento es la vista narrativa)
- **Audiencia:** desarrolladores, operadores y revisores de seguridad

---

## 1. PROPÓSITO

IRONSIGHT es una consola OSINT local-first para monitorear tres teatros de conflicto (`iran-israel`, `russia-ukraine`, `taiwan-china`). Agrega fuentes públicas —noticias RSS, Telegram, alertas de Israel/Ucrania, ADS-B militar, AIS, FIRMS, USGS, GDELT, ACLED, NOTAM, mercados y Polymarket— y las presenta en un dashboard con mapa, paneles, replay y un workbench `/intelligence` con pestañas.

El objetivo de la fase actual no es añadir más feeds, sino **hacer que la evidencia sea confiable, trazable y segura**:

1. Cada dato tiene origen, hora y `contentHash` de deduplicación (no firma criptográfica).
2. El render no ejecuta HTML de terceros.
3. Las fuentes no pueden redirigir al servidor a redes internas.
4. La degradación se muestra como degradación, no como “sin datos”.
5. La IA, si se habilita, cita y se abstiene; nunca inventa.

---

## 2. CONTEXTO DEL SISTEMA

```text
┌─────────────────────────────────────────────────────────────────────┐
│                         Internet (no confiable)                     │
│  RSS · Telegram · Tzeva Adom · alerts.com.ua · adsb.lol · AIS       │
│  FIRMS · USGS · GDELT · ACLED · FAA · Yahoo · CoinGecko · Polymarket│
└───────────────────────────────┬─────────────────────────────────────┘
                                │ HTTPS/WSS (allowlist, timeout, size cap)
┌───────────────────────────────▼─────────────────────────────────────┐
│                     Next.js 16 standalone (Node 22)                 │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────────┐  │
│  │ Route        │  │ Normalize    │  │ Evidence store (JSONL)    │  │
│  │ Handlers     │→ │ + provenance │→ │ append-only + contentHash  │  │
│  └──────────────┘  └──────────────┘  └───────────────────────────┘  │
│         │                  │                      │                 │
│         │           ┌──────▼──────┐        ┌──────▼──────┐          │
│         │           │ Fusion      │        │ Cases       │          │
│         │           │ Graph       │        │ + audit     │          │
│         │           └──────┬──────┘        └──────┬──────┘          │
│         │                  │                      │                 │
│  ┌──────▼──────────────────▼──────────────────────▼──────┐          │
│  │ UI: dashboard (/) · replay (/replay) · intel (Fase 7) │          │
│  └───────────────────────────────────────────────────────┘          │
│  ┌──────────────────────┐                                           │
│  │ Ollama local (opt-in)│  ← solo loopback, sin tools, con citas    │
│  └──────────────────────┘                                           │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ bind 127.0.0.1 (default) o proxy TLS+auth
┌───────────────────────────────▼─────────────────────────────────────┐
│                         Analista local (navegador)                  │
└─────────────────────────────────────────────────────────────────────┘
```

**Fronteras de confianza:**
- Internet → servidor: no confiable; validar, escapar, limitar.
- Navegador → API: mismo origen, sin auth; el proxy es la frontera de red.
- Servidor → `DATA_DIR`: confianza local; append-only y backups; **sin hash chain**.
- Servidor → Ollama: proceso local; entrada/salida validada.

---

## 3. COMPONENTES

| Componente | Ruta | Responsabilidad | Estado |
| :--- | :--- | :--- | :--- |
| Dashboard | `src/app/page.tsx` | Mapa, paneles, kiosco, alertas | `IMPLEMENTED` |
| Replay | `src/app/replay/page.tsx` | Reproducción de historial JSONL | `IMPLEMENTED` |
| Map | `src/components/map/ConflictMap.tsx` | Capas Leaflet, popups, divIcons | `IMPLEMENTED`; test de sumideros pendiente |
| Panels | `src/components/panels/*` | News, alertas, vuelos, naval, mercados… | `IMPLEMENTED` |
| Route Handlers | `src/app/api/**` | 33 endpoints (22 legacy + 8 intel + 3 casos) | `IMPLEMENTED` |
| Upstream | `src/lib/upstream.ts` | Timeout, breaker, stale | `IMPLEMENTED` |
| Fetcher | `src/lib/fetcher.ts` | Fetch, XML, `readTextWithLimit` | `IMPLEMENTED`; allowlist en `upstream-policy` |
| History | `src/lib/history.ts` | JSONL legado 7 días | `IMPLEMENTED` |
| AIS | `src/lib/ais.ts` | WebSocket aisstream | `IMPLEMENTED`; test de backoff pendiente |
| Conflict config | `src/lib/conflicts/*` | 3 teatros, feeds, canales, bbox | `IMPLEMENTED` |
| Intel model | `src/lib/intel/*` | `IntelRecord`, registry, normalize, store, fusion, graph, cases | `IMPLEMENTED` |
| AI | `src/lib/ai/*` | Provider, prompt guard, agents, orchestrator, audit | `IMPLEMENTED` |
| Security | `src/proxy.ts`, `src/lib/security/*` | CSP/headers/rate limit/CSRF + allowlist | `IMPLEMENTED` |
| Workbench | `src/app/intelligence/*` | Overview/Fusion/Sources/Graph/Cases/AI | `IMPLEMENTED` |

---

## 4. FLUJO DE DATOS (IMPLEMENTADO)

1. **Fetch:** `upstream-policy` valida host, IP, protocolo, redirects, tamaño y timeout; `upstream.ts` aplica breaker y stale.
2. **Normalize:** cada adaptador produce `IntelRecord` con `provenance` y `geo` (referencia o `null`); lo inválido se rechaza o queda null, sin inventar.
3. **Persist:** `store.ts` escribe JSONL append-only con dedupe `contentHash`; sin `DATA_DIR`, memoria acotada. **Sin hash chain.**
4. **Derive:** `fusion.ts` agrupa y puntúa; `graph.ts` extrae entidades y aristas; `alert-rules.ts` calcula severidad.
5. **Serve:** `/api/intel/records|feed|alerts|graph|provenance|status|sources|analyze`; `/api/cases` gestiona investigaciones.
6. **Render:** dashboard/`/intelligence` muestran `RAW`, `DERIVED`, `AI`, `STALE`; todo HTML Leaflet pasa por `esc()`.
7. **Analyze (opt-in):** `/api/intel/analyze` selecciona evidencia, construye prompt delimitado, valida JSON/citas y se abstiene si falta corroboración.

**Separación clave:** solo el paso 3 es verdad persistida. Los pasos 4–7 son derivados y siempre referencian `record.id`.

---

## 5. ATRIBUTOS DE CALIDAD

| Atributo | Objetivo | Cómo se garantiza |
| :--- | :--- | :--- |
| **Seguridad** | 0 HIGH abiertos; XSS/SSRF cerrados | `esc()`, allowlist, CSP, tests de seguridad |
| **Trazabilidad** | 100 % registros con provenance | `provenance` + `contentHash`; sin hash chain |
| **Disponibilidad local** | Arranca sin fuentes externas | Degradación 503/stale, sin DB obligatoria |
| **Determinismo** | Fusión/grafo reproducibles | Reglas, orden estable, tests |
| **Mantenibilidad** | Lógica fuera de rutas | `lib/intel`, `lib/ai`, rutas delgadas |
| **Portabilidad** | JSONL → PostgreSQL | Modelo documentado + roundtrip |
| **Privacidad** | IA local; sin PII | Ollama loopback, sin cloud por defecto |
| **Accesibilidad** | WCAG AA, teclado | Tokens, `focus-visible`, auditoría UI |
| **Rendimiento** | p95 < 300 ms local | Cache, límites, sin bloquear por IA |

---

## 6. DECISIONES CLAVE

| ADR | Decisión | Impacto |
| :--- | :--- | :--- |
| ADR-001 | Monolito modular local-first | Simplicidad operativa; sin escala horizontal |
| ADR-002 | JSONL append-only + `contentHash`; sin hash chain | Auditoría sin DB; migración documentada |
| ADR-003 | `IntelRecord` + provenance + geo honesta | Trazabilidad; menos cobertura de fuentes incompletas |
| ADR-004 | Fusión/grafo deterministas | Explicabilidad; sin ML en ruta crítica |
| ADR-005 | IA local opt-in con citas | Privacidad; requiere hardware/modelo |
| ADR-006 | Escape Leaflet + allowlist + CSP + proxy | Cierra HIGH; `style-src` concesión |

---

## 7. LÍMITES CONOCIDOS

1. **Sin autenticación:** solo apto para host local o proxy autenticado.
2. **Rate limit de proceso único:** no multi-instancia.
3. **SSE de proceso único:** sin pub/sub.
4. **Fuentes no oficiales:** pueden cambiar o violar ToS; no hay SLA.
5. **Cobertura geográfica:** solo coordenadas verificables; se pierden eventos sin geo.
6. **Idiomas:** la traducción depende de Google; si se bloquea, se muestra original.
7. **IA:** calidad limitada por modelo local; no sustituye verificación.
8. **Datos de mercado:** Polymarket es opinión, no evidencia.

---

## 8. CÓMO LEER ESTE PROYECTO

| Pregunta | Documento |
| :--- | :--- |
| ¿Qué debe hacer? | `.factory/SPEC.md` |
| ¿Cómo está diseñado? | `.factory/ARCHITECTURE.md` |
| ¿Qué se ejecuta ahora? | `.factory/TASKS.md`, `reports/audit/AUDIT_REPORT.md` |
| ¿Qué es un evento? | `.factory/DATA_MODEL.md` |
| ¿Qué endpoints hay? | `.factory/API_CONTRACTS.md` |
| ¿De dónde salen los datos? | `.factory/SOURCE_REGISTRY.md` |
| ¿Cómo se opera? | `docs/operations/RUNBOOK.md`, `.factory/DEPLOYMENT.md` |
| ¿Cómo se prueba? | `.factory/TEST_STRATEGY.md` |
| ¿Qué riesgos hay? | `docs/security/THREAT_MODEL.md`, `.factory/SECURITY_AUDIT.md` |
| ¿Cómo se usa? | `docs/user-guide/INTELLIGENCE_WORKBENCH.md` |
| ¿Por qué se decidió? | `.factory/ADR/`, `docs/technical-decisions/README.md` |
