// Source Registry: one declarative contract per public source.
//
// The registry is derived from the conflict configuration plus the fixed API
// providers. Business logic never hardcodes a provider: it consumes a source_id
// and the registry resolves endpoint, attribution, license and limits.

import { createHash } from 'node:crypto';
import { CONFLICTS } from '@/lib/conflicts';
import { getBreakerStates } from '@/lib/upstream';

export type SourceType =
  | 'rss'
  | 'telegram'
  | 'official_alert'
  | 'geospatial'
  | 'environmental'
  | 'economic'
  | 'event_database'
  | 'documents'
  | 'academic'
  | 'translation';

export interface SourceContract {
  sourceId: string;
  provider: string;
  sourceType: SourceType;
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
  /** Provider host used as the circuit-breaker key; null for internal data. */
  healthHost: string | null;
  healthStatus: 'OK' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
  conflicts: string[];
}

interface StaticSource {
  sourceId: string;
  provider: string;
  sourceType: SourceType;
  endpoint: string | null;
  collectionMethod: SourceContract['collectionMethod'];
  license: string;
  termsUrl: string;
  attribution: string;
  pollingIntervalMs: number;
  timeoutMs: number;
  parser: string;
  schema: string;
  conflicts?: string[];
}

const STATIC_SOURCES: StaticSource[] = [
  {
    sourceId: 'google-news-rss',
    provider: 'Google News',
    sourceType: 'rss',
    endpoint: 'https://news.google.com/rss/search',
    collectionMethod: 'rss',
    license: 'Google News Terms of Service; headlines link to original publishers',
    termsUrl: 'https://policies.google.com/terms',
    attribution: 'Google News / original publishers',
    pollingIntervalMs: 90_000,
    timeoutMs: 8_000,
    parser: 'rss-v1',
    schema: 'NewsItem[]',
  },
  {
    sourceId: 'tzevaadom',
    provider: 'Tzeva Adom (Pikud HaOref mirror)',
    sourceType: 'official_alert',
    endpoint: 'https://api.tzevaadom.co.il/notifications',
    collectionMethod: 'json_api',
    license: 'Public emergency alert data; provider terms apply',
    termsUrl: 'https://www.tzevaadom.co.il/',
    attribution: 'Tzeva Adom / Israel Home Front Command',
    pollingIntervalMs: 15_000,
    timeoutMs: 12_000,
    parser: 'json-v1',
    schema: 'AlertsResponse',
    conflicts: ['iran-israel'],
  },
  {
    sourceId: 'alerts-ua',
    provider: 'alerts.com.ua',
    sourceType: 'official_alert',
    endpoint: 'https://alerts.com.ua/api/states',
    collectionMethod: 'json_api',
    license: 'Public alert API terms; free tier',
    termsUrl: 'https://alerts.com.ua/',
    attribution: 'alerts.com.ua / Ukrainian oblast administrations',
    pollingIntervalMs: 15_000,
    timeoutMs: 12_000,
    parser: 'json-v1',
    schema: 'AlertsResponse',
    conflicts: ['russia-ukraine'],
  },
  {
    sourceId: 'adsb-lol',
    provider: 'adsb.lol',
    sourceType: 'geospatial',
    endpoint: 'https://api.adsb.lol/v2',
    collectionMethod: 'json_api',
    license: 'Community ADS-B data; attribution required',
    termsUrl: 'https://adsb.lol/',
    attribution: 'adsb.lol contributors',
    pollingIntervalMs: 180_000,
    timeoutMs: 8_000,
    parser: 'json-v1',
    schema: 'FlightData',
  },
  {
    sourceId: 'usgs-earthquakes',
    provider: 'USGS',
    sourceType: 'geospatial',
    endpoint: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
    collectionMethod: 'json_api',
    license: 'Public domain (US Government work)',
    termsUrl: 'https://www.usgs.gov/information-policies-and-instructions',
    attribution: 'U.S. Geological Survey',
    pollingIntervalMs: 3_600_000,
    timeoutMs: 12_000,
    parser: 'geojson-v1',
    schema: 'GeoJSON FeatureCollection',
  },
  {
    sourceId: 'nasa-firms',
    provider: 'NASA FIRMS',
    sourceType: 'environmental',
    endpoint: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv',
    collectionMethod: 'csv',
    license: 'NASA open data (public domain, attribution requested)',
    termsUrl: 'https://www.earthdata.nasa.gov/about/esdis/eosdis',
    attribution: 'NASA FIRMS / LANCE',
    pollingIntervalMs: 600_000,
    timeoutMs: 30_000,
    parser: 'firms-csv-v1',
    schema: 'FireEvent[]',
  },
  {
    sourceId: 'gdelt-geo',
    provider: 'GDELT Project',
    sourceType: 'event_database',
    endpoint: 'https://api.gdeltproject.org/api/v2/geo/geo',
    collectionMethod: 'json_api',
    license: 'GDELT public dataset terms',
    termsUrl: 'https://www.gdeltproject.org/about.html',
    attribution: 'The GDELT Project',
    pollingIntervalMs: 900_000,
    timeoutMs: 15_000,
    parser: 'geojson-v1',
    schema: 'GeoJSON FeatureCollection',
  },
  {
    sourceId: 'acled',
    provider: 'ACLED',
    sourceType: 'event_database',
    endpoint: 'https://api.acleddata.com/acled/read',
    collectionMethod: 'json_api',
    license: 'ACLED terms; registration and attribution required',
    termsUrl: 'https://acleddata.com/terms-of-use/',
    attribution: 'ACLED (Armed Conflict Location & Event Data Project)',
    pollingIntervalMs: 900_000,
    timeoutMs: 10_000,
    parser: 'acled-json-v1',
    schema: 'AcledData',
  },
  {
    sourceId: 'faa-notam',
    provider: 'FAA NOTAM API',
    sourceType: 'documents',
    endpoint: 'https://external-api.faa.gov/notamapi/v1/notams',
    collectionMethod: 'json_api',
    license: 'FAA public API terms; registration required',
    termsUrl: 'https://external-api.faa.gov/',
    attribution: 'Federal Aviation Administration',
    pollingIntervalMs: 900_000,
    timeoutMs: 8_000,
    parser: 'notam-geojson-v1',
    schema: 'NotamData',
  },
  {
    sourceId: 'neptun',
    provider: 'Neptun',
    sourceType: 'geospatial',
    endpoint: 'https://neptun.in.ua/api/data',
    collectionMethod: 'json_api',
    license: 'Public tracking data; provider terms apply',
    termsUrl: 'https://neptun.in.ua/',
    attribution: 'Neptun',
    pollingIntervalMs: 20_000,
    timeoutMs: 10_000,
    parser: 'neptun-json-v1',
    schema: 'DroneData',
    conflicts: ['russia-ukraine'],
  },
  {
    sourceId: 'telegram-public',
    provider: 'Telegram public channels',
    sourceType: 'telegram',
    endpoint: 'https://t.me',
    collectionMethod: 'html_embed',
    license: 'Public channel content; Telegram Terms of Service and channel rules apply',
    termsUrl: 'https://telegram.org/tos',
    attribution: 'Respective Telegram channels',
    pollingIntervalMs: 60_000,
    timeoutMs: 3_000,
    parser: 'telegram-embed-v1',
    schema: 'TelegramData',
  },
  {
    sourceId: 'yahoo-finance',
    provider: 'Yahoo Finance',
    sourceType: 'economic',
    endpoint: 'https://query1.finance.yahoo.com/v8/finance/chart',
    collectionMethod: 'json_api',
    license: 'Yahoo Finance terms; quotes delayed',
    termsUrl: 'https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html',
    attribution: 'Yahoo Finance',
    pollingIntervalMs: 600_000,
    timeoutMs: 8_000,
    parser: 'yahoo-chart-v1',
    schema: 'MarketQuote[]',
  },
  {
    sourceId: 'coingecko',
    provider: 'CoinGecko',
    sourceType: 'economic',
    endpoint: 'https://api.coingecko.com/api/v3',
    collectionMethod: 'json_api',
    license: 'CoinGecko API terms; free tier rate limits',
    termsUrl: 'https://www.coingecko.com/en/api_terms',
    attribution: 'CoinGecko',
    pollingIntervalMs: 600_000,
    timeoutMs: 8_000,
    parser: 'json-v1',
    schema: 'CryptoQuote[]',
  },
  {
    sourceId: 'polymarket',
    provider: 'Polymarket',
    sourceType: 'economic',
    endpoint: 'https://gamma-api.polymarket.com/markets',
    collectionMethod: 'json_api',
    license: 'Polymarket API terms',
    termsUrl: 'https://polymarket.com/tos',
    attribution: 'Polymarket',
    pollingIntervalMs: 600_000,
    timeoutMs: 10_000,
    parser: 'polymarket-json-v1',
    schema: 'PolymarketData',
  },
  {
    sourceId: 'google-translate',
    provider: 'Google Translate (unofficial endpoint)',
    sourceType: 'translation',
    endpoint: 'https://translate.googleapis.com/translate_a/single',
    collectionMethod: 'json_api',
    license: 'Unofficial endpoint; usage limits and terms may change. Original text is always preserved.',
    termsUrl: 'https://policies.google.com/terms',
    attribution: 'Google Translate',
    pollingIntervalMs: 0,
    timeoutMs: 5_000,
    parser: 'translate-json-v1',
    schema: 'Translation',
  },
];

