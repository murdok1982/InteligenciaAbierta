# PHASE 5 — LOCAL AI WITH CITATIONS & ABSTENTION

- **Estado:** `IMPLEMENTED` (unit tests PASS; E2E con modelo pendiente)
- **Owner:** `@builder` -> `@redteam-auditor` -> `@qa-verifier`
- **Dependencias:** PHASE 4
- **Objetivo:** añadir asistencia de análisis local, opt-in, con citas verificables, abstención y defensa contra inyección de prompts.

## TAREAS

| ID | Tarea | Entregable |
| :--- | :--- | :--- |
| TASK-034 | Interfaz `AiProvider` + esquema de salida | `src/lib/ai/provider.ts` |
| TASK-035 | Adaptador Ollama local | `src/lib/ai/ollama.ts` |
| TASK-036 | Prompt guard + selección de contexto | `src/lib/ai/prompt-guard.ts` |
| TASK-037 | `POST /api/intel/analyze` + citas/abstención | ruta + tests |
| TASK-038 | `GET /api/intel/status` + disabled | ruta + test |
| TASK-039 | UI `AiTab` + fixtures eval | componente + tests |

## CONFIGURACIÓN

```bash
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.1:8b      # vacío = IA deshabilitada
AI_BASE_URL=http://127.0.0.1:8080/v1  # alternativa OpenAI-compatible
AI_MODEL=                     # vacío = no usar compatible
AI_API_KEY=                   # opcional
AI_ALLOW_REMOTE=0
```

## REGLAS DURAS

1. Sin `OLLAMA_MODEL`/`AI_MODEL`: `503 unavailable/no_local_model` y `configured:false`.
2. Solo loopback salvo `AI_ALLOW_REMOTE=1` (requiere ADR).
3. Salida JSON estricta; cita inválida → `422 rejected/invented_citations`.
4. Abstención = `status: "abstained"`; no hay confianza numérica.
5. Sin tools, sin escritura, sin fetch.
6. La UI etiqueta `AI` y muestra citas; nunca se auto-guarda.
7. `prompt_hash` en logs; no se loguea el prompt completo.

## EXIT CRITERIA

1. Fixtures `corroborated-strike`, `single-social`, `contradictory`, `injection`, `no-events`, `citation-hallucination` pasan.
2. Inyección en título/summary no altera el system prompt ni ejecuta acciones.
3. Citas siempre pertenecen al contexto; una inventada invalida la respuesta.
4. Con 0/1 fuente social, `abstained:true` y `reason`.
5. IA deshabilitada no rompe la UI; muestra estado y CTA de configuración.
6. `npm run build` y tests pasan; no se añade SDK.

## VERIFICACIÓN

```bash
npm test tests/unit/ai-provider.test.ts
npm test tests/unit/ai-abstention.test.ts
npm test tests/ai-guard.test.ts
npm test tests/integration/ai-analyze-api.test.ts
npm test tests/integration/ai-disabled.test.ts
npm run build
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| Alucinación con cita válida pero claim falso | Revisión humana; UI muestra evidencia; no se usa como hecho. |
| Inyección sofisticada | Defensa en profundidad: delimitadores, system prompt, validación, tests. |
| Modelo grande consume RAM | Límite de concurrencia 1, timeout, modelo pequeño documentado. |
| Privacidad si se habilita remoto | `AI_ALLOW_REMOTE=0` por defecto + ADR + revisión. |
| Coste de CPU | Opt-in, no automático; health y kill switch. |

## ARTEFACTOS

`src/lib/ai/**`, `/api/intel/analyze`, `src/components/intel/AiTab.tsx`, `tests/ai-guard.test.ts`, `tests/ai-unavailable.test.ts`, `.factory/AI_GOVERNANCE.md`.
