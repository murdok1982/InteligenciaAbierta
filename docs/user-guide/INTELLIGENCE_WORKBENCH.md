# GUÍA DE USUARIO — WORKBENCH DE INTELIGENCIA

- **Producto:** INTELIGENCIA ABIERTA (IAO-X)
- **Estado:** dashboard (`/`), replay (`/replay`) y workbench (`/intelligence`) están `IMPLEMENTED`; la verificación visual final de `@ui-artisan` está pendiente.
- **Audiencia:** analista OSINT local
- **Fecha:** 2026-12-04

---

## 1. QUÉ ES (Y QUÉ NO ES)

INTELIGENCIA ABIERTA (IAO-X) agrega fuentes públicas para observación de conflictos. **No** es un sistema de mando, no confirma ataques en tiempo real y no sustituye la verificación humana. Cada dato conserva una fuente y procedencia; la confianza no está calibrada y no se presenta como porcentaje. La ausencia de datos también es un estado que se muestra.

**Tres capas que debes distinguir:**

| Capa | Significado | Cómo se muestra |
| :--- | :--- | :--- |
| `RAW` | Evento tal como lo reporta una fuente | Badge de fuente, hora, enlace |
| `DERIVED` | Fusión/grafo calculado por el sistema | Badge `DERIVED`, rationale, `recordIds` |
| `AI` | Texto generado por un modelo local | Badge `AI`, citas, abstención |

Si una conclusión no tiene `record.id` y fuente, no es evidencia.

---

## 2. ESTADO ACTUAL VS. FUTURO

| Vista | Ruta | Estado | Qué puedes hacer hoy |
| :--- | :--- | :--- | :--- |
| Dashboard | `/` | `IMPLEMENTED` | Ver mapa, paneles, alertas, mercados, salud de fuentes. |
| Replay | `/replay` | `IMPLEMENTED` | Reproducir historial JSONL si `DATA_DIR` está activo. |
| Workbench | `/intelligence` | `IMPLEMENTED` | Overview, Fusion, Sources, Graph, Cases, AI. |
| Kiosco | `/?kiosk=1` | `IMPLEMENTED` | Mapa a pantalla completa para monitor. |

Si `/intelligence` no carga, revisa `/api/intel/status` y la consola del navegador (CSP).

---

## 3. PRIMEROS PASOS (DASHBOARD ACTUAL)

1. Abre `http://127.0.0.1:3000`.
2. Selecciona el teatro: **IRAN / ISRAEL**, **RUSSIA / UKRAINE**, **TAIWAN / CHINA**.
3. Revisa el indicador de salud (esquina): verde = fuentes OK; ámbar = degradado; rojo = caído.
4. Usa las capas del mapa: `AIR`, `NAV`, `STRIKES`, `RANGE`, `CITIES`, `DIST`, `UNREST`.
5. Si un panel está vacío, comprueba si dice “sin datos” o “fuente no disponible”. No son lo mismo.

**Consejo:** no interpretes un panel vacío como calma. Mira el estado de la fuente y la hora de última actualización.

---

## 4. CONCEPTOS DEL WORKBENCH

### 4.1 Evento

Unidad mínima de evidencia (`IntelRecord`): título, resumen, tipo (`article`/`event`/`claim`/`document`), fuente, publicación, primera captura, ingesta, geografía (o `null`), calidad y procedencia.

**Qué revisar siempre:**
- `sourceId`, atribución y enlace original.
- `publishedAt` (fuente) vs. `firstSeenAt` (primera captura) vs. `ingestedAt` (procesamiento). Los tres son UTC y distintos.
- `geo`: `place`, `precisionKm`, `aggregation` (referencia de lugar aproximada), o `null`.
- `claimClass`: `SOURCE_CLAIM`, `OBSERVED_FACT`, `ANALYST_ASSESSMENT`, `AI_HYPOTHESIS`, `UNVERIFIED` o `CONTRADICTED`.
- `confidence.calibrated` (hoy `false`) y `quality.value` (completitud).

### 4.2 Provenance

Datos que responden: ¿de dónde salió?, ¿cuándo se publicó y cuándo se capturó?, ¿qué licencia y atribución tiene?, ¿qué `contentHash` lo deduplica? No hay firma criptográfica ni cadena de hashes: el hash identifica contenido normalizado para deduplicación.

### 4.3 Calidad y confianza

- **Calidad (0–100):** completitud de metadatos (`completeness-v1`), **no veracidad**.
- **Confianza:** `value` es `null` y `calibrated: false`; **no se muestran porcentajes** hasta que exista calibración empírica. La ausencia de porcentaje no significa baja confianza.
- **Correlación:** agrupa evidencia relacionada; incluye `ruleIds`, explicación, `limitations` y `alternatives`, no una probabilidad.
- **Alertas:** severidad cualitativa (`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`) y límite explícito: una sola fuente no verificada nunca produce `CRITICAL`.

**Regla práctica:** trata toda correlación como indicio hasta verificar las fuentes; no existe un umbral numérico de confianza.

### 4.4 Fusión

Agrupa reportes duplicados por similitud de titular y correlaciona por entidades/tiempo. Muestra:
- `evidence.recordIds` que la componen y `evidence.sourceIds`.
- `evidence.ruleIds` (p. ej. `CORR-ENTITY-TEMPORAL-001`, `CORR-CONTRADICTION-001`, `CORR-TREND-001`).
- `evidence.explanation`, `limitations` y `alternatives`.

