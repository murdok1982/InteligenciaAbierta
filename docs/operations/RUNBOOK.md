# RUNBOOK DE OPERACIÓN — IRONSIGHT / IAO-X

- **Versión:** 1.0
- **Última revisión:** 2026-12-04
- **Audiencia:** operador del host, analista con acceso a shell
- **Alcance:** arranque, diagnóstico, incidentes, backup/restore, rotación de claves, actualización y rollback.

> **Advertencia de frontera:** la aplicación no tiene autenticación. No publicar el puerto `3000` en una red no confiable. Usar `127.0.0.1` o un reverse proxy con TLS + autenticación (ver `.factory/DEPLOYMENT.md §6`).

---

## 1. ARRANQUE RÁPIDO

```bash
# Requisito
node -v         # v22.x
npm ci

# Opcional: persistencia
export DATA_DIR="$PWD/data-history"

# Desarrollo
npm run dev

# Producción local
npm run verify
HOSTNAME=127.0.0.1 PORT=3000 npm start
```

Verificar:

```bash
curl -fsS http://127.0.0.1:3000/api/health | jq '.status, .sources[] | select(.ok==false)'
```

Sin `DATA_DIR`, la app funciona pero no persiste evidencia; `/api/history` devuelve `enabled:false`.

---

## 2. VARIABLES Y ESTADO

| Variable | Efecto | Cómo verificar |
| :--- | :--- | :--- |
| `DATA_DIR` | Activa persistencia | `ls -la "$DATA_DIR"` |
| `AISSTREAM_API_KEY` | AIS en vivo | `/api/ships` → `aisLive:true` |
| `ACLED_API_KEY/EMAIL` | ACLED | `/api/acled` → `enabled:true` |
| `FAA_NOTAM_*` | NOTAM | `/api/notams` → `enabled:true` |
| `TRUST_PROXY` | Rate limit confiable | `curl` con XFF no debe crear buckets |
| `OLLAMA_MODEL` / `AI_MODEL` | IA | `/api/intel/status` → `localAI.configured:true` |

Nunca imprimir valores de claves en logs o tickets. Usar `test -n "$VAR" && echo set`.

---

## 3. HEALTH Y DIAGNÓSTICO

```bash
# Salud general
curl -s http://127.0.0.1:3000/api/health | jq

# Estado por fuente y breakers
curl -s http://127.0.0.1:3000/api/health | jq '.sources[] | {name,ok,status,ms,error}'
curl -s http://127.0.0.1:3000/api/health | jq '.circuitBreakers'

# Historia y persistencia
curl -s 'http://127.0.0.1:3000/api/history?type=alerts&hours=1' | jq '{enabled,count}'

# IA
curl -s http://127.0.0.1:3000/api/intel/status | jq '.capabilities.localAI'
```

Interpretación:

| Salida | Significado | Acción |
| :--- | :--- | :--- |
| `status: ok` | Todas las fuentes OK | Nada |
| `status: degraded` | 1–2 fuentes caídas | Revisar `sources` y breaker |
| `status: down` | > 2 fuentes caídas | Revisar red/DNS/proxy; la UI sigue operando con stale |
| `ok:false, status:0` | Timeout/DNS | Probar `curl` al host desde el servidor |
| `circuitBreakers.*.open:true` | Breaker abierto | Esperar cooldown; no reiniciar en bucle |

---

## 4. INCIDENTES FRECUENTES

### 4.1 Una fuente devuelve 503 / panel vacío

1. Confirmar en `/api/health` si la fuente está `ok:false`.
2. Probar conectividad: `curl -I --max-time 8 <url>` (sin claves).
3. Revisar logs del proceso (`docker logs -f ironsight` o `journalctl -u ironsight -f`).
4. Si hay stale, la UI debe mostrar `STALE`; no confundir con “sin datos”.
5. Si el breaker está abierto, esperar 30 s–5 min; no reiniciar el proceso (perdería el estado y la caché).
6. Si la fuente cambió de formato, abrir tarea de adaptador (`TASK-023`) y registrar en `ITERATION_LOG.md`.

### 4.2 Rate limit 429 constante

