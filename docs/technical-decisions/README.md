# DECISIONES TÉCNICAS (ADR) — ÍNDICE

- **Propósito:** registrar decisiones arquitectónicas significativas, su contexto, alternativas y consecuencias.
- **Fuente canónica:** `.factory/ADR/ADR-001.md` … `ADR-006.md`.
- **Registro resumido:** `.factory/ARCHITECTURE.md §7`.
- **Estado:** 6 ADR aceptados; nuevos ADR requieren revisión de `@architect` y, si afectan seguridad, de `@redteam-auditor`.

---

## 1. ÍNDICE

| ADR | Título | Estado | Impacto principal |
| :--- | :--- | :--- | :--- |
| [ADR-001](../../.factory/ADR/ADR-001.md) | Monolito modular Next.js local-first sin nuevas dependencias runtime | `ACEPTADO` | Simplicidad operativa; sin escala horizontal |
| [ADR-002](../../.factory/ADR/ADR-002.md) | Evidence store append-only JSONL + dedupe SHA-256; migración PostgreSQL/PostGIS/pgvector | `ACEPTADO` | Auditoría sin DB; hash chain deferido |
| [ADR-003](../../.factory/ADR/ADR-003.md) | `IntelRecord` canónico con provenance obligatoria y geometría honesta | `ACEPTADO` | Trazabilidad; menos cobertura de fuentes incompletas |
| [ADR-004](../../.factory/ADR/ADR-004.md) | Fusión y grafo deterministas, sin ML en la ruta crítica | `ACEPTADO` | Explicabilidad y tests reproducibles |
| [ADR-005](../../.factory/ADR/ADR-005.md) | IA local opt-in con citas, abstención y sin acciones | `ACEPTADO` | Privacidad; requiere Ollama/hardware |
| [ADR-006](../../.factory/ADR/ADR-006.md) | Escape Leaflet, allowlist upstream, CSP con nonce y proxy de confianza | `ACEPTADO` | Cierra HIGH; `style-src` concesión |

---

## 2. CUÁNDO CREAR UN ADR

Crear un ADR cuando la decisión:

- Añade/elimina una dependencia runtime o de test.
- Cambia el modelo de datos, persistencia o migración.
- Cambia la frontera de seguridad (auth, CSP, allowlist, cifrado).
- Introduce IA, un proveedor remoto o un modelo nuevo.
- Cambia el despliegue (multi-instancia, DB, proxy, cloud).
- Resuelve un Circuit Breaker (3/3 fallos) o una deuda HIGH.

No crear ADR para decisiones locales de implementación reversibles.

---

## 3. PROCESO

1. **Proponer:** copiar la plantilla, asignar número secuencial, estado `PROPUESTO`.
2. **Contexto:** describir el problema, restricciones y evidencia (métricas, hallazgos, tests).
3. **Opciones:** al menos 2 alternativas con pros/contras.
4. **Decisión:** una sola, en imperativo.
5. **Consecuencias:** positivas, negativas y mitigaciones.
6. **Revisión:** `@architect`; seguridad si aplica; `@qa-verifier` si afecta tests.
7. **Registrar:** enlazar desde `ARCHITECTURE.md §7` y este índice; actualizar `TASKS.md` si genera trabajo.
8. **Cambiar:** un ADR aceptado no se edita para contradecirlo; se crea uno nuevo que lo reemplace (`Supersedes: ADR-XXX`).

---

## 4. ESTADOS

| Estado | Significado |
| :--- | :--- |
| `PROPUESTO` | En discusión; no implementar aún. |
| `ACEPTADO` | Decisión vigente; el código debe cumplirla. |
| `RECHAZADO` | Descartado; queda registro del motivo. |
| `REEMPLAZADO` | Sustituido por otro ADR; se indica cuál. |
| `DEPRECADO` | Ya no aplica; no se usa en código nuevo. |

---

## 5. PLANTILLA

```markdown
# ADR-XXX — Título

- **Estado:** `PROPUESTO | ACEPTADO | RECHAZADO | REEMPLAZADO | DEPRECADO`
- **Fecha:** YYYY-MM-DD
- **Decisores:** @architect, @redteam-auditor, ...
- **Supersedes / Superseded by:** ADR-YYY (si aplica)

## Contexto
Problema, restricciones, evidencia.

## Decisión
Qué se decide, en imperativo.

## Consecuencias
Positivas, negativas, mitigaciones.

## Alternativas consideradas
| Alternativa | Motivo de rechazo |

## Referencias
Documentos, tareas, tests.
```

---

## 6. RELACIÓN CON OTROS DOCUMENTOS

| Documento | Relación |
| :--- | :--- |
| `.factory/ARCHITECTURE.md` | Resumen de ADR y diseño vigente |
| `.factory/SPEC.md` | AC afectados por la decisión |
| `.factory/TASKS.md` | Trabajo derivado |
| `.factory/SECURITY_AUDIT.md` | Hallazgos y verificación |
| `.factory/DATA_MODEL.md` | Modelo afectado por ADR-002/003 |
| `.factory/AI_GOVERNANCE.md` | Reglas derivadas de ADR-005 |
| `.factory/DEPLOYMENT.md` | Consecuencias operativas |

---

## 7. REVISIÓN

- Revisar los ADR en cada cambio de fase y antes de un release mayor.
- Un ADR sin consecuencias negativas es sospechoso: toda decisión tiene coste.
- Si el código contradice un ADR aceptado, abrir tarea de corrección o nuevo ADR; no ignorarlo.
