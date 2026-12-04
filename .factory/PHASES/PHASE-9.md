# PHASE 9 — RELEASE, DOCUMENTATION & HANDOVER

- **Estado:** `PENDING`
- **Owner:** `@architect` -> `@qa-verifier` -> `@redteam-auditor`
- **Dependencias:** PHASE 8
- **Objetivo:** entregar un release candidate reproducible, documentado y aprobado, con operación y rollback probados.

## TAREAS

| ID | Tarea | Entregable |
| :--- | :--- | :--- |
| TASK-057 | README + RUNBOOK actualizados | docs operativas |
| TASK-058 | Release candidate Docker/standalone + checklist | imagen + `RELEASE_CHECKLIST.md` |
| TASK-059 | Aceptación final y firma | `SPEC/TASKS/SECURITY_AUDIT` cerrados |

## CHECKLIST DE RELEASE

- [ ] `npm run verify` exit 0 (typecheck + lint + test + build).
- [ ] `npm audit --audit-level=high` exit 0.
- [ ] 30/30 AC verificados con evidencia.
- [ ] 0 CRITICAL/HIGH abiertos; sign-off `APPROVED`.
- [ ] `/api/health` responde `ok|degraded` en standalone.
- [ ] `docker build` y `docker run` funcionan como no-root.
- [ ] `docker-compose.yml` bindea `127.0.0.1` (o proxy documentado).
- [ ] `DATA_DIR` es escribible por UID 1001; backup/restore probado.
- [ ] CSP/HSTS verificadas con `curl -sI`.
- [ ] Fuentes locales; sin `fonts.googleapis.com`.
- [ ] IA deshabilitada por defecto; health correcto.
- [ ] README/RUNBOOK sin placeholders y con comandos exactos.
- [ ] `ITERATION_LOG.md` con el commit del release.

## EXIT CRITERIA

1. `SPEC.md` sin AC pendientes; `TASKS.md` 59/59 `[x]`.
2. `SECURITY_AUDIT.md` `Ready for Production Delivery: APPROVED`.
3. `README.md` permite arrancar en < 10 min desde cero.
4. `RUNBOOK` cubre caída de fuente, corrupción, rate limit, SSE, IA y restore.
5. Release candidate identificado por tag/commit y reproducible.
6. No hay secretos, placeholders ni mocks en producción.

## VERIFICACIÓN

```bash
npm run verify
npm audit --audit-level=high
docker build -t ironsight:rc .
docker run --rm -d --name ironsight-rc -p 127.0.0.1:3000:3000 \
  -e DATA_DIR=/data -v ironsight-rc-data:/data ironsight:rc
curl -fsS http://127.0.0.1:3000/api/health
curl -sI http://127.0.0.1:3000/ | grep -i "content-security-policy\|x-frame-options\|x-content-type-options"
docker stop ironsight-rc && docker rm ironsight-rc
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| Release con deuda HIGH | Gate bloqueante; no se firma. |
| Docker root/permisos | Usuario 1001, volumen probado, `no-new-privileges`. |
| Documentación desactualizada | TASK-057 como requisito del release. |
| Sin rollback probado | Ensayo de restore/rollback en Fase 9. |
| Exposición accidental | Bind local por defecto + checklist de red. |

## HANDOVER

- Entregar: tag, imagen, `.env.example`, backups, `RUNBOOK`, matriz AC, auditoría.
- Operador: revisar `docs/operations/RUNBOOK.md` y ejecutar un restore de prueba.
- Siguiente ciclo: registrar feedback en `ITERATION_LOG.md`; no reabrir alcance sin ADR.
