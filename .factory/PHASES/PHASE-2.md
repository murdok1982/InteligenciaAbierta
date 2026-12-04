# PHASE 2 — CANONICAL MODEL, SOURCE REGISTRY & NORMALIZATION

- **Estado:** `IMPLEMENTED` (tests unitarios PASS); faltan tests de integración HTTP
- **Owner:** `@builder` -> `@qa-verifier`
- **Dependencias:** PHASE 1 (seguridad base)
- **Objetivo:** definir `IntelRecord` y convertir artículos upstream en registros con provenance, sin inventar fechas ni geometría.

## TAREAS

| ID | Tarea | Entregable |
| :--- | :--- | :--- |
| TASK-021 | `IntelRecord`, `Provenance`, `GeoPoint`, `confidence`/`quality` | `src/lib/intel/types.ts` |
| TASK-022 | Registro de fuentes con contratos y allowlist | `src/lib/intel/source-registry.ts` |
| TASK-023 | Normalización de artículos + fixtures | `src/lib/intel/normalize.ts` |

## DISEÑO REAL

- `id` UUID; `kind` (`document/article/event/claim`); `sourceId`; sin `theater` ni `schema_version` en el registro.
- `provenance`: `sourceId`, `provider`, `sourceUrl`, `attribution`, `license`, `termsUrl`, `collectionMethod`, `collectedAt`, `publishedAt`, `originalLanguage`.
- Tiempos: `publishedAt` (nullable), `firstSeenAt`, `lastSeenAt`, `ingestedAt`.
- `quality` = completitud (`completeness-v1`), no verdad.
- `confidence` = `{ value: null, calibrated: false }`; no se muestran porcentajes.
- `geo` = `GeoPoint` (`place`, `precisionKm`, `aggregation`) o `null`; sin jitter.
- Dedupe: `contentHash = sha256(title_normalizado + "|" + sourceUrl)`.
- `entities` por regex `regex-v1`; `topics` por reglas.
- Los registros incompletos se conservan con `publishedAt:null`/`geo:null`; no se inventan.

## ALCANCE DE NORMALIZACIÓN

`normalize.ts` normaliza artículos RSS y eventos derivados; **no** hay un adaptador por cada proveedor. Las rutas legacy (adsb, AIS, FIRMS, USGS, GDELT, ACLED, FAA, mercados) siguen devolviendo sus formas propias y no se convierten todavía a `IntelRecord` (brecha de Fase futura).

## EXIT CRITERIA

1. `IntelRecord` conserva provenance; fecha inválida → `null`; geo sin referencia → `null`; `confidence.value` es `null`.
2. Todos los hosts de ingesta están en `upstream-policy`/registry.
3. `tests/intel.test.ts` cubre normalize, provenance, calidad, contentHash, fusión/grafo/alertas/reporte.
4. Un registro sin coordenada queda `geo:null`, nunca con centro de teatro.
5. `npm test tests/intel.test.ts tests/security-policy.test.ts` pasa (128 tests globales).

## VERIFICACIÓN

```bash
npm test tests/intel.test.ts
npm test tests/security-policy.test.ts
npm run typecheck
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| Fuentes cambian de forma | `safeParse`/limpieza + tests; rutas legacy separadas. |
| Pérdida de cobertura por provenance estricta | Se conserva el registro con nulls; se mide calidad. |
| Duplicados por títulos traducidos | `contentHash` + dedupe semántico. |
| Mercado como evidencia | `kind`/temas y UI; no se eleva a alerta militar. |

## ARTEFACTOS

`src/lib/intel/{types,source-registry,normalize}.ts`, `tests/intel.test.ts`, `tests/security-policy.test.ts`.
