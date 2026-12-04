# POLÍTICA DE GOBIERNO DE DATOS — IRONSIGHT / IAO-X

- **Versión:** 1.0
- **Estado:** `DRAFT` — requiere revisión legal antes de uso comercial
- **Ámbito:** datos ingestados, evidencia, casos, exportaciones, IA local y logs
- **Responsable:** operador del despliegue (rol `operator`)
- **Fecha:** 2026-12-04

> **Aviso:** este documento es una política operativa y técnica, no asesoría legal. El uso comercial, la redistribución o el despliegue en una jurisdicción concreta requieren revisión jurídica y de los términos de cada proveedor.

---

## 1. PRINCIPIOS

1. **Solo fuentes públicas:** no se ingestan datos privados, autenticados, filtrados, comprados ni obtenidos evadiendo controles.
2. **Minimización:** se guarda lo necesario para el análisis (título, resumen, tiempo, lugar, fuente, hash); no se descargan medios ni perfiles completos.
3. **Atribución:** todo dato muestra su fuente y enlace cuando existe.
4. **Propósito:** monitoreo OSINT y análisis de conflicto; no vigilancia de individuos ni perfilado.
5. **Trazabilidad:** `provenance` y `contentHash` de deduplicación; sin fuente no hay evidencia. **No hay hash chain.**
6. **Retención limitada:** la evidencia caduca; los casos se archivan.
7. **Privacidad por defecto:** IA local; sin envío a la nube sin decisión explícita.
8. **Humanos en el bucle:** la IA no decide ni sustituye la verificación.
9. **No daño:** no se publican objetivos, posiciones en tiempo real con intención operativa ni datos que puedan facilitar violencia.
10. **Corrección:** se documentan errores y se corrigen con nuevos eventos/notas, no reescribiendo la historia.

---

## 2. DATOS PERMITIDOS Y PROHIBIDOS

### 2.1 Permitidos

- Titulares y resúmenes de medios públicos.
- Posts públicos de canales de Telegram (sin grupos privados).
- Alertas públicas de protección civil.
- Datos de aeronaves/buques agregados y públicos (ADS-B/AIS), con las limitaciones del proveedor.
- Anomalías térmicas y sismos de agencias públicas.
- Eventos curados con licencia (ACLED) y NOTAM oficiales.
- Precios/mercados y probabilidades (etiquetados como contexto, no hechos).

### 2.2 Prohibidos

- Datos personales (nombres de civiles, direcciones, teléfonos, matrículas, rostros).
- Contenido privado o de grupos cerrados, mensajes directos, bases filtradas.
- Material de abuso, gore explícito o propaganda que viole la ley.
- Bypass de paywalls, CAPTCHA, autenticación o límites de API.
- Datos de menores o categorías especiales.
- Información clasificada o de acceso restringido.
- Contenido que facilite violencia, selección de objetivos o ataques.

Si una fuente entrega PII de forma incidental, se descarta en normalización y no se persiste; si ya está en el store, se marca para purga y se documenta.

---

## 3. CLASIFICACIÓN

| Clase | Ejemplo | Confidencialidad | Retención | Acceso |
| :--- | :--- | :--- | :--- | :--- |
| `PUBLIC` | Titular, alerta pública | Baja | 30 días | Operador |
| `SENSITIVE` | Casos, notas de analista | Alta | Hasta archivar + 90 días | Operador local |
| `SECRET` | Claves API | Crítica | Mientras esté activa | Gestor de secretos |
| `DERIVED` | Fusión, grafo, IA | Media | Efímera/caché | Operador |
| `LOG` | `request_id`, errores | Media | 7 días | Operador |

Los casos pueden contener evaluación sensible; no se exportan ni comparten sin decisión del operador.

---

## 4. LICENCIAS Y ATRIBuciÓN

| Fuente | Obligación | Restricción |
| :--- | :--- | :--- |
| NASA FIRMS / USGS / FAA / defense.gov / CENTCOM | Atribuir | No implicar endorsement |
| ACLED | Atribución y licencia | No redistribuir dataset crudo sin permiso; revisar términos |
| adsb.lol / Neptun / GDELT / Tzeva Adom / alerts.com.ua | Atribuir | APIs no oficiales; sin SLA; respetar límites |
| Medios (Reuters, BBC, NYT, Al Jazeera, etc.) | Enlace y atribución | No reproducir contenido completo; respetar ToS/robots |
| Telegram | Atribuir canal | Contenido público; derechos de autor; no medios |
| Polymarket / Yahoo / CoinGecko | Atribuir | No es asesoría financiera; no es evidencia factual |
| CARTO / OpenStreetMap | Atribución en mapa | Términos de tiles |
| Google Translate / Fonts | — | Privacidad; fuentes a autoalojar (VULN-013) |

**Regla:** si la licencia de una fuente no permite agregación/atribución, se retira del registry y se elimina del store si es necesario.

---

## 5. RETENCIÓN Y BORRADO

