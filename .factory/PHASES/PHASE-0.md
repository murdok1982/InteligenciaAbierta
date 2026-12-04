# PHASE 0 — BASELINE, TOOLING & DOCUMENTATION

- **Estado:** `BASELINE COMPLETED` — TASK-006/007 pendientes; TASK-008 completado
- **Owner:** `@architect` -> `@qa-verifier`
- **Dependencias:** ninguna
- **Fecha:** 2026-12-04
- **Objetivo:** congelar un estado reproducible, actualizar dependencias, medir el baseline real y producir la documentación SDD antes de tocar features.

## TAREAS

| ID | Tarea | Estado |
| :--- | :--- | :--- |
| TASK-001 | Upgrade de dependencias + `npm audit` 0 | `[x]` |
| TASK-002 | Baseline typecheck/lint/test/build | `[x]` |
| TASK-003 | Instanciar `.factory/*` desde plantillas | `[x]` |
| TASK-004 | Docs arquitectura/seguridad/ops/gobierno/guía | `[x]` |
| TASK-005 | Auditoría Fase 0 + baseline reproducible | `[x]` |
| TASK-006 | Gate de cobertura + `npm run verify` | `[ ]` |
| TASK-007 | `verify-evidence.mjs` + `audit-ui.mjs` | `[ ]` |
| TASK-008 | Revisión de salida de Fase 0 | `[ ]` |

## RESULTADO DEL BASELINE

- `npm test`: 128 tests / 21 archivos PASS (baseline inicial 53/7).
- `npm run typecheck`: PASS (tipos `@xmldom/xmldom` corregidos).
- `npm run lint`: 0 errores, 16 warnings (`react-hooks/exhaustive-deps`, fuente custom).
- `npm run build`: PASS.
- `npm audit --audit-level=high`: 0 vulnerabilidades.
- Inventario: 22 Route Handlers, 3 teatros, dashboard + `/replay`, persistencia JSONL opcional, AIS/ACLED/FAA opcionales.
- Deuda: 4 HIGH, 8 MEDIUM, 2 LOW (ver `SECURITY_AUDIT.md`).

## EXIT CRITERIA

1. Los 4 archivos maestros existen con todas las secciones, gates y `Retries`.
2. `reports/validation/BASELINE.md` permite reproducir los resultados.
3. `reports/audit/AUDIT_REPORT.md` clasifica cada funcionalidad y deuda sin afirmar estados falsos.
4. TASK-008 completado; TASK-006 (cobertura) y TASK-007 (scripts) siguen pendientes.
5. No se ha modificado código de features en esta fase salvo dependencias y mitigaciones parciales documentadas.

## VERIFICACIÓN

```bash
test -f .factory/SPEC.md && test -f .factory/ARCHITECTURE.md
test -f .factory/TASKS.md && test -f .factory/SECURITY_AUDIT.md
grep -c "Retries:" .factory/TASKS.md
test -s reports/validation/BASELINE.md
test -s reports/audit/AUDIT_REPORT.md
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| El working tree tiene mitigaciones sin commit | Documentadas como `PARTIAL`; no se marcan `[x]` hasta test/commit. |
| Node/npm no disponibles en el shell del arquitecto | Baseline citado desde el orquestador; el runbook exige Node 22. |
| Cambios concurrentes durante la documentación | Snapshot con commit + fecha; `ITERATION_LOG.md` registra el estado. |

## ARTEFACTOS

`.factory/{SPEC,ARCHITECTURE,TASKS,SECURITY_AUDIT}.md`, `.factory/{DATA_MODEL,API_CONTRACTS,SOURCE_REGISTRY,AI_GOVERNANCE,TEST_STRATEGY,DEPLOYMENT}.md`, `.factory/ADR/*`, `docs/*`, `reports/audit/AUDIT_REPORT.md`, `reports/validation/BASELINE.md`.
