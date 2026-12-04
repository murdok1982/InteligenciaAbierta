// Normalization + data quality.
//
// Turns heterogeneous feed items into canonical records without overwriting
// the original evidence. Publication time is parsed, never invented: an absent
// or invalid date stays null. The quality score measures COMPLETENESS, not
// truthfulness, and its rubric is returned with the record.

import { createHash, randomUUID } from 'node:crypto';
import type {
  ClaimClass,
  EntityRef,
  GeoPoint,
  IntelRecord,
  Provenance,
  QualityScore,
} from './types';
import { NOT_CALIBRATED } from './types';
import { getSource, type SourceContract } from './source-registry';
import { safeHttpUrl } from '@/lib/security/safe-url';

const QUALITY_RUBRIC = 'completeness-v1';
const MAX_TITLE = 500;
const MAX_SUMMARY = 8_000;

const COUNTRY_NAMES = [
  'Iran', 'Israel', 'Russia', 'Ukraine', 'China', 'Taiwan', 'United States', 'USA',
  'Lebanon', 'Syria', 'Iraq', 'Yemen', 'Saudi Arabia', 'Qatar', 'Turkey', 'Egypt',
  'Jordan', 'United Arab Emirates', 'Bahrain', 'Kuwait', 'Oman', 'Pakistan',
  'Afghanistan', 'Germany', 'France', 'United Kingdom', 'Poland', 'Belarus',
  'Japan', 'South Korea', 'North Korea', 'Philippines', 'India',
];

const ORGANIZATION_PATTERNS = [
  'United Nations', 'NATO', 'European Union', 'Hezbollah', 'Hamas', 'Houthi',
  'IRGC', 'Islamic Revolutionary Guard Corps', 'IDF', 'Israel Defense Forces',
  'Pentagon', 'White House', 'Kremlin', 'Centcom', 'CENTCOM',
  'IAEA', 'OPEC', 'Red Cross', 'WHO', 'OSCE', 'CSTO',
];

const TOPIC_RULES: { topic: string; pattern: RegExp }[] = [
  { topic: 'military_strike', pattern: /\b(airstrike|air strike|missile|drone|bomb|shelling|strike)\b/i },
  { topic: 'air_defense', pattern: /\b(intercept|iron dome|air defense|patriot|s-400|arrow)\b/i },
  { topic: 'diplomacy', pattern: /\b(talks|summit|ceasefire|negotiat|sanctions|diplomat)\b/i },
  { topic: 'nuclear', pattern: /\b(nuclear|uranium|enrichment|iaea|warhead)\b/i },
  { topic: 'maritime', pattern: /\b(naval|vessel|ship|strait|tanker|port|blockade)\b/i },
  { topic: 'energy', pattern: /\b(oil|gas|pipeline|refinery|opec|energy)\b/i },
  { topic: 'civilian_impact', pattern: /\b(civilian|casualt|wounded|killed|refugee|evacuat)\b/i },
  { topic: 'cyber', pattern: /\b(cyber|ransomware|malware|hack|ddos)\b/i },
];

export function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .normalize('NFKC')
    // strip C0/C1 control characters except newlines/tabs
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

/** Parse a source timestamp; returns null when missing or invalid. */
export function parsePublishedAt(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  // Guard against absurd values (year < 1990 or more than 1 day in the future).
  const year = date.getUTCFullYear();
  if (year < 1990) return null;
  if (date.getTime() > Date.now() + 24 * 60 * 60_000) return null;
  return date.toISOString();
}

export function detectLanguage(text: string): string | null {
  if (/[\u0590-\u05FF]/.test(text)) return 'he';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  if (/[\u0400-\u04FF]/.test(text)) return 'ru';
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh';
  return null; // do not guess Latin-script languages
}

export { safeHttpUrl } from '@/lib/security/safe-url';

export function contentHash(title: string, sourceUrl: string | null): string {
  return createHash('sha256')
    .update(`${title.toLowerCase().trim()}\n${sourceUrl ?? ''}`)
    .digest('hex');
}

