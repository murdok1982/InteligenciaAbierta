# Benchmarks

No se declara ningún benchmark superado en esta iteración. Los datos siguientes
son objetivos de ingeniería, no resultados medidos.

## Cómo medir

```bash
# Latencia de endpoints (servidor local en marcha)
for i in 1 2 3 4 5; do
  curl -o /dev/null -s -w "%{time_total} s  %{http_code}  /api/intel/status\n" \
    http://127.0.0.1:3000/api/intel/status
done

# Build y tamaño del bundle
npm run build
du -sh .next/static/chunks

# Memoria del proceso (Linux)
ps -o pid,rss,cmd -C node

# Cobertura
npm run test:coverage
```

## Presupuestos definidos

| Métrica | Presupuesto | Estado |
| :--- | :--- | :--- |
| API local en caliente (p95) | < 300 ms | No medido formalmente |
| API con upstream (p95) | < 3 s con timeout 10 s | No medido formalmente |
| Primer render `/intelligence` | < 2.5 s en desktop local | No medido formalmente |
| Memoria del proceso | < 512 MiB en operación normal | Límites de estructuras acotados en código |
| Cuerpo upstream | ≤ 8 MiB (64 MiB FIRMS) | Verificado por `readTextWithLimit` |
| Retención de evidencia | 30 días (hardcoded) | Implementado |

## Regla de honestidad

Un benchmark solo puede marcarse como superado con el comando, la fecha, el
hardware y la salida reproducibles adjuntos. Hasta entonces, este documento
permanece como objetivos.