1. Verificar si hay proxy delante: `TRUST_PROXY=1` y `TRUSTED_PROXY_HOPS=1`.
2. Sin proxy, el rate limit debe usar una clave local; si se configuró `TRUST_PROXY` sin proxy, un cliente puede spoofear.
3. Revisar límites en `src/lib/security/rate-limit.ts` (TASK-013).
4. Para una sesión legítima bloqueada, reiniciar el proceso limpia los buckets en memoria (solo instancia única).

### 4.3 SSE se corta o no actualiza

1. Probar directo: `curl -N http://127.0.0.1:3000/api/alerts/stream?conflict=iran-israel`.
2. Si directo funciona y por proxy no: `proxy_buffering off`, `proxy_cache off`, `proxy_read_timeout 3600s`.
3. Si el servidor cierra a los 10 min, es esperado; el cliente debe reconectar con backoff.
4. Revisar timers huérfanos tras TASK-017.

### 4.4 JSONL corrupto o edición manual

1. **No editar ni “reparar”** el JSONL. **No hay hash chain** que detecte edición manual; la detección es por JSON inválido o por comparación con backup.
2. Detener la app.
3. Identificar el archivo (`intel-YYYYMMDD.jsonl`, `cases-YYYY-MM.jsonl`, `ai-audit-YYYYMM.jsonl`) y la línea inválida con `jq -c . archivo.jsonl`.
4. Copiar el archivo a cuarentena (`/var/lib/ironsight/quarantine/`).
5. Restaurar el backup anterior verificado (sha256 del archivo tar).
6. Arrancar y confirmar `/api/intel/status`.
7. Postmortem: causa (disco, edición manual, crash), acciones.

### 4.5 Disco lleno

1. `df -h "$DATA_DIR"`.
2. Revisar tamaño: `du -sh "$DATA_DIR"/*`.
3. La retención de evidencia es de 30 días hardcodeados; no hay variable para reducirla. La poda es oportunista; si urge, archivar/mover manualmente con backup.
4. Borrar backups antiguos fuera del host; no borrar evidencia referenciada por casos `OPEN`.
5. Si el disco está al 100 %, la escritura falla; la app debe seguir leyendo y registrar error.

### 4.6 IA no disponible o responde mal

1. `curl -s http://127.0.0.1:11434/api/tags` y `ollama list`.
2. Verificar `OLLAMA_MODEL`/`AI_MODEL` exacto y la URL del proveedor.
3. Si hay respuestas sin citas/abstención: **deshabilitar IA** (`OLLAMA_MODEL=""` y `AI_MODEL=""`, reiniciar).
4. Preservar `DATA_DIR/ai-audit-YYYYMM.jsonl` (`questionHash`, `outputHash`, estado) y no borrar casos.
5. Revisar fixtures de inyección; actualizar modelo solo tras evaluación.

### 4.7 Sospecha de XSS o exposición

1. Si hay indicio de ejecución de script: asumir compromiso del navegador del analista.
2. Cerrar sesiones/pestañas; no reutilizar el navegador para la app.
3. Revisar CSP y logs; buscar payloads en fuentes (`<script`, `onerror`, `javascript:`).
4. Rotar claves opcionales si pudieron leerse (`AISSTREAM`, `ACLED`, `FAA`).
5. Aplicar TASK-009..012 si no están; no esperar al release.
6. Registrar en `SECURITY_AUDIT.md` y `ITERATION_LOG.md`.

### 4.8 Exposición accidental del puerto

1. Verificar bind: `ss -ltnp | grep 3000` debe mostrar `127.0.0.1:3000`, no `0.0.0.0`.
2. Si está expuesto: detener el servicio o bloquear en firewall inmediatamente.
3. Revisar accesos en logs; asumir lectura/escritura no autorizada.
4. Restaurar desde backup si hay integridad dudosa.
5. Corregir `docker-compose.yml` (`127.0.0.1:3000:3000`) o configurar proxy auth.

---

## 5. BACKUP

```bash
set -euo pipefail
DATA_DIR="${DATA_DIR:-/var/lib/ironsight}"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
BACKUP_DIR="${BACKUP_DIR:-/backup}"

# No existe verify-evidence; validar JSON con jq y comparar con backup
find "$DATA_DIR" -name "*.jsonl" -print0 | xargs -0 -n1 jq -c . >/dev/null
mkdir -p "$BACKUP_DIR"
tar --zstd -cf "$BACKUP_DIR/ironsight-$STAMP.tar.zst" -C "$(dirname "$DATA_DIR")" "$(basename "$DATA_DIR")"
sha256sum "$BACKUP_DIR/ironsight-$STAMP.tar.zst" > "$BACKUP_DIR/ironsight-$STAMP.sha256"
```

