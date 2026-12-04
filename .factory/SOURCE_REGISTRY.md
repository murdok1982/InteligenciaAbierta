# REGISTRO DE FUENTES (SOURCE REGISTRY) — IRONSIGHT / IAO-X

- **Estado:** `IMPLEMENTED` en `src/lib/intel/source-registry.ts`; endpoint `GET /api/intel/sources`.
- **Modelo:** cada fuente declara un contrato (`SourceContract`) con endpoint, método, licencia, atribución, polling, timeout, retry, parser, schema, health host y teatros.
- **No hay trust tiers ni pesos de confianza.** La fusión no usa pesos: `confidence.value` es siempre `null` (no calibrada).
- **Fecha:** 2026-12-04.

---

## 1. CONTRATO REAL

```ts
interface SourceContract {
  sourceId: string;
  provider: string;
  sourceType: 'rss' | 'telegram' | 'official_alert' | 'geospatial'
            | 'environmental' | 'economic' | 'event_database'
            | 'documents' | 'academic' | 'translation';
  endpoint: string | null;
  collectionMethod: 'rss' | 'json_api' | 'html_embed' | 'csv' | 'internal_static';
  license: string;
  termsUrl: string;
  attribution: string;
  enabled: boolean;
  pollingIntervalMs: number;
  timeoutMs: number;
  retryPolicy: { maxAttempts: number; backoff: 'exponential'; jitter: boolean };
  rateLimit: { requests: number; windowMs: number } | null;
  parser: string;
  schema: string;
  healthHost: string | null;
  healthStatus: 'OK' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
  conflicts: string[];
}
```

- Los RSS se derivan de `CONFLICTS[*].server.newsFeeds`; el `sourceId` es `rss-<host>-<hash8>`.
- Las fuentes fijas se declaran en `STATIC_SOURCES`.
- `healthStatus` se calcula desde los circuit breakers (`getBreakerStates`) por `healthHost`.
- `GET /api/intel/sources` devuelve `{ summary, sources, generatedAt }`; nunca incluye claves.

---

## 2. FUENTES FIJAS (STATIC_SOURCES)

| `sourceId` | Provider | Tipo | Endpoint/host | Poll | Timeout | Parser | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `google-news-rss` | Google News | `rss` | `news.google.com/rss/search` | 90 s | 8 s | `rss-v1` | Agregador; enlazar al medio original. |
| `tzevaadom` | Tzeva Adom | `official_alert` | `api.tzevaadom.co.il/notifications` | 15 s | 12 s | `json-v1` | Solo `iran-israel`. |
| `alerts-ua` | alerts.com.ua | `official_alert` | `alerts.com.ua/api/states` | 15 s | 12 s | `json-v1` | Solo `russia-ukraine`. |
| `adsb-lol` | adsb.lol | `geospatial` | `api.adsb.lol/v2` | 180 s | 8 s | `json-v1` | Cobertura comunitaria variable. |
| `usgs-earthquakes` | USGS | `geospatial` | `earthquake.usgs.gov/...` | 1 h | 12 s | `geojson-v1` | M4.5+ 24 h. |
| `nasa-firms` | NASA FIRMS | `environmental` | `firms.modaps.eosdis.nasa.gov/...csv` | 10 min | 30 s | `firms-csv-v1` | 64 MiB permitidos. |
| `gdelt-geo` | GDELT | `event_database` | `api.gdeltproject.org/api/v2/geo/geo` | 15 min | 15 s | `geojson-v1` | Agregador; ruido documentado. |
| `acled` | ACLED | `event_database` | `api.acleddata.com/acled/read` | 15 min | 10 s | `acled-json-v1` | Requiere clave/email; atribución obligatoria. |
| `faa-notam` | FAA | `documents` | `external-api.faa.gov/notamapi/v1/notams` | 15 min | 8 s | `notam-geojson-v1` | Requiere client id/secret. |
| `neptun` | Neptun | `geospatial` | `neptun.in.ua/api/data` | 20 s | 10 s | `neptun-json-v1` | Solo `russia-ukraine`. |
| `telegram-public` | Telegram | `telegram` | `t.me` | 60 s | 3 s | `telegram-embed-v1` | Público; concurrencia 4; 2 MiB. |
| `yahoo-finance` | Yahoo Finance | `economic` | `query1.finance.yahoo.com/...` | 10 min | 8 s | `yahoo-chart-v1` | API no oficial; quotes delayed. |
| `coingecko` | CoinGecko | `economic` | `api.coingecko.com/api/v3` | 10 min | 8 s | `json-v1` | Free tier. |
| `polymarket` | Polymarket | `economic` | `gamma-api.polymarket.com/markets` | 10 min | 10 s | `polymarket-json-v1` | Opinión de mercado, no hecho. |
| `google-translate` | Google Translate | `translation` | `translate.googleapis.com/...` | — | 5 s | `translate-json-v1` | No oficial; texto original preservado. |

---

## 3. RSS POR TEATRO

Se derivan de la configuración de cada teatro (28 + 22 + 16 feeds). Hosts incluyen:

