// Upstream URL policy: every server-side fetch triggered by the application
// must target an explicitly allowed, public HTTPS host. This blocks SSRF via
// attacker-controlled parameters, Host headers, redirects or config injection.
//
// Hosts are derived from the conflict configuration (RSS feeds) plus the
// fixed providers used by the API routes. No user input can add a host.

import { isIP } from 'node:net';
import { CONFLICTS } from '@/lib/conflicts';

const STATIC_HOSTS = [
  // Alerts / official
  'api.tzevaadom.co.il',
  'alerts.com.ua',
  // Military / GEOINT
  'api.adsb.lol',
  'earthquake.usgs.gov',
  'firms.modaps.eosdis.nasa.gov',
  'api.gdeltproject.org',
  'api.acleddata.com',
  'external-api.faa.gov',
  'neptun.in.ua',
  // News / search
  'news.google.com',
  // CNN serves its international RSS from this TLS host after redirect.
  'rss.cnn.com',
  // Markets
  'query1.finance.yahoo.com',
  'api.coingecko.com',
  'gamma-api.polymarket.com',
  // Translation
  'translate.googleapis.com',
  // Telegram embed
  't.me',
];

function feedHosts(): string[] {
  const hosts: string[] = [];
  for (const conflict of Object.values(CONFLICTS)) {
    for (const feed of conflict.server.newsFeeds) {
      try {
        hosts.push(new URL(feed.url).hostname.toLowerCase());
      } catch {
        // Config entry malformed: skip it, the fetch will fail closed.
      }
    }
  }
  return hosts;
}

const ALLOWED_HOSTS = new Set(
  [...STATIC_HOSTS, ...feedHosts()].map(h => h.toLowerCase()),
);

function isPrivateOrLocal(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }

  const family = isIP(host);
  if (family === 0) return false;

  if (family === 4) {
    const p = host.split('.').map(Number);
    if (p[0] === 0 || p[0] === 10 || p[0] === 127) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true; // CGNAT
    if (p[0] >= 224) return true; // multicast / reserved
    return false;
  }

  // IPv6: loopback, link-local, ULA, IPv4-mapped private space
  if (host === '::1' || host === '::') return true;
  if (/^f[cd][0-9a-f]{2}:/.test(host)) return true; // fc00::/7
  if (/^fe[89ab][0-9a-f]:/.test(host)) return true; // fe80::/10
  if (/^::ffff:/.test(host)) return true;
  return false;
}

export interface UrlPolicyResult {
  ok: boolean;
  reason?: string;
}

export function checkUpstreamUrl(raw: string): UrlPolicyResult {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: 'invalid_url' };
  }

  if (url.protocol !== 'https:') return { ok: false, reason: 'protocol_not_allowed' };
  if (url.username || url.password) return { ok: false, reason: 'credentials_not_allowed' };
  if (url.port && url.port !== '443') return { ok: false, reason: 'port_not_allowed' };
  if (isPrivateOrLocal(url.hostname)) return { ok: false, reason: 'private_network' };
  if (!ALLOWED_HOSTS.has(url.hostname.toLowerCase())) return { ok: false, reason: 'host_not_allowed' };

  return { ok: true };
}

export function assertUpstreamUrl(raw: string): URL {
  const result = checkUpstreamUrl(raw);
  if (!result.ok) {
    throw new Error(`Upstream URL rejected (${result.reason})`);
  }
  return new URL(raw);
}

export function allowedHosts(): string[] {
  return [...ALLOWED_HOSTS].sort();
}