function extractEntities(text: string): EntityRef[] {
  const found = new Map<string, EntityRef>();

  for (const country of COUNTRY_NAMES) {
    if (new RegExp(`\\b${country.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)) {
      found.set(country.toLowerCase(), { name: country, type: 'country', method: 'regex-v1' });
    }
  }

  for (const org of ORGANIZATION_PATTERNS) {
    // Acronyms are matched case-sensitively: "WHO" must not match the pronoun
    // "who" in a headline.
    const acronym = /^[A-Z]{2,}$/.test(org);
    const pattern = new RegExp(`\\b${org.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, acronym ? '' : 'i');
    if (pattern.test(text)) {
      found.set(org.toLowerCase(), { name: org, type: 'organization', method: 'regex-v1' });
    }
  }

  // Capitalized multi-word sequences (conservative: 2-4 tokens, no sentence start).
  const proper = text.match(/\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){1,3})\b/g) ?? [];
  for (const name of proper.slice(0, 12)) {
    const key = name.toLowerCase();
    if (!found.has(key)) found.set(key, { name, type: 'unknown', method: 'regex-v1' });
  }

  return [...found.values()].slice(0, 24);
}

export function extractTopics(text: string): string[] {
  return TOPIC_RULES.filter(rule => rule.pattern.test(text)).map(rule => rule.topic);
}

export function scoreQuality(input: {
  title: string;
  summary: string | null;
  sourceUrl: string | null;
  publishedAt: string | null;
  source: SourceContract | undefined;
}): QualityScore {
  const factors: string[] = [];
  let value = 0;

  if (input.title.length >= 10) { value += 20; factors.push('title_present'); }
  if (input.summary && input.summary.length >= 40) { value += 15; factors.push('summary_present'); }
  if (input.sourceUrl) { value += 20; factors.push('source_url_present'); }
  if (input.publishedAt) {
    value += 15; factors.push('published_at_valid');
    const ageMs = Date.now() - new Date(input.publishedAt).getTime();
    if (ageMs <= 24 * 60 * 60_000) { value += 10; factors.push('fresh_under_24h'); }
    else if (ageMs <= 7 * 24 * 60 * 60_000) { value += 5; factors.push('fresh_under_7d'); }
  } else {
    factors.push('published_at_missing');
  }
  if (input.source?.sourceType === 'official_alert' || input.source?.provider === 'USGS') {
    value += 10; factors.push('official_source');
  }
  if (input.source?.license && /unknown/i.test(input.source.license)) {
    factors.push('license_unclear');
  }

  return {
    value: Math.min(100, value),
    rubricVersion: QUALITY_RUBRIC,
    factors,
  };
}

export interface NormalizeArticleInput {
  sourceId: string;
  title: string;
  url?: string | null;
  summary?: string | null;
  publishedAt?: unknown;
  claimedLanguage?: string | null;
  geo?: GeoPoint | null;
  claimClass?: ClaimClass;
}

export function normalizeArticle(input: NormalizeArticleInput): IntelRecord {
  const now = new Date().toISOString();
  const source = getSource(input.sourceId);
  const title = cleanText(input.title, MAX_TITLE) || '(sin título)';
  const summary = input.summary ? cleanText(input.summary, MAX_SUMMARY) : null;
  const sourceUrl = safeHttpUrl(input.url);
  const publishedAt = parsePublishedAt(input.publishedAt);
  const text = `${title} ${summary ?? ''}`;

  const provenance: Provenance = {
    sourceId: input.sourceId,
    provider: source?.provider ?? 'unknown',
    sourceUrl,
    attribution: source?.attribution ?? 'unknown',
    license: source?.license ?? 'unknown',
    termsUrl: source?.termsUrl ?? '',
    collectionMethod: source?.collectionMethod === 'internal_static' ? 'analyst_input' : (source?.collectionMethod ?? 'manual'),
    collectedAt: now,
    publishedAt,
    originalLanguage: input.claimedLanguage ?? detectLanguage(text),
  };

  return {
    id: randomUUID(),
    kind: 'article',
    sourceId: input.sourceId,
    sourceUrl,
    publishedAt,
    firstSeenAt: now,
    lastSeenAt: now,
    ingestedAt: now,
    language: input.claimedLanguage ?? detectLanguage(text),
    title,
    summary,
    contentHash: contentHash(title, sourceUrl),
    provenance,
    classification: 'PUBLIC',
    processingStatus: 'NORMALIZED',
    claimClass: input.claimClass ?? 'SOURCE_CLAIM',
    quality: scoreQuality({ title, summary, sourceUrl, publishedAt, source }),
    confidence: { ...NOT_CALIBRATED },
    entities: extractEntities(text),
    topics: extractTopics(text),
    geo: input.geo ?? null,
    relations: [],
  };
}

export function normalizeEvent(input: {
  sourceId: string;
  title: string;
  url?: string | null;
  summary?: string | null;
  publishedAt?: unknown;
  geo?: GeoPoint | null;
  claimClass?: ClaimClass;
}): IntelRecord {
  const record = normalizeArticle(input);
  return { ...record, kind: 'event', claimClass: input.claimClass ?? 'SOURCE_CLAIM' };
}