- **Irán/Israel:** `feeds.bbci.co.uk`, `www.aljazeera.com`, `www.timesofisrael.com`, `www.jpost.com`, `www.haaretz.com`, `rss.nytimes.com`, `feeds.reuters.com`, `www.presstv.ir`, `www.rt.com`, `tass.com`, `www.defense.gov`, `www.centcom.mil`, `www.militarytimes.com`, `breakingdefense.com`, `warontherocks.com`, `www.longwarjournal.org`, `rss.walla.co.il`, `rcs.mako.co.il`, `www.ynetnews.com`, `www.thenationalnews.com`, `moxie.foxnews.com`, `feeds.content.dowjones.io`, `www.dropsitenews.com`, `www.thenationalnews.com`.
- **Rusia/Ucrania:** `www.ukrinform.net`, `kyivindependent.com`, `www.pravda.com.ua`, `english.nv.ua`, `www.kyivpost.com`, `meduza.io`, `www.themoscowtimes.com`, `www.rt.com`, `tass.com`, `feeds.bbci.co.uk`, `www.aljazeera.com`, `rss.nytimes.com`, `feeds.reuters.com`, `www.defense.gov`, `www.militarytimes.com`, `breakingdefense.com`, `warontherocks.com`, `www.longwarjournal.org`, `news.google.com`.
- **Taiwán/China:** `feeds.bbci.co.uk`, `rss.nytimes.com`, `www.aljazeera.com`, `www.scmp.com`, `www.taipeitimes.com`, `focustaiwan.tw`, `tass.com`, `www.rt.com`, `www.defense.gov`, `www.militarytimes.com`, `breakingdefense.com`, `news.google.com`.

> La lista exacta está en `src/lib/conflicts/*.ts`; este documento no la duplica para evitar drift. `GET /api/intel/sources` es la fuente operativa.

---

## 4. ALLOWLIST TÉCNICA (SSRF)

`src/lib/security/upstream-policy.ts`:

```text
protocolo = https:
puerto = 443 (o vacío)
credenciales en URL = prohibidas
hosts = STATIC_HOSTS + hosts de feeds de CONFLICTS
bloqueo = localhost/.local/.internal, 0/8, 10/8, 127/8, 169.254/16,
          172.16/12, 192.168/16, 100.64/10, multicast/reservado,
          ::1, fc00::/7, fe80::/10, ::ffff:
redirects = se revalida la URL final
```

Incluye: `api.tzevaadom.co.il`, `alerts.com.ua`, `api.adsb.lol`, `earthquake.usgs.gov`, `firms.modaps.eosdis.nasa.gov`, `api.gdeltproject.org`, `api.acleddata.com`, `external-api.faa.gov`, `neptun.in.ua`, `news.google.com`, `query1.finance.yahoo.com`, `api.coingecko.com`, `gamma-api.polymarket.com`, `translate.googleapis.com`, `t.me` y los hosts RSS.

**Limitación:** la allowlist protege `fetchUpstream`, no todas las rutas legacy que usan `fetchWithTimeout` directamente; revisar en TASK-014.

---

## 5. TIPOS Y USO

| `sourceType` | Uso en la plataforma |
| :--- | :--- |
| `rss` | Ingesta de noticias (`collect.ts`). |
| `official_alert` | Alertas REST/SSE. |
| `geospatial` | Drones, vuelos, sismos, AIS. |
| `environmental` | FIRMS. |
| `economic` | Mercados, petróleo, cripto, Polymarket. |
| `event_database` | GDELT, ACLED. |
| `documents` | NOTAM. |
| `telegram` | Scraping de embed público. |
| `translation` | Traducción de hebreo/ucraniano/ruso. |

---

## 6. ATRIBUCIÓN Y LICENCIAS

- **NASA FIRMS / USGS / FAA / defense.gov / CENTCOM:** datos públicos; atribuir; no implicar endorsement.
- **ACLED:** atribución y términos; no redistribuir el dataset crudo sin permiso.
- **adsb.lol / Neptun / GDELT / Tzeva Adom / alerts.com.ua:** APIs comunitarias/no oficiales; sin SLA; atribuir.
- **Medios:** solo titulares/enlaces públicos; no reproducir contenido completo; respetar ToS/robots.
- **Telegram:** contenido público; atribuir canal; derechos de autor.
- **Polymarket/Yahoo/CoinGecko:** contexto; no asesoría financiera; Polymarket no es hecho.
- **Google Translate/Fonts:** no oficiales; privacidad; fuentes a autoalojar (VULN-013).
- **CARTO/OSM:** atribución en el mapa.

Este documento no es asesoría legal.

---

## 7. FALLOS Y DEGRADACIÓN

| Fuente | Sin credenciales | Fallo | Estado actual |
| :--- | :--- | :--- | :--- |
| Tzeva Adom / alerts.com.ua | N/A | 200 vacío o error del provider | Parcial |
| adsb.lol / ships | N/A | `503` en ships/flights | Implementado |
| Neptun / drones | N/A | `503` | Implementado |
| FIRMS | N/A | **200 vacío** | Pendiente TASK-016 |
| USGS | N/A | **200 vacío** | Pendiente TASK-016 |
| GDELT | N/A | **200 vacío** | Pendiente TASK-016 |
| ACLED | `enabled:false` | `503` si estaba habilitado | Implementado |
| FAA NOTAM | `enabled:false` | `503` si estaba habilitado | Implementado |
| Telegram | N/A | parcial; 503 si todos fallan | Implementado |
| Yahoo/CoinGecko/Polymarket | N/A | `500`/`503` | Implementado |
| AIS | `aisLive:false` | posiciones estáticas | Implementado |

`data_status: STALE`/`x-ironsight-stale` **no se propaga uniformemente**; solo `upstream.ts` y `drones` lo exponen. No afirmar lo contrario.

---

## 8. CHECKLIST PARA AÑADIR UNA FUENTE

- [ ] `sourceId` estable y `SourceContract` en `source-registry.ts`.
- [ ] Host en `upstream-policy.ts` (o derivado de feed).
- [ ] Licencia/términos/atribución.
- [ ] Timeout, tamaño, polling y parser.
- [ ] Adaptador/fixture/test.
- [ ] Manejo de fallo (`503`/`enabled:false`) y UI.
- [ ] Actualizar este documento y `API_CONTRACTS.md` si cambia la forma.
