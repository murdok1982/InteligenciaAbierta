import { NextResponse } from 'next/server';
import { translateFreeText } from '@/lib/hebrew';
import { getConflictFromRequest } from '@/lib/conflicts';
import { TtlCache } from '@/lib/cache';
import { extractTelegramText } from '@/lib/telegramText';
import { fetchWithTimeout, readTextWithLimit } from '@/lib/fetcher';
import { checkUpstreamUrl } from '@/lib/security/upstream-policy';

// Detect non-Latin scripts (Hebrew, Arabic, Farsi, Cyrillic, etc.)
function hasNonLatinText(text: string): boolean {
  return /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\u0400-\u04FF]/.test(text);
}

export const dynamic = 'force-dynamic';

// Read public Telegram channels through their embed pages. No API key.
// Channel list is per-conflict (see src/lib/conflicts/*).
//
// Hardening: 3 s timeout, 2 MiB body cap, max 4 concurrent embed fetches and
// a single in-flight discovery per channel (avoids request stampedes).

interface TelegramPost {
  channel: string;
  channelLabel: string;
  color: string;
  postId: number;
  text: string;
  /** Original channel text before machine translation. */
  textOriginal: string;
  textIsTranslated: boolean;
  translation: { provider: string; at: string; quality: 'unverified' } | null;
  date: string;
  url: string;
}

interface CachedPost {
  text: string;
  textOriginal: string;
  textIsTranslated: boolean;
  translation: { provider: string; at: string; quality: 'unverified' } | null;
  date: string;
}

const EMBED_TIMEOUT_MS = 3_000;
const EMBED_MAX_BYTES = 2 * 1024 * 1024;
const MAX_TEXT_CHARS = 2_000;
const MAX_CONCURRENCY = 4;

// Latest known post ID per channel (bounded).
const latestKnownIds = new TtlCache<number>(500, 24 * 60 * 60_000);
// Posts are immutable, so cache them (bounded).
const postCache = new TtlCache<CachedPost>(5_000, 7 * 24 * 60 * 60_000);
// One discovery per channel at a time.
const inFlight = new Map<string, Promise<number>>();

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

async function fetchPost(channel: string, postId: number): Promise<CachedPost | null> {
  const cacheKey = `${channel}/${postId}`;
  const hit = postCache.get(cacheKey);
  if (hit !== undefined) return hit;

  try {
    const res = await fetchWithTimeout(
      `https://t.me/${encodeURIComponent(channel)}/${postId}?embed=1&mode=tme`,
      {
        timeout: EMBED_TIMEOUT_MS,
        maxBytes: EMBED_MAX_BYTES,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; IronSight/1.0; +https://github.com/murdok1982/InteligenciaAbierta)' },
      }
    );

    // A redirect must stay on the allowlisted Telegram host.
    if (!res.ok || (res.url && !checkUpstreamUrl(res.url).ok)) return null;
    const html = await readTextWithLimit(res, EMBED_MAX_BYTES);

    let text = extractTelegramText(html);
    if (!text) return null;
    text = text.slice(0, MAX_TEXT_CHARS);

    const dateMatch = html.match(/<time[^>]*datetime="([^"]+)"/);
    const parsed = dateMatch ? new Date(dateMatch[1]) : new Date();
    const date = Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();

    // Auto-translate non-Latin text (Hebrew, Farsi, Arabic, etc.).
    // The original text is preserved alongside the translation.
    const textOriginal = text;
    let textIsTranslated = false;
    if (hasNonLatinText(text)) {
      const translated = (await translateFreeText(text)).slice(0, MAX_TEXT_CHARS);
      if (translated !== text) {
        text = translated;
        textIsTranslated = true;
      }
    }

    const result = {
      text,
      textOriginal,
      textIsTranslated,
      translation: textIsTranslated
        ? { provider: 'google-translate-unofficial', at: new Date().toISOString(), quality: 'unverified' as const }
        : null,
      date,
    };
    postCache.set(cacheKey, result);
    return result;
  } catch {
    return null;
  }
}

// On first call, find the latest post via binary search. After that, only
// probe a small window ahead of the known ID.
async function findLatestPostId(channel: string): Promise<number> {
  const existing = inFlight.get(channel);
  if (existing) return existing;

  const task = discoverLatestPostId(channel).finally(() => inFlight.delete(channel));
  inFlight.set(channel, task);
  return task;
}

async function discoverLatestPostId(channel: string): Promise<number> {
  const known = latestKnownIds.get(channel);

  if (known) {
    // Probe 8 ids ahead; cached posts make repeated polls cheap.
    const checks = Array.from({ length: 8 }, (_, i) => known + 8 - i);
    const results = await Promise.allSettled(
      checks.map(id => fetchPost(channel, id).then(r => (r ? id : null)))
    );

    let highest = known;
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value && r.value > highest) highest = r.value;
    }
    latestKnownIds.set(channel, highest);
    return highest;
  }

  // First time: bounded binary search (sequential, few probes).
  let low = 1;
  let high = 200_000;

  for (const probe of [500, 5_000, 15_000, 30_000, 50_000, 80_000, 120_000, 180_000]) {
    if (probe >= high) break;
    const result = await fetchPost(channel, probe);
    if (result) {
      low = probe;
    } else {
      high = probe;
      break;
    }
  }

  while (high - low > 10) {
    const mid = Math.floor((low + high) / 2);
    const result = await fetchPost(channel, mid);
    if (result) low = mid;
    else high = mid;
  }

  for (let i = high; i >= low; i--) {
    const result = await fetchPost(channel, i);
    if (result) {
      latestKnownIds.set(channel, i);
      return i;
    }
  }

  latestKnownIds.set(channel, low);
  return low;
}

export async function GET(req: Request) {
  const { server } = getConflictFromRequest(req);
  const channels = server.telegramChannels;

  const channelResults = await mapLimit(channels, MAX_CONCURRENCY, async (channel) => {
    const latestId = await findLatestPostId(channel.name);
    const posts: TelegramPost[] = [];
    const ids = [latestId, latestId - 1, latestId - 2].filter(id => id > 0);
    const results = await Promise.allSettled(ids.map(id => fetchPost(channel.name, id)));

    results.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value) {
        posts.push({
          channel: channel.name,
          channelLabel: channel.label,
          color: channel.color,
          postId: ids[i],
          text: r.value.text,
          textOriginal: r.value.textOriginal,
          textIsTranslated: r.value.textIsTranslated,
          translation: r.value.translation,
          date: r.value.date,
          url: `https://t.me/${channel.name}/${ids[i]}`,
        });
      }
    });

    return posts;
  });

  const allPosts = channelResults.flat();
  allPosts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return NextResponse.json({
    posts: allPosts,
    channels: channels.map(c => c.label),
    updated: new Date().toISOString(),
  }, {
    headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' },
  });
}