function slugFromUrl(url: string): string {
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return 'invalid';
    }
  })();
  const hash = createHash('sha256').update(url).digest('hex').slice(0, 8);
  return `rss-${host.replace(/[^a-z0-9]+/gi, '-')}-${hash}`;
}

function buildRssSources(): SourceContract[] {
  const seen = new Set<string>();
  const out: SourceContract[] = [];

  for (const [conflictKey, conflict] of Object.entries(CONFLICTS)) {
    for (const feed of conflict.server.newsFeeds) {
      const sourceId = slugFromUrl(feed.url);
      if (seen.has(sourceId)) {
        const existing = out.find(s => s.sourceId === sourceId);
        if (existing && !existing.conflicts.includes(conflictKey)) existing.conflicts.push(conflictKey);
        continue;
      }
      seen.add(sourceId);

      let host: string | null = null;
      let termsUrl = '';
      try {
        host = new URL(feed.url).hostname;
        termsUrl = `https://${host}/`;
      } catch {
        // keep nulls; the source will fail closed at fetch time
      }

      out.push({
        sourceId,
        provider: feed.name,
        sourceType: 'rss',
        endpoint: feed.url,
        collectionMethod: 'rss',
        license: 'Publisher RSS terms; content belongs to the publisher',
        termsUrl,
        attribution: feed.name,
        enabled: true,
        pollingIntervalMs: 90_000,
        timeoutMs: 8_000,
        retryPolicy: { maxAttempts: 2, backoff: 'exponential', jitter: true },
        rateLimit: null,
        parser: 'rss-v1',
        schema: 'NewsItem[]',
        healthHost: host,
        healthStatus: 'UNKNOWN',
        conflicts: [conflictKey],
      });
    }
  }

  return out;
}

