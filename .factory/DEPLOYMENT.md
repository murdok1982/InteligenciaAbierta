# DESPLIEGUE Y OPERACIÓN — IRONSIGHT / IAO-X

- **Estado:** `IMPLEMENTED` (standalone + Docker), sin auth multiusuario.
- **Runtime:** Node.js 22 + Next.js 16.4.6 standalone.
- **Persistencia:** JSONL bajo `DATA_DIR` (sin DB obligatoria).
- **Snapshot:** 2026-12-04.

---

## 1. TOPOLOGÍAS

| Topología | Uso | Estado | Requisitos |
| :--- | :--- | :--- | :--- |
| Local dev (`npm run dev`) | Desarrollo | Soportado | Node 22 |
| Standalone (`npm run build && npm start`) | Operación local | Soportado | Node 22, `DATA_DIR` opcional |
| Docker (`docker compose up`) | Operación aislada | Soportado | Docker; bind local por defecto |
| Reverse proxy + auth | Exposición en red | **Obligatorio si se expone** | TLS + auth + `TRUST_PROXY=1` |
| Serverless/Vercel | No soportado | — | Filesystem/WebSocket no garantizados |
| Multi-instancia | No soportado | — | Rate limit/SSE/store de proceso único |

> **Regla:** el contenedor publica `127.0.0.1:3000:3000`. No cambiar a `0.0.0.0` sin proxy TLS + auth. La app no tiene autenticación.

---

## 2. VARIABLES DE ENTORNO

| Variable | Requerida | Default | Descripción | Secreta |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | Sí | `production` en Docker | Modo | No |
| `PORT` | No | `3000` | Puerto HTTP | No |
| `HOSTNAME` | No | `0.0.0.0` en Docker | Bind address | No |
| `DATA_DIR` | No | vacío (memoria) / `/data` en compose | Evidencia, casos, auditoría IA | No |
| `INTERNAL_BASE_URL` | No | `http://127.0.0.1:${PORT}` | Base fija para `/api/export` | No |
| `AISSTREAM_API_KEY` | No | — | AIS en vivo | **Sí** |
| `ACLED_API_KEY` / `ACLED_EMAIL` | No | — | ACLED | **Sí** |
| `FAA_NOTAM_CLIENT_ID` / `_SECRET` | No | — | NOTAM | **Sí** |
| `TRUST_PROXY` | No | `0` | `1` solo detrás de proxy controlado | No |
| `OLLAMA_BASE_URL` | No | `http://127.0.0.1:11434` | Ollama local | No |
| `OLLAMA_MODEL` | No | vacío (IA off) | Modelo Ollama | No |
| `AI_BASE_URL` | No | `http://127.0.0.1:8080/v1` | OpenAI-compatible local | No |
| `AI_MODEL` | No | vacío | Modelo compatible | No |
| `AI_API_KEY` | No | vacío | Bearer opcional | **Sí** |
| `AI_ALLOW_REMOTE` | No | `0` | Permitir host no loopback | No |

**No existe** `EVIDENCE_RETENTION_DAYS`: la retención de 30 días está hardcodeada en `store.ts`. **No existe** `REQUIRE_PERSISTENCE`.

`.env.example` es la referencia; `.env*` está en `.gitignore`.

---

## 3. DESARROLLO LOCAL

```bash
node -v          # v22.x
npm ci
cp .env.example .env.local   # opcional
npm run dev
# http://127.0.0.1:3000
```

- `DATA_DIR=./data` para persistir.
- Sin claves, AIS/ACLED/NOTAM aparecen como no configurados.
- Sin `OLLAMA_MODEL`/`AI_MODEL`, la IA responde `503` y `/api/intel/status` muestra `configured:false`.

---

## 4. BUILD STANDALONE

```bash
npm ci
npm run verify
DATA_DIR=/var/lib/iao HOSTNAME=127.0.0.1 PORT=3000 npm start
```

- `output: "standalone"`; `.next/standalone/server.js` para imagen.
- `npm run verify` encadena typecheck + lint + test + build.

---

## 5. DOCKER (REAL)

`docker-compose.yml` actual:

```yaml
services:
  inteligencia-abierta:
    build: .
    image: inteligencia-abierta:latest
    container_name: inteligencia-abierta
    ports:
      - "127.0.0.1:3000:3000"
    environment:
      - NODE_ENV=production
      - DATA_DIR=/data
    volumes:
      - ./data:/data
    env_file:
      - path: .env.local
        required: false
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/api/intel/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 30s
      timeout: 5s
      retries: 3
```

```bash
docker compose up -d --build
curl -fsS http://127.0.0.1:3000/api/intel/status | jq '.capabilities'
```

