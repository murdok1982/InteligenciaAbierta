# PHASE 7 — INTELLIGENCE WORKBENCH UI

- **Estado:** `IMPLEMENTED` — verificación UI/estados pendiente
- **Owner:** `@builder` -> `@ui-artisan` -> `@qa-verifier`
- **Dependencias:** PHASE 3, 4, 5, 6
- **Objetivo:** entregar `/intelligence` como consola de análisis con estados completos, responsive y accesible, sin romper el dashboard existente.

## TAREAS

| ID | Tarea | Entregable |
| :--- | :--- | :--- |
| TASK-044 | Shell + tokens + primitivas UI | `/intelligence`, `components/ui/**` |
| TASK-045 | `OverviewTab` (registros/procedencia) | explorador de evidencia |
| TASK-046 | `FusionTab` | correlaciones/limitaciones/alternativas |
| TASK-047 | `GraphTab` sin dependencias | grafo SVG accesible |
| TASK-048 | Export v2 + export de caso | `report.ts`, rutas |
| TASK-049 | Auditoría responsive/a11y | `UI_MATRIX.md` |

## DISEÑO

- Tokens existentes + `--text-muted`, `--border-strong`, `--ai-accent`, radios 4/8/12.
- JetBrains Mono; escala 4 px; densidad de panel 12–13 px.
- Badges `RAW`, `DERIVED`, `AI`, `STALE`.
- Layout: mapa/lista/panel; 12 columnas en 1440, 6 en 768, 1 en 375.
- Estados obligatorios: skeleton, empty con CTA, error con retry y código.
- Foco visible cian; navegación completa por teclado; contraste AA.

## EXIT CRITERIA

1. `/intelligence` carga sin errores y sin IA configurada.
2. Filtros/paginación de eventos funcionan; drawer muestra provenance.
3. `FusionTab` enlaza cada correlación a su evidencia y explica limitaciones.
4. `GraphTab` respeta límites, selecciona con teclado y no bloquea el hilo.
5. Export v2 descarga GeoJSON/JSON con provenance y sin SSRF.
6. 375/768/1440 sin scroll horizontal; sin texto < 9 px.
7. `node scripts/audit-ui.mjs --strict` y `npm run build` pasan.

## VERIFICACIÓN

```bash
npm run build
node scripts/audit-ui.mjs --strict
npm test tests/unit/graph-layout.test.ts
npm test tests/integration/export-v2.test.ts
# Manual: 375/768/1440, Tab/Shift+Tab/Enter/Esc, zoom 200 %, contraste
```

## RIESGOS

| Riesgo | Mitigación |
| :--- | :--- |
| Densidad excesiva en móvil | Colapso de paneles, tabs, mapa 320 px mínimo. |
| Grafo pesado | Límite 200 nodos, Canvas/SVG simple, sin animaciones costosas. |
| IA domina la UI | Panel separado, opt-in, etiqueta AI. |
| Hardcodes de color | Tokens + auditoría `audit-ui`. |
| Romper dashboard | Cambios aislados en `/intelligence` y `components/ui`; regresión visual. |

## ARTEFACTOS

`src/app/intelligence/**`, `src/components/{intel,ui}/**`, `src/app/globals.css`, `scripts/audit-ui.mjs`, `reports/validation/UI_MATRIX.md`.
