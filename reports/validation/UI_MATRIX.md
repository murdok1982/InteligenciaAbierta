# Matriz de validación UI — `/intelligence`

Fecha: 2026-12-04 · Chromium headless real (`--window-size`) · Datos reales del feed.

| Breakpoint | Método | Resultado |
| :--- | :--- | :--- |
| 1440×900 | Captura real `screenshots/workbench-1440.png` | Sin overflow; header, tabs, tarjetas y dos columnas legibles |
| 768×900 | Captura real `screenshots/workbench-768.png` | Header en dos filas, grids a 6 columnas, tabs completos, sin solapamientos |
| 375×900 | Captura real `screenshots/workbench-375.png` | Marca en una línea, subtítulo oculto, grids a 1 columna, tablist con scroll interno; sin scroll horizontal de página |

## Estados verificados

- **Loading:** skeletons estructurales en Overview, Fusion, Sources, Graph, Cases y AI.
- **Empty:** filtros sin coincidencias, caso sin seleccionar, ausencia de evidencia.
- **Error:** `ErrorBanner` con `Retry` y código HTTP en los hooks de datos.
- **IA no disponible:** estado explícito; `503 no_local_model` sin respuesta inventada.
- **Alertas:** severidad HIGH/MEDIUM/LOW con texto, fuente única marcada y confianza “No calibrada”.
- **Grafo:** 150 nodos renderizados de 600 con aviso de truncamiento y panel de detalle.

## Accesibilidad

- Tabs WAI-ARIA con `role`, `aria-selected`, `aria-controls`, roving tabindex y flechas/Home/End.
- `aria-live` en resultados de análisis y estados de carga.
- Etiquetas en formularios, `type="button"` y enlaces externos con `rel="noopener noreferrer"`.
- `focus-visible` con outline cian de 2 px y offset.
- Severidad indicada con texto, no solo color.

## Pendiente

- Medición automática de contraste WCAG y auditoría Lighthouse formal.
- Prueba con lector de pantalla real (NVDA/VoiceOver).