function healthFor(host: string | null): SourceContract['healthStatus'] {
  if (!host) return 'UNKNOWN';
  const states = getBreakerStates();
  const state = states[host] ?? states[`${host}`];
  if (!state) return 'UNKNOWN';
  if (state.open) return 'DOWN';
  if (state.failures > 0) return 'DEGRADED';
  return 'OK';
}

let cached: SourceContract[] | null = null;

export function listSources(): SourceContract[] {
  if (cached) {
    // Refresh health only; the registry itself is static.
    return cached.map(s => ({ ...s, healthStatus: healthFor(s.healthHost) }));
  }

  const apiSources: SourceContract[] = STATIC_SOURCES.map(s => ({
    sourceId: s.sourceId,
    provider: s.provider,
    sourceType: s.sourceType,
    endpoint: s.endpoint,
    collectionMethod: s.collectionMethod,
    license: s.license,
    termsUrl: s.termsUrl,
    attribution: s.attribution,
    enabled: true,
    pollingIntervalMs: s.pollingIntervalMs,
    timeoutMs: s.timeoutMs,
    retryPolicy: { maxAttempts: 2, backoff: 'exponential', jitter: true },
    rateLimit: null,
    parser: s.parser,
    schema: s.schema,
    healthHost: s.endpoint ? new URL(s.endpoint).hostname : null,
    healthStatus: 'UNKNOWN',
    conflicts: s.conflicts ?? Object.keys(CONFLICTS),
  }));

  cached = [...buildRssSources(), ...apiSources].map(s => ({
    ...s,
    healthStatus: healthFor(s.healthHost),
  }));

  return cached;
}

export function getSource(sourceId: string): SourceContract | undefined {
  return listSources().find(s => s.sourceId === sourceId);
}

export function sourceForFeedUrl(url: string): SourceContract | undefined {
  const id = slugFromUrl(url);
  return listSources().find(s => s.sourceId === id);
}

export function registrySummary() {
  const sources = listSources();
  const byType: Record<string, number> = {};
  for (const s of sources) byType[s.sourceType] = (byType[s.sourceType] ?? 0) + 1;
  return {
    total: sources.length,
    byType,
    down: sources.filter(s => s.healthStatus === 'DOWN').length,
    degraded: sources.filter(s => s.healthStatus === 'DEGRADED').length,
    conflicts: Object.keys(CONFLICTS),
    generatedAt: new Date().toISOString(),
  };
}
