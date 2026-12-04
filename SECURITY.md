# Security Policy — INTELIGENCIA ABIERTA (IAO-X)

## Modelo de despliegue soportado

La aplicación está diseñada para **ejecución local de un solo operador**
(`127.0.0.1`). No implementa autenticación multiusuario ni RBAC. No debe
exponerse directamente a Internet ni a una red no confiable.

Si necesitas acceso remoto:

1. Coloca un reverse proxy con TLS y autenticación delante.
2. Mantén el bind del contenedor en `127.0.0.1`.
3. Activa `TRUST_PROXY=1` **solo** si el proxy sobrescribe `X-Forwarded-For`.
4. Revisa `docs/operations/RUNBOOK.md` y `.factory/SECURITY_AUDIT.md`.

## Reportar una vulnerabilidad

No publiques exploits ni datos sensibles en un issue público. Contacta al
mantenedor en privado a través del repositorio
(https://github.com/murdok1982/InteligenciaAbierta) indicando:

- Versión/commit afectado.
- Vector y pasos de reproducción.
- Impacto estimado.
- Si es posible, prueba de concepto mínima.

Se acusará recibo y se coordinará la divulgación.

## Alcance

- Código de `src/`, configuración de Next.js, `proxy.ts`, Docker y CI.
- Superficie HTTP de las rutas `/api/*` y páginas.
- Cadena de suministro (`package-lock.json`).

Fuera de alcance: disponibilidad/exactitud de fuentes de terceros, datos
publicados por terceros, y despliegues modificados que expongan el puerto sin
las mitigaciones documentadas.

## Controles clave

CSP con nonce, cabeceras de endurecimiento, CSRF por `Origin`, rate limiting,
allowlist anti-SSRF, límite de cuerpos, escape contextual de HTML, validación
Zod, IA con citas verificadas/abstención, auditoría local y dependencias
auditadas (`npm audit` = 0 en la última verificación).
