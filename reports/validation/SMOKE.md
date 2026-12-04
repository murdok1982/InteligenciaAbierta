# Smoke test de runtime — 2026-12-04

Servidor de producción (`next build` + `next start`), `DATA_DIR` temporal,
`127.0.0.1`, sin modelo local configurado.

| Comprobación | Comando | Resultado |
| :--- | :--- | :--- |
| Página principal | `curl -I /` | 200 + CSP con `nonce-`, `frame-ancestors 'none'`, `X-Frame-Options: DENY` |
| Nonce en scripts | `curl / \| grep nonce` | Los `<script>` de Next incluyen el nonce de la petición |
| HSTS en loopback | `curl -I /intelligence` | Ausente (evita forzar HTTPS en desarrollo local) |
| Workbench | `curl /intelligence` | 200, "Analyst Workbench" presente |
| Source Registry | `GET /api/intel/sources` | 65 fuentes, contratos con licencia/atribución |
| Ingesta + fusión | `GET /api/intel/feed?conflict=iran-israel` | 200, ~170 registros canónicos, correlaciones explicables |
| Estado de IA | `GET /api/intel/status` | `localAI.configured=false` (honesto, sin modelo) |
| IA sin modelo | `POST /api/intel/analyze` | 503 `no_local_model`; no se genera respuesta |
| Caso | `POST /api/cases` | 201, snapshot persistido en JSONL |
| Nota de caso | `PATCH /api/cases/:id` | 200, historial incrementado |
| Export de informe | `GET /api/cases/:id/export?format=markdown` | 200 `text/markdown`, 10 secciones y citas `[EV:...]` |
| Provenance | `GET /api/intel/provenance/:id` | 200 con `provenance` + `contentHash` |
| UUID inválido | `GET /api/intel/provenance/not-a-uuid` | 400 |
| CSRF cross-origin | `POST /api/cases` con `Origin: https://evil.example` | 403 |
| Persistencia | `DATA_DIR` | `intel-YYYYMMDD.jsonl`, `cases-YYYY-MM.jsonl`, `ai-audit-YYYYMM.jsonl` creados |

## Evidencia de navegador

- `/intelligence` renderiza con estilos (6 pestañas, skeletons y datos reales).
- Overview: capacidades reales, 170 registros, 3 alertas, fuentes degradadas visibles.
- Fusion: tarjetas con fuente, publicado vs capturado, calidad, claim class y "confianza no calibrada".
- Sources: tabla de 65 fuentes con salud, licencia, términos y límites.
- Graph: SVG con 150 nodos renderizados de 600, aviso de truncamiento y detalle por evidencia.
- Cases: caso creado vía API visible, detalle con notas, evidencia y exportaciones.
- AI: estado vacío; al no haber modelo local la UI muestra que la respuesta sería unavailable y nunca inventada.
- Consola del navegador: 0 errores.

Pendiente: matriz formal 375/768/1440 y auditoría WCAG automatizada (ver
`.factory/TEST_STRATEGY.md` y `reports/validation/UI_MATRIX.md`).
