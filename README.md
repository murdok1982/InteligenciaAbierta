# INTELIGENCIA ABIERTA — IAO-X

**Plataforma OSINT de análisis multidominio con procedencia trazable, fusión de evidencias, grafo de conocimiento e IA local con abstención.**

[![CI](https://github.com/murdok1982/InteligenciaAbierta/actions/workflows/ci.yml/badge.svg)](https://github.com/murdok1982/InteligenciaAbierta/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

> Basada en [IRONSIGHT](https://github.com/NoblerWorks-HQ/IRONSIGHT) (MIT) de **Nobler Works**. Mantenida y ampliada por **Gustavo Lobato**, incluyendo los teatros adicionales, capas OSINT, alertas SSE, historial/replay, AIS, NOTAM, exportación y el nuevo núcleo de inteligencia IAO-X. Los datos pertenecen a sus respectivos proveedores.

---

## 1. Qué es

Inteligencia Abierta transforma información pública y heterogénea en **conocimiento estructurado, verificable y contextualizado**:

- **Evidencia antes que suposición.** Cada registro conserva fuente, URL, atribución, licencia, fecha de publicación, primera captura e ingesta.
- **Procedencia por diseño.** Publicado ≠ capturado ≠ ingerido. Nunca se sobrescribe el original con una traducción o un resumen.
- **Seguridad por diseño.** CSP con nonce, allowlist de upstreams (anti-SSRF), límites de respuesta, rate limiting, escape contextual de todo HTML de Leaflet.
- **IA que se abstiene.** El análisis local-first solo cita evidencia suministrada; si no hay modelo o evidencia, falla cerrado en lugar de inventar.
- **Human-in-the-loop.** Hechos observados, afirmaciones de fuentes, evaluaciones del analista e hipótesis de IA se muestran separados.
- **Sin datos fabricados.** La confianza no está calibrada y se muestra como *No calibrada*, no como un porcentaje arbitrario.

No es un dashboard que aparenta ser inteligencia: es un pipeline con contratos, pruebas y límites explícitos.

---

## 2. Estado de implementación

Estados: **IMPLEMENTED** (existe y está cableado), **TESTED** (prueba automatizada), **VERIFIED** (build + tests + ejecución), **EXPERIMENTAL**, **NOT_IMPLEMENTED**.

| Capacidad | Estado | Evidencia |
| :--- | :--- | :--- |
| Dashboard OSINT 3 teatros (24 rutas API) | **VERIFIED** | `npm test`, `next build`, runtime smoke test |
| Modelo canónico + provenance (Módulo C) | **TESTED** | `tests/intel.test.ts` |
| Source Registry (Módulo A) | **TESTED** | `tests/intel.test.ts` |
| Ingesta/normalización/dedupe + store JSONL | **TESTED** | `tests/store.test.ts` |
| Fusión temporal/entidades/contradicciones/tendencias | **TESTED** | `tests/intel.test.ts` |
| Knowledge graph con evidencia por arista | **TESTED** | `tests/intel.test.ts` |
| IA local Ollama/OpenAI-compatible con citas verificadas | **TESTED (unit)** | `tests/ai-guard.test.ts`; requiere modelo local para E2E |
| Casos de analista + informes MD/JSON/CSV/GeoJSON | **TESTED** | `tests/store.test.ts`, `tests/intel.test.ts` |
| Analyst Workbench `/intelligence` | **TESTED (visual)** | Build + capturas reales 375/768/1440 en `reports/validation/screenshots/` |
| Alertas por reglas con dedupe y límite por fuente | **TESTED** | `tests/intel.test.ts` |
| Hardening XSS/SSRF/CSP/rate-limit/SSE | **TESTED** | `tests/escape.test.ts`, `leaflet-sinks.test.ts`, `security-policy.test.ts`, `security-headers.test.ts`, `sse-cleanup.test.ts` |
| Autenticación multiusuario / RBAC / MFA | **NOT_IMPLEMENTED** | Modo local de usuario único; ver §10 |
| PostgreSQL/PostGIS/pgvector | **NOT_IMPLEMENTED** | Ruta de migración documentada en `.factory/ARCHITECTURE.md` |
| Benchmark de calibración de confianza | **NOT_IMPLEMENTED** | Por eso no se muestran porcentajes |
| Suite E2E Playwright | **NOT_IMPLEMENTED** | CI ejecuta unitarias, typecheck, lint, build y auditoría |

---

## 3. Arquitectura

Monolito modular Next.js (App Router). Sin microservicios innecesarios; sin base de datos obligatoria.

```text
src/
├── app/
│   ├── page.tsx                  # Dashboard OSINT (3 teatros)
│   ├── intelligence/             # Analyst Workbench (fusion/sources/graph/cases/AI)
│   ├── replay/                   # Replay temporal
│   └── api/
│       ├── news|conflicts|…      # 24 conectores OSINT existentes
│       ├── intel/feed            # Ingesta + normalización + fusión
│       ├── intel/sources         # Source Registry + salud
│       ├── intel/graph           # Grafo de conocimiento
│       ├── intel/alerts          # Early warning por reglas
│       ├── intel/records         # Evidencia almacenada
│       ├── intel/analyze         # IA local con citas obligatorias
│       ├── intel/status          # Capacidades reales
│       └── cases/…               # Casos, notas, hipótesis, export
├── components/
│   ├── map/                      # Leaflet endurecido (esc + place references)
│   ├── panels/                   # Paneles del dashboard
│   └── intel/                    # UI del workbench
└── lib/
    ├── ai/                       # Provider, agentes, prompt-guard, auditoría
    ├── intel/                    # Canon, registry, normalize, store, fusion, graph, rules, report, cases
    └── security/                 # Allowlist upstream / anti-SSRF
```

### Flujo de datos

```text
Fuente pública
  → fetchUpstream (allowlist HTTPS, timeout, tamaño máximo, circuit breaker, stale)
  → parseo (XML endurecido / JSON + Zod)
  → normalización canónica (hash, calidad de completitud, entidades, topics)
  → deduplicación semántica
  → persistencia append-only (DATA_DIR) o memoria acotada
  → fusión determinista (reglas + evidencia + limitaciones)
  → grafo / alertas / informes / análisis IA con abstención
```

Documentación detallada: [`.factory/ARCHITECTURE.md`](.factory/ARCHITECTURE.md), [`.factory/DATA_MODEL.md`](.factory/DATA_MODEL.md), [`.factory/API_CONTRACTS.md`](.factory/API_CONTRACTS.md), [`docs/architecture/OVERVIEW.md`](docs/architecture/OVERVIEW.md).

---

## 4. Seguridad

- **XSS:** todo popup/tooltip/divIcon de Leaflet pasa por `esc()` (`src/lib/escapeHtml.ts`). Prueba con payload `<img onerror>` en `tests/escape.test.ts`.
- **SSRF:** allowlist de hosts derivada de la configuración + validación de esquema/puerto/credenciales/IP privada y revalidación tras redirecciones (`src/lib/security/upstream-policy.ts`).
- **Cabeceras:** CSP con nonce por petición, `strict-dynamic`, `frame-ancestors 'none'`, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (`src/proxy.ts`).
- **Rate limiting:** límites por ruta; no confía en `X-Forwarded-For` salvo `TRUST_PROXY=1`; `429` + `Retry-After`.
- **CSRF:** se rechazan escrituras con `Origin` cross-site.
- **Errores degradados:** las rutas devuelven `503` + `status: degraded` en lugar de `200` con datos vacíos (ships, flights, drones, polymarket, notams, ACLED, export interno).
- **SSE:** heartbeat, limpieza de timers, abort, vida máxima de 30 min.
- **Secretos:** solo variables de entorno; nunca se serializan en el Source Registry ni en respuestas.

Auditoría y hallazgos: [`.factory/SECURITY_AUDIT.md`](.factory/SECURITY_AUDIT.md), [`docs/security/THREAT_MODEL.md`](docs/security/THREAT_MODEL.md).

---

## 5. Inicio rápido (ruta nativa, sin Docker)

Requisitos: **Node.js ≥ 22**, npm.

```bash
npm ci
cp .env.example .env.local     # opcional
npm run dev                    # http://localhost:3000
```

Producción:

```bash
npm run build
npm start
```

Docker (opcional):

```bash
docker build -t inteligencia-abierta .
docker compose up --build      # persistencia en ./data
```

### Variables de entorno

Todas son opcionales. El dashboard funciona sin claves.

| Variable | Efecto | Por defecto |
| :--- | :--- | :--- |
| `DATA_DIR` | Persistencia JSONL de historial, evidencia, casos y auditoría IA | Memoria (se pierde al reiniciar) |
| `TRUST_PROXY` | Confiar en `X-Forwarded-For` (solo detrás de proxy propio) | `0` |
| `INTERNAL_BASE_URL` | Base interna para `/api/export` (evita SSRF vía Host) | `http://127.0.0.1:$PORT` |
| `INTEL_ALLOW_FORCE` | Permite `?force=1` en el pipeline | `0` |
| `AISSTREAM_API_KEY` | AIS militar en vivo | Desactivado |
| `ACLED_API_KEY` / `ACLED_EMAIL` | Capa ACLED | Desactivado |
| `FAA_NOTAM_CLIENT_ID` / `_SECRET` | NOTAMs | Desactivado |
| `OLLAMA_MODEL` | Modelo local para `/api/intel/analyze` | Sin IA (503 honesto) |
| `OLLAMA_BASE_URL` | Endpoint Ollama | `http://127.0.0.1:11434` |
| `AI_BASE_URL` / `AI_MODEL` / `AI_API_KEY` | Alternativa OpenAI-compatible local | Desactivado |
| `AI_ALLOW_REMOTE` | Permitir host de IA no loopback | `0` |

---

## 6. API principal

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| GET | `/api/news`, `/api/conflicts`, `/api/strikes`, `/api/telegram` | Feeds OSINT por teatro (`?conflict=`) |
| GET | `/api/alerts`, `/api/alerts/stream` | Alertas (REST + SSE) |
| GET | `/api/flights`, `/api/ships`, `/api/fires`, `/api/earthquakes`, `/api/gdelt`, `/api/acled`, `/api/notams` | Capas GEOINT/OSINT |
| GET | `/api/markets`, `/api/oil`, `/api/crypto`, `/api/polymarket` | Mercados |
| GET | `/api/history` | Historial persistido (máx. 2.000 registros) |
| GET | `/api/export` | Snapshot GeoJSON/JSON |
| GET | `/api/health` | Salud de upstreams + circuit breakers |
| GET | `/api/intel/feed` | Evidencia canónica + correlaciones |
| GET | `/api/intel/sources` | Source Registry + salud |
| GET | `/api/intel/graph` | Grafo con evidencia por arista |
| GET | `/api/intel/alerts` | Alertas por reglas |
| GET | `/api/intel/records` | Evidencia almacenada |
| GET | `/api/intel/status` | Capacidades reales |
| POST | `/api/intel/analyze` | IA local con citas verificadas o abstención |
| GET/POST | `/api/cases` | Listar/crear casos |
| GET/PATCH | `/api/cases/:id` | Detalle / notas, hipótesis, evidencia |
| GET | `/api/cases/:id/export` | `markdown`, `json`, `csv`, `geojson` |

Contratos completos: [`.factory/API_CONTRACTS.md`](.factory/API_CONTRACTS.md).

---

## 7. Procedencia, calidad y epistemología

Cada registro canónico incluye:

- UUID, `sourceId`, URL, atribución, licencia y términos.
- `publishedAt` (fuente), `firstSeenAt` (primera captura), `ingestedAt` (procesamiento), todos en UTC.
- `contentHash` SHA-256 para deduplicación.
- `claimClass`: `OBSERVED_FACT`, `SOURCE_CLAIM`, `ANALYST_ASSESSMENT`, `AI_HYPOTHESIS`, `UNVERIFIED`, `CONTRADICTED`.
- `quality`: rubric de **completitud** (0–100), nunca probabilidad de verdad.
- `confidence`: `null` + `calibrated:false` hasta disponer de evaluación empírica.

Los informes distinguen: resumen ejecutivo, hallazgos, hechos con procedencia documentada, afirmaciones de fuentes, contradicciones, confianza y limitaciones, cronología, contexto geográfico, fuentes y evaluación del analista.

---

## 8. IA local y gobernanza

- Proveedores: **Ollama** (recomendado) o servidor local compatible con OpenAI. Sin APIs comerciales para funciones centrales.
- Roles declarados: Director, Source, News, Event, GEOINT, Entity, Contradiction, Trend, Report y Auditor.
- Toda salida incluye proveedor, modelo, versión de prompt, timestamp, referencias de entrada, evidencia usada, limitaciones y estado.
- **Defensa anti-prompt-injection:** la evidencia se delimita como dato no confiable, se neutralizan delimitadores y se marcan inyecciones sospechosas.
- **Citas verificadas:** si el modelo cita un ID que no fue suministrado, la respuesta se **rechaza** (`422 invented_citations`).
- **Abstención:** sin evidencia o sin modelo → `abstained` o `503 unavailable`. Nunca una respuesta inventada.
- Auditoría local en `DATA_DIR/ai-audit-YYYYMM.jsonl` (hash de la pregunta, no su texto).

Ver [`.factory/AI_GOVERNANCE.md`](.factory/AI_GOVERNANCE.md).

---

## 9. Testing y quality gates

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

Estado verificado en esta iteración:

- `128` pruebas unitarias/integración en 21 archivos, en verde.
- TypeScript estricto sin errores.
- ESLint sin errores (warnings justificados de hooks/Leaflet).
- `next build` correcto.
- `npm audit` → **0 vulnerabilidades** tras actualizar Next 16.4.6, React 19.3.1, Zod 4.6.7, `@xmldom/xmldom` 0.9.12, `ws` 8.23.1 y Vitest 4.1.12.

Estrategia: [`.factory/TEST_STRATEGY.md`](.factory/TEST_STRATEGY.md). Baseline reproducible: [`reports/validation/BASELINE.md`](reports/validation/BASELINE.md).

---

## 10. Limitaciones conocidas (honestidad operativa)

1. **Modo local de usuario único.** No hay autenticación, RBAC, MFA ni multiusuario; no se debe exponer la instancia a Internet sin un proxy autenticado.
2. **Persistencia JSONL**, no PostgreSQL/PostGIS. Suficiente para una instancia; la migración está documentada pero **no implementada**.
3. **El grafo es una proyección en lectura**, no una base de grafos. Adecuado para volúmenes locales; no para millones de aristas.
4. **Extracción de entidades por regex**, no NER calibrado. Puede faltar o duplicar entidades.
5. **Sin calibración de confianza.** No se muestran porcentajes; sería fabricación.
6. **Traducción automática** mediante endpoint no oficial de Google. El original se conserva, pero la traducción puede fallar o ser imprecisa.
7. **Cobertura E2E Playwright pendiente.** El build y los endpoints se han probado en runtime, no con navegador automatizado.
8. **Datos de terceros.** Disponibilidad, exactitud y licencias dependen de cada proveedor; las posiciones navales estáticas son referencias públicas aproximadas.
9. **Sin función operativa.** La plataforma es analítica y de apoyo a decisiones humanas; no genera objetivos, trayectorias ni instrucciones de empleo.

---

## 11. Atribución y licencia

- Proyecto original: **IRONSIGHT** — Nobler Works, licencia MIT.
- Mantenimiento y ampliaciones: **Gustavo Lobato** ([@murdok1982](https://github.com/murdok1982)).
- Nuevas contribuciones IAO-X: modelo canónico, Source Registry, fusión explicable, grafo con evidencia, IA local con abstención, casos/informes, hardening de seguridad y workbench de análisis.
- Datos: pertenecen a sus proveedores (Google News y medios originales, Telegram, adsb.lol, NASA FIRMS, USGS, GDELT, ACLED, FAA, Yahoo Finance, CoinGecko, Polymarket, Tzeva Adom, alerts.com.ua, Neptun, aisstream.io).

Licencia del código: **MIT** (ver [`LICENSE`](./LICENSE)). No se reclama propiedad sobre datos de terceros.

---

## 12. Documentación

- Especificación y criterios de aceptación: [`.factory/SPEC.md`](.factory/SPEC.md)
- Arquitectura y ADRs: [`.factory/ARCHITECTURE.md`](.factory/ARCHITECTURE.md), [`.factory/ADR/`](.factory/ADR)
- Backlog y estado: [`.factory/TASKS.md`](.factory/TASKS.md)
- Auditoría de seguridad: [`.factory/SECURITY_AUDIT.md`](.factory/SECURITY_AUDIT.md)
- Modelo de datos: [`.factory/DATA_MODEL.md`](.factory/DATA_MODEL.md)
- Contratos API: [`.factory/API_CONTRACTS.md`](.factory/API_CONTRACTS.md)
- Registro de fuentes: [`.factory/SOURCE_REGISTRY.md`](.factory/SOURCE_REGISTRY.md)
- Gobernanza IA: [`.factory/AI_GOVERNANCE.md`](.factory/AI_GOVERNANCE.md)
- Despliegue y operación: [`.factory/DEPLOYMENT.md`](.factory/DEPLOYMENT.md), [`docs/operations/RUNBOOK.md`](docs/operations/RUNBOOK.md)
- Informe de auditoría: [`reports/audit/AUDIT_REPORT.md`](reports/audit/AUDIT_REPORT.md)
