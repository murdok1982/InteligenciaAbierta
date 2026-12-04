# INTELIGENCIA ABIERTA — IAO-X

Plataforma OSINT local-first construida sobre IRONSIGHT (MIT, Nobler Works) y
mantenida por Gustavo Lobato. Combina el dashboard de conflictos con un núcleo
de inteligencia: procedencia, modelo canónico, fusión explicable, grafo de
conocimiento, casos de analista e IA local con citas verificadas.

## Stack
Next.js 16 (App Router) · React 19 · TypeScript estricto · Tailwind 3 · Leaflet ·
Zod · Vitest. Sin base de datos obligatoria: persistencia JSONL con `DATA_DIR`.

## Comandos
```bash
npm ci
npm run dev
npm run verify       # typecheck + lint + test + build
npm start
```

## Estructura
- `src/app/api/` conectores OSINT + `/api/intel/*` + `/api/cases/*`
- `src/lib/intel/` canon, registry, normalize, store, fusion, graph, alerts, report, cases
- `src/lib/ai/` provider local (Ollama/OpenAI-compatible), agentes, prompt-guard, auditoría
- `src/lib/security/` allowlist anti-SSRF
- `src/components/intel/` Analyst Workbench (`/intelligence`)
- `.factory/` SPEC, ARCHITECTURE, TASKS, SECURITY_AUDIT, DATA_MODEL, API_CONTRACTS, AI_GOVERNANCE

## Reglas clave
- Datos públicos de terceros; cada registro conserva procedencia y timestamps UTC.
- Calidad = completitud, no veracidad. Confianza no calibrada = `null`, nunca porcentajes inventados.
- La IA local cita evidencia o se abstiene; sin modelo → 503; citas inventadas → 422.
- No XSS: todo HTML de Leaflet pasa por `esc()`. No SSRF: `fetchUpstream` con allowlist.
- Modo local de un operador: sin auth multiusuario. No exponer sin proxy TLS + auth.
- Sin objetivos, trayectorias ni instrucciones operativas.

Ver `AGENTS.md`, `README.md` y `.factory/` para el detalle.

## graphify
Si existe `graphify-out/graph.json`, usa `graphify query "<pregunta>"` para
preguntas de código; `graphify update .` tras modificar código.