- Frecuencia diaria; retención 14 días; copia fuera del host.
- No hacer backup de `.next`, `node_modules` ni `.env`.
- Verificar el backup: `sha256sum -c ...` y restore en entorno aislado trimestral.

---

## 6. RESTORE

```bash
set -euo pipefail
DATA_DIR="${DATA_DIR:-/var/lib/ironsight}"
ARCHIVE="$1"   # /backup/ironsight-....tar.zst

# 1. Parar servicio
sudo systemctl stop ironsight   # o: docker compose stop

# 2. Preservar estado actual (por si acaso)
sudo mv "$DATA_DIR" "${DATA_DIR}.pre-restore.$(date +%s)"

# 3. Extraer
sudo mkdir -p "$(dirname "$DATA_DIR")"
sudo tar --zstd -xf "$ARCHIVE" -C "$(dirname "$DATA_DIR")"

# 4. Permisos
sudo chown -R 1001:1001 "$DATA_DIR"

# 5. Verificar integridad
# No existe verify-evidence; validar JSON con jq y comparar con backup
find "$DATA_DIR" -name "*.jsonl" -print0 | xargs -0 -n1 jq -c . >/dev/null

# 6. Arrancar y comprobar
sudo systemctl start ironsight
curl -fsS http://127.0.0.1:3000/api/health | jq '.status'
```

Si la verificación falla, detener y restaurar el backup anterior; no arrancar con datos corruptos.

---

## 7. ROTACIÓN DE CLAVES

1. Generar/renovar la clave en el proveedor.
2. Actualizar el secreto en el gestor de secretos o `.env.local` (nunca commit).
3. Reiniciar el proceso para recargar entorno.
4. Verificar:
   - AIS: `/api/ships` → `aisLive:true`.
   - ACLED: `/api/acled` → `enabled:true`.
   - FAA: `/api/notams` → `enabled:true`.
5. Revocar la clave anterior en el proveedor.
6. Registrar fecha y responsable (sin el valor).

---

## 8. DESHABILITAR IA (KILL SWITCH)

```bash
# Opción 1: variable vacía + reinicio
export OLLAMA_MODEL=""
export AI_MODEL=""
# Opción 2: si el proceso ya corre, actualizar el entorno del servicio y reiniciar
sudo systemctl restart ironsight
```

Verificar: `curl -s http://127.0.0.1:3000/api/intel/status | jq '.capabilities.localAI' '.enabled'` → `false`.

La UI debe mostrar “IA local no configurada”; ninguna otra función depende de ella.

---

## 9. ACTUALIZACIÓN

```bash
git fetch --tags
git checkout vX.Y.Z
npm ci
npm run verify
# backup + verify
sudo systemctl restart ironsight
curl -fsS http://127.0.0.1:3000/api/health | jq '.status'
```

Rollback:

```bash
git checkout vX.Y.Z-1
npm ci && npm run build
sudo systemctl restart ironsight
# restaurar DATA_DIR solo si hubo migración incompatible
```

---

## 10. LOGS Y PRIVACIDAD

- Los logs van a stdout/stderr; no escribir en `DATA_DIR`.
- Rotación: Docker `json-file` con `max-size=10m`, `max-file=5`; o `logrotate`.
- Nunca loguear claves, cookies (no hay), prompts completos ni contenido de casos.
- `request_id` permite correlacionar una queja con una petición.
- En incidentes, preservar logs antes de reiniciar.

---

## 11. CHECKLIST DIARIO / SEMANAL

**Diario**
- [ ] `/api/health` = `ok|degraded`.
- [ ] Disco < 80 %.
- [ ] Backup completado y sha256 del archivo verificado.
- [ ] Sin errores repetidos en logs.

**Semanal**
- [ ] `npm audit --omit=dev --audit-level=high`.
- [ ] Revisar fuentes caídas recurrentes.
- [ ] Revisar tamaño de `DATA_DIR` y retención.
- [ ] Revisar que el puerto sigue bindeado a loopback.

**Mensual**
- [ ] Restore de prueba.
- [ ] Revisión de dependencias y modelo IA (si aplica).
- [ ] Revisión de `SECURITY_AUDIT.md` y riesgos residuales.