| Dato | Default | Configuración | Borrado |
| :--- | :--- | :--- | :--- |
| Evidencia | 30 días | Hardcodeado en `store.ts` (no configurable) | Archivo completo por día |
| Historial legado | 7 días | fijo | Archivo completo |
| Casos | Hasta archivar | — | Lógico (`ARCHIVED`); físico manual con backup |
| Historial de casos | Embebido en el snapshot | — | Sin retención separada |
| Respuestas IA | No persistidas | — | Solo `ai_notes` si el analista guarda |
| Logs | 7 días | rotación externa | Rotación |
| Backups | 14 días | política del operador | Borrado seguro |

- La poda de evidencia no elimina archivos referenciados por un caso `OPEN`.
- El borrado físico de un caso requiere backup previo y registro en `ITERATION_LOG.md`.
- La evidencia exportada sale del control del sistema; el operador es responsable de su custodia.

---

## 6. ACCESO Y SEGURIDAD

- **Modelo:** un operador local; sin auth de aplicación.
- **Requisito:** bind `127.0.0.1` o proxy con TLS + autenticación.
- **Permisos:** `DATA_DIR` 750, propietario UID 1001 en Docker; sin symlinks.
- **Secretos:** variables de entorno/gestor; nunca en repo, logs, capturas o tickets.
- **Exportaciones:** pueden contener datos sensibles; cifrar en tránsito/reposo y limitar destinatarios.
- **Terceros:** la traducción envía texto a Google; si el texto es sensible, deshabilitar traducción o aceptar el riesgo documentado.
- **IA:** loopback por defecto; `AI_ALLOW_REMOTE=1` requiere evaluación de privacidad y ADR.

---

## 7. IA Y DATOS

1. Solo se envían al modelo los eventos seleccionados; nunca el store completo ni notas de casos.
2. No se usa IA para identificar personas ni generar PII.
3. La salida se etiqueta `AI` y no se persiste como evidencia.
4. `questionHash`/`outputHash` se registran en `ai-audit-YYYYMM.jsonl`; la pregunta y el prompt completos no se loguean por defecto.
5. Si se habilita un proveedor remoto, se debe documentar: finalidad, base legal, retención del proveedor, país y opt-out.
6. No se entrena/fine-tunea con datos del proyecto sin aprobación explícita y base legal.
7. El operador puede deshabilitar la IA en cualquier momento (`OLLAMA_MODEL=""`).

---

## 8. CALIDAD Y CORRECCIÓN

- **Fuente única:** se muestra como no corroborada; no se eleva a `CRITICAL` por sí sola.
- **Contradicción:** se muestra `conflicts` y se baja la confianza; no se elige silenciosamente.
- **Error detectado:** se corrige con un evento nuevo o una nota de caso; no se reescribe el JSONL.
- **Retractación de fuente:** se registra como evento/nota y se ajusta la confianza; no se borra la historia.
- **Alucinación IA:** se invalida la respuesta, se registra y se revisa el fixture/modelo.

---

## 9. REDISTRIBUCIÓN Y COMPARTICIÓN

- El export incluye atribución y `schemaVersion`; no eliminar metadatos.
- No redistribuir datos de ACLED/medios/Telegram fuera de lo permitido por sus términos.
- No publicar posiciones de unidades militares en tiempo real con intención operativa.
- Compartir casos solo con destinatarios autorizados; cifrar y registrar el envío.
- La licencia del código (MIT) no cubre los datos de terceros.

---

## 10. SOLICITUDES DE RETIRADA O CORRECCIÓN

1. Recibir la solicitud (fuente, URL, motivo, contacto).
2. Verificar identidad y legitimidad; no ejecutar solicitudes anónimas sin evidencia.
3. Localizar el dato en el store/casos (`record.id`, `sourceUrl`).
4. Si procede: dejar de ingestarlo (registry), añadir nota de corrección, purgar si hay obligación legal.
5. Documentar la decisión y la fecha; no borrar la auditoría.
6. Responder al solicitante dentro del plazo aplicable.

---

## 11. INCIDENTES DE DATOS

| Incidente | Acción inmediata | Notificación |
| :--- | :--- | :--- |
| Exposición de casos | Contener, rotar claves, preservar logs | Operador; según ley aplicable |
| PII incidental | Purgar, registrar, revisar fuente | Operador |
| Corrupción de evidencia | Restaurar backup, preservar corrupto | Operador |
| Fuente ilegal | Retirar del registry, purgar | Operador |
| Fuga vía IA remota | Deshabilitar IA, rotar secretos | Operador/proveedor |

Plazo de contención: inmediato; postmortem en 5 días hábiles.

---

## 12. ROLES Y RESPONSABILIDADES

| Rol | Responsabilidad |
| :--- | :--- |
| `operator` | Custodia del host, backups, claves, despliegue, cumplimiento |
| `analyst` | Uso responsable, verificación, no introducir PII, reportar errores |
| `@architect` | Mantener el modelo, registry y políticas alineadas |
| `@redteam-auditor` | Revisar controles y hallazgos |
| `@qa-verifier` | Verificar AC y evidencia |

---

## 13. REVISIÓN

- **Trimestral:** fuentes, licencias, retención y accesos.
- **Por cambio:** nueva fuente, nueva categoría de dato, IA remota, export o integración.
- **Registro:** `ITERATION_LOG.md` y versión de esta política.
- **Criterio de aprobación:** sin fuentes prohibidas, con atribución, retención definida y control de acceso documentado.
