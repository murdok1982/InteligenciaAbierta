// Ingestion pipeline (Module B/C): discovery -> fetch -> parse -> normalize ->
// deduplicate -> persist -> fuse.
//
// Only public RSS feeds from the active theater are ingested here. Failures
// are reported explicitly; the route never pretends a failed collection was an
// empty result.

import { fetchUpstream } from '@/lib/upstream';
import { getTextContent, parseXML } from '@/lib/fetcher';
import { CONFLICTS, isConflictKey, DEFAULT_CONFLICT, type ConflictKey } from '@/lib/conflicts';
import { normalizeArticle } from './normalize';
import { sourceForFeedUrl } from './source-registry';
import { ingestRecords, queryRecords } from './store';
import { fuse, type FusionResult } from './fusion';
import type { IntelRecord } from './types';
import { TtlCache } from '@/lib/cache';

const MAX_ITEMS_PER_FEED = 15;
const MAX_TEXT = 2_000;

// Same noise exclusion used by the dashboard news feed: sports/entertainment
// mentions of a belligerent are not conflict intelligence.
const NOISE = /world.?cup|\bfifa\b|\bioc\b|olympic|premier.?league|champions.?league|super.?bowl|\bnba\b|\bnfl\b|\bnhl\b|\bmlb\b|grammy|oscar|\bemmy|box.?office|celebrity|eurovision|\bf1\b|formula.?1/i;

interface FeedResult {
  records: IntelRecord[];
  failed: { url: string; source: string; reason: string }[];
}

function stripHtml(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchFeed(feed: { url: string; name: string }): Promise<FeedResult> {
  const source = sourceForFeedUrl(feed.url);
  const sourceId = source?.sourceId ?? 'rss-unknown';

  try {
    const res = await fetchUpstream(feed.url, {
      timeout: 8_000,
      maxBytes: 3 * 1024 * 1024,
      headers: {
        'User-Agent': 'InteligenciaAbierta/1.0 RSS Reader',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
      },
      redirect: 'follow',
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (text.trimStart().startsWith('<!DOCTYPE') || text.trimStart().startsWith('<html')) {
      throw new Error('HTML instead of feed');
    }

    const doc = parseXML(text);
    const items = doc.getElementsByTagName('item');
    const entries = doc.getElementsByTagName('entry');
    const elements = items.length > 0 ? items : entries;
    const records: IntelRecord[] = [];

    for (let i = 0; i < Math.min(elements.length, MAX_ITEMS_PER_FEED); i++) {
      const item = elements[i];
      const title = stripHtml(getTextContent(item, 'title')).slice(0, 500);
      if (!title) continue;

      let link = getTextContent(item, 'link');
      if (!link) {
        const linkEl = item.getElementsByTagName('link')[0];
        if (linkEl) link = linkEl.getAttribute('href') || '';
      }

      const summaryRaw = getTextContent(item, 'description') || getTextContent(item, 'summary') || '';
      const published = getTextContent(item, 'pubDate') || getTextContent(item, 'published') || getTextContent(item, 'updated');
      const language = getTextContent(item, 'language') || null;

      records.push(normalizeArticle({
        sourceId,
        title,
        url: link || feed.url,
        summary: stripHtml(summaryRaw).slice(0, MAX_TEXT) || null,
        publishedAt: published,
        claimedLanguage: language,
        claimClass: 'SOURCE_CLAIM',
      }));
    }

    return { records, failed: [] };
  } catch (err) {
    return {
      records: [],
      failed: [{ url: feed.url, source: feed.name, reason: err instanceof Error ? err.message.slice(0, 120) : 'unknown' }],
    };
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await fn(items[index]);
    }
  }));
  return results;
}

export interface CollectionResult {
  conflict: ConflictKey;
  records: IntelRecord[];
  correlations: FusionResult['correlations'];
  deduplicated: number;
  persisted: number;
  duplicates: number;
  storageError: 'write_failed' | null;
  failedFeeds: { url: string; source: string; reason: string }[];
  degraded: boolean;
  collectedAt: string;
}

const feedCache = new TtlCache<CollectionResult>(20, 60_000);

export async function collectTheater(rawKey: string | null | undefined, force = false): Promise<CollectionResult> {
  const key: ConflictKey = isConflictKey(rawKey) ? rawKey : DEFAULT_CONFLICT;
  // Forced refresh is an operator escape hatch, not a public amplification
  // primitive: it stays disabled unless explicitly enabled.
  const allowForce = process.env.INTEL_ALLOW_FORCE === '1' && force;
  if (!allowForce) {
    const cached = feedCache.get(key);
    if (cached) return cached;
  }

  const conflict = CONFLICTS[key];
  const feeds = conflict.server.newsFeeds;
  const results = await mapLimit(feeds, 6, fetchFeed);

  // Apply the theater relevance filter so sports/entertainment noise does not
  // enter the evidence store as intelligence.
  const relevance = conflict.server.newsRelevanceKeywords;
  const unfilteredProviders = new Set(feeds.filter(f => f.unfiltered).map(f => f.name));

  const records = results
    .flatMap(r => r.records)
    .filter(r => {
      const text = `${r.title} ${r.summary ?? ''}`;
      if (NOISE.test(r.title)) return false;
      if (unfilteredProviders.has(r.provenance.provider)) return true;
      return relevance.test(text);
    });
  const failedFeeds = results.flatMap(r => r.failed);

  // Persist once; duplicates are reported rather than silently dropped.
  const ingestion = await ingestRecords(records);

  // Fuse over the persisted recent window (includes earlier polls).
  const windowStart = Date.now() - 48 * 60 * 60_000;
  const recent = await queryRecords({ fromMs: windowStart, limit: 800 });
  const fusion = fuse(recent);

  const result: CollectionResult = {
    conflict: key,
    records: fusion.groups.map(g => g.canonical).slice(0, 300),
    correlations: fusion.correlations.slice(0, 80),
    deduplicated: fusion.deduplicated,
    persisted: ingestion.inserted.length,
    duplicates: ingestion.duplicates,
    storageError: ingestion.error ?? null,
    failedFeeds,
    // Degraded when every feed failed, or when more than half failed.
    degraded: feeds.length === 0 || failedFeeds.length === feeds.length || failedFeeds.length > feeds.length / 2,
    collectedAt: new Date().toISOString(),
  };

  feedCache.set(key, result, 60_000);
  return result;
}