- El `Dockerfile` corre como `nextjs` UID 1001; `./data` debe ser escribible por ese UID.
- `DATA_DIR=/data`; no montar el repo como datos.
- Healthcheck usa `/api/intel/status` (no `/api/health`).

---

## 6. REVERSE PROXY (OBLIGATORIO EN RED)

```nginx
server {
  listen 443 ssl http2;
  server_name iao.example.com;
  ssl_certificate     /etc/letsencrypt/live/iao.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/iao.example.com/privkey.pem;

  auth_basic "IAO-X";
  auth_basic_user_file /etc/nginx/.htpasswd;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 3600s;
  }

  location /api/alerts/stream {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 3600s;
  }
}
```

Con proxy: `TRUST_PROXY=1`. Sin proxy: no aceptar XFF.

**HSTS:** `proxy.ts` solo añade `Strict-Transport-Security` en producción y host no loopback. En local no se envía (evita forzar HTTPS en dev).

---

## 7. PERMISOS DE `DATA_DIR`

```bash
mkdir -p ./data
# Docker: UID 1001
sudo chown -R 1001:1001 ./data
chmod 750 ./data
```

- Fuera de `public/`.
- Sin symlinks; validar nombres generados por la app.
- En bind mount, ajustar UID; en volumen nombrado, hereda.

---

## 8. HEALTH

| Check | Comando | Esperado |
| :--- | :--- | :--- |
| Capacidades | `curl -fsS http://127.0.0.1:3000/api/intel/status` | `200`, `capabilities` |
| Fuentes | `curl -fsS http://127.0.0.1:3000/api/health` | `200`, `ok/degraded` |
| Registry | `curl -fsS http://127.0.0.1:3000/api/intel/sources` | `200`, `summary` |
| SSE | `curl -N http://127.0.0.1:3000/api/alerts/stream` | frames/heartbeat |
| IA | `/api/intel/status` → `localAI.configured` | `false` si no hay modelo |

No hay endpoint `/api/ai/health`.

---

## 9. BACKUP / RESTORE

```bash
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
tar --zstd -cf "/backup/iao-$STAMP.tar.zst" -C "$(dirname "$DATA_DIR")" "$(basename "$DATA_DIR")"
sha256sum "/backup/iao-$STAMP.tar.zst" > "/backup/iao-$STAMP.sha256"
```

- **No hay verificación de hash chain** (no existe); el backup es la única garantía de integridad histórica.
- Restore: detener, mover `DATA_DIR`, extraer, `chown 1001`, arrancar, comprobar `/api/intel/status`.
- Probar restore trimestralmente.

---

## 10. ACTUALIZACIÓN / ROLLBACK

```bash
git fetch --tags && git checkout vX.Y.Z
npm ci
npm run verify
docker compose up -d --build    # o reiniciar standalone
curl -fsS http://127.0.0.1:3000/api/intel/status
```

Rollback: checkout del tag anterior, rebuild, restaurar `DATA_DIR` solo si hubo migración incompatible (no la hay todavía).

---

## 11. SEGURIDAD DE DESPLIEGUE

- [x] Compose bindea `127.0.0.1` por defecto.
- [x] `DATA_DIR` fuera de `public/`.
- [x] Contenedor no-root (UID 1001).
- [x] CSP/headers en `proxy.ts`.
- [x] Allowlist upstream + size cap.
- [ ] Proxy TLS + auth si se expone.
- [ ] Verificación de que `3000` no está en `0.0.0.0`.
- [ ] Backups cifrados y restore probado.
- [ ] Autoalojar fuentes (VULN-013).
- [ ] Revisar `docker-compose.yml` antes de cada despliegue.

---

## 12. LÍMITES

- Sin auth/multiusuario.
- Rate limit/SSE/store de proceso único.
- Sin migración PostgreSQL implementada.
- Sin verificación de integridad criptográfica.
- Retención de 30 días no configurable.
- IA requiere modelo local; sin él, `503`.

---

## 13. TROUBLESHOOTING

| Síntoma | Causa | Acción |
| :--- | :--- | :--- |
| `503` en ships/flights/drones/polymarket/notams/acled | Fuente caída | `/api/health`, breaker, red; stale si existe |
| `200 []` en fires/earthquakes/gdelt | Degradación pendiente | TASK-016 |
| `429` | Límite | Revisar `TRUST_PROXY`/proxy |
| SSE corta | Proxy buffering | `proxy_buffering off` |
| IA `503` | Sin modelo | `OLLAMA_MODEL`/`AI_MODEL`, `/api/intel/status` |
| Docker no escribe | Permisos `./data` | `chown 1001:1001` |
| HSTS en local | Host no loopback | Usar `127.0.0.1` o no producción |
