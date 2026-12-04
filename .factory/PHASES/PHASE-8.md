# PHASE 8 — QA GATE, LOAD & ADVERSARIAL AUDIT

- **Estado:** `PENDING`
- **Owner:** `@qa-verifier` -> `@redteam-auditor`
- **Dependencias:** PHASE 1–7
- **Objetivo:** demostrar que los 30 AC son verificables, que no hay regresiones de seguridad y que el sistema se mantiene estable bajo carga.

## TAREAS

| ID | Tarea | Entregable |
| :--- | :--- | :--- |
| TASK-050 | Matriz AC → test/evidencia | `AC_MATRIX.md`, `SPEC.md` actualizado |
| TASK-051 | Integración con fetch mockeado + fixtures | `tests/integration/**` |
| TASK-052 | Suite de seguridad completa | `tests/security/**` |
| TASK-053 | Auditoría UI + matriz | `UI_MATRIX.md` |
| TASK-054 | Soak 1 h | `SOAK.md` |
| TASK-055 | Re-auditoría AppSec + sign-off | `SECURITY_AUDIT.md` |
| TASK-056 | Build/perf | `PERFORMANCE.md` |

## GATES

```bash
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run build
npm audit --audit-level=high
find "$DATA_DIR" -name "*.jsonl" -print0 | xargs -0 -n1 jq -c . >/dev/null
node scripts/audit-ui.mjs --strict
node tests/perf/soak.mjs --duration=3600
```

## EXIT CRITERIA

1. 30/30 AC con test o evidencia registrada; ninguno “verificado” por inspección informal.
2. 0 fallos; 128 tests/19 archivos reportados; cobertura aún no medida.
3. 0 CRITICAL/HIGH abiertos; MEDIUM/LOW con decisión documentada.
4. Soak: memoria < 512 MiB, sin timers huérfanos ni crecimiento de mapas.
5. Build standalone arranca y `/api/health` responde.
6. `AUDIT_REPORT` y `BASELINE` actualizados con commit y comandos.

## EVIDENCIA OBLIGATORIA

| Campo | Ejemplo |
| :--- | :--- |
| Fecha | 2026-12-05 |
| Commit | `abc1234` |
| Comando | `npm test` |
| Exit code | `0` |
| Resumen | 180 tests, 0 fallos, 7.2 s |
| AC | AC-01..AC-30 |
| Limitaciones | Soak en hardware X, no en CI |

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| Tests que pasan por mockear la lógica | Revisión de `@qa-verifier`; tests de contrato reales. |
| Cobertura alta sin assertions útiles | Revisar mutaciones/edge cases; no perseguir %. |
| Soak no representativo | Documentar hardware y límites; repetir en release. |
| Auditoría superficial | Checklist §2 completo + tests de regresión por VULN. |
| Flakiness | Fake timers, sin red, sin sleeps. |

## ARTEFACTOS

`reports/validation/{AC_MATRIX,UI_MATRIX,SOAK,PERFORMANCE}.md`, `.factory/SECURITY_AUDIT.md`, `tests/**`, `scripts/**`.