Co-ocurrencia temporal o geográfica **no** es causalidad. Si no entiendes por qué se agrupó, abre los registros y revisa horas, entidades y fuentes.

### 4.5 Grafo

Proyección en lectura sobre la evidencia (no una base de grafos). Nodos: registro, entidad y fuente. Aristas: `MENTIONS`, `REPORTED_BY`, `RELATED_TO`, `CONTRADICTS`, `SUPPORTS`. Cada arista lleva `evidenceIds`.

`RELATED_TO` indica co-ocurrencia en un registro, no una afirmación causal ni responsabilidad.

### 4.6 IA local

- Es **opt-in**: si no hay `OLLAMA_MODEL` (u otro proveedor local) verás “IA local no configurada” y la API responde `503 no_local_model`.
- Responde solo sobre los registros que seleccionas (máximo 12).
- Cada afirmación debe citar `[EV:<id>]`; una cita inventada rechaza la respuesta completa (`422 invented_citations`).
- Si la evidencia es insuficiente, se abstiene. **La abstención es un buen resultado.**
- El modelo no escribe en el store; se registra una auditoría local (`DATA_DIR/ai-audit-YYYYMM.jsonl`) con hashes de pregunta/salida, no con la pregunta en claro.

### 4.7 Casos

Un caso es una investigación local con título, pregunta, estado, etiquetas, evidencia enlazada, notas/hipótesis/evaluaciones e historial de revisiones. Cada actualización añade un snapshot append-only y un elemento de historial. **No hay control optimista ni `409`**: es un modo local de un operador; evita editar el mismo caso en dos pestañas a la vez.

---

## 5. FLUJO DE TRABAJO RECOMENDADO

```text
1. Detectar: dashboard/alertas → evento o cluster anómalo.
2. Verificar: abrir provenance, fuente original, hora y geo.
3. Corroborar: buscar el mismo hecho en otras fuentes/clusters.
4. Contextualizar: grafo (actor/lugar), mercados (solo contexto).
5. Documentar: crear caso, enlazar evidencia, escribir nota.
6. Analizar (opcional): IA sobre evidencia seleccionada; revisar citas.
7. Exportar: GeoJSON/JSON con provenance para informe.
8. Revisar: si hay contradicción, actualizar caso; no borrar historia.
```

---

## 6. ESTADOS DE UI

| Estado | Qué verás | Qué hacer |
| :--- | :--- | :--- |
| Loading | Skeletons por panel | Esperar; no asumir vacío. |
| Empty | “Sin eventos en la ventana” + CTA | Ampliar ventana/teatro; revisar fuente. |
| Error | Banner con código + `Retry` | Reintentar; revisar `/api/health`. |
| Stale | Algunas rutas conservan la última copia buena (`x-ironsight-stale: 1`); la UI del workbench no siempre lo muestra todavía | Tratar como dato viejo; comprobar hora y `/api/health`. |
| Disabled | “No configurado” (AIS/ACLED/IA) | Configurar variable o ignorar. |

---

## 7. ATAJOS Y ACCESIBILIDAD

- `Tab` / `Shift+Tab`: navegar controles.
- `Enter`/`Espacio`: activar botón o capa.
- `Esc`: cerrar drawer/popup.
- `?`: ayuda de atajos (si está implementada).
- Foco visible cian; todo control tiene nombre accesible.
- En móvil, los paneles se colapsan; el mapa mantiene 320 px mínimo.

---

## 8. LÍMITES CONOCIDOS

1. **Sin autenticación:** no expongas la app en red sin proxy.
2. **Cobertura variable:** ADS-B/AIS dependen de receptores; pueden faltar.
3. **Geolocalización:** si no hay coordenada verificable, no hay pin. Es intencional.
4. **Traducción:** puede fallar o perder matices; muestra el original si está disponible.
5. **Mercados:** Polymarket es opinión, no hecho.
6. **IA:** puede alucinar; por eso hay citas, abstención y revisión humana.
7. **Retención:** la evidencia caduca a los 30 días (hardcodeado); exporta lo que necesites conservar.

---

## 9. PREGUNTAS FRECUENTES

**¿Por qué no veo un evento que sí está en la fuente?**
Puede haberse rechazado por falta de provenance/geo, estar fuera de la ventana, duplicado o la fuente no estar en el registry.

**¿Por qué el pin está en el centro de la ciudad y no en el lugar exacto?**
Es una referencia de lugar configurada y etiquetada como aproximada; el sistema no inventa coordenadas. Si no hay referencia, no hay pin.

**¿Por qué la IA dice que no puede responder?**
Porque la evidencia es insuficiente/contradictoria o de una sola fuente social. Es el comportamiento correcto.

**¿Puedo borrar un caso?**
Se archiva lógicamente. El borrado físico es una operación de host con backup y auditoría.

**¿Dónde están mis datos?**
En `DATA_DIR` (JSONL). Sin `DATA_DIR`, no se persiste nada.

**¿Cómo exporto?**
`/api/export` (GeoJSON/JSON, `schemaVersion:2`) o el export de caso (`/api/cases/:id/export` en markdown/json/csv/geojson). Incluye procedencia; no elimines los metadatos.

---

## 10. REPORTAR PROBLEMAS

Incluye:
- Fecha/hora UTC y teatro.
- Ruta y `request_id` (cabecera de respuesta).
- Fuente/evento afectado.
- Captura o texto del error (sin datos sensibles).
- Si es seguridad, sigue `docs/security/THREAT_MODEL.md` y no publiques el payload.
