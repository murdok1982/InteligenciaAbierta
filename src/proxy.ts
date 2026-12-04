import { NextRequest, NextResponse } from 'next/server';

// Edge proxy: security headers (CSP with per-request nonce) + rate limiting.
//
// Rate limiting is process-local and is the correct default for the supported
// single-instance / local-first deployment. For a distributed deployment,
// TRUST_PROXY must only be enabled behind a proxy that overwrites
// X-Forwarded-For, and the limiter should be backed by a shared store.
// See .factory/ARCHITECTURE.md and docs/operations/RUNBOOK.md.

const WINDOW_MS = 60_000;
const MAX_BUCKETS = 5000;

interface Rule {
  pattern: RegExp;
  limit: number;
}

const RULES: Rule[] = [
  { pattern: /^\/api\/telegram/, limit: 20 },
  { pattern: /^\/api\/health/, limit: 10 },
  { pattern: /^\/api\/intel\/analyze/, limit: 10 },
  { pattern: /^\/api\/export/, limit: 20 },
  { pattern: /^\/api\/intel/, limit: 120 },
  { pattern: /^\/api\/cases/, limit: 120 },
  { pattern: /^\/api\//, limit: 180 },
];

interface Bucket {
  count: number;
  reset: number;
}

const buckets = new Map<string, Bucket>();

function prune(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, b] of buckets) {
    if (b.reset <= now) buckets.delete(key);
  }
}

function trustProxy(): boolean {
  const v = process.env.TRUST_PROXY?.toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function clientKey(req: NextRequest): string {
  // Only honour forwarding headers when explicitly configured: otherwise any
  // client could rotate X-Forwarded-For and bypass the limit.
  if (trustProxy()) {
    const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const realIp = req.headers.get('x-real-ip')?.trim();
    if (forwarded) return forwarded.slice(0, 64);
    if (realIp) return realIp.slice(0, 64);
  }
  return 'local';
}

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV !== 'production';
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(isDev ? ["'unsafe-eval'", "'unsafe-inline'"] : []),
  ].join(' ');

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    // Leaflet and styled-jsx apply inline style attributes at runtime.
    // No third-party font/CSS origins: the app is self-contained.
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // No `upgrade-insecure-requests`: a local HTTP deployment would otherwise
    // try to fetch its own assets over HTTPS. TLS termination belongs to the
    // reverse proxy, which can add this directive itself.
  ].join('; ');
}

function applySecurityHeaders(res: NextResponse, csp: string, host: string | null): NextResponse {
  res.headers.set('Content-Security-Policy', csp);
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  res.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  res.headers.set('X-DNS-Prefetch-Control', 'off');
  // Never send HSTS for a loopback host: it would force HTTPS on local dev.
  const isLoopbackHost = !host || /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  if (process.env.NODE_ENV === 'production' && !isLoopbackHost) {
    res.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  }
  return res;
}

function crossOriginWrite(req: NextRequest): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return false;
  const origin = req.headers.get('origin');
  if (!origin) return false; // same-origin fetch may omit Origin; cookies are not used
  const effectiveHost = trustProxy()
    ? (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))
    : req.headers.get('host');
  try {
    return new URL(origin).host !== effectiveHost;
  } catch {
    return true;
  }
}

export default function proxy(req: NextRequest) {
  const nonce = crypto.randomUUID();
  const csp = buildCsp(nonce);

  const pathname = req.nextUrl.pathname;

  // Reject cross-site state-changing requests (defense in depth; the API does
  // not rely on cookies today, but this stays correct if auth is added).
  if (pathname.startsWith('/api/') && crossOriginWrite(req)) {
    return applySecurityHeaders(
      NextResponse.json({ error: 'cross_origin_request_rejected' }, { status: 403 }),
      csp,
      req.headers.get('host'),
    );
  }
  const rule = RULES.find(r => r.pattern.test(pathname));

  if (rule) {
    const now = Date.now();
    const identity = clientKey(req);
    const key = `${identity}:${rule.pattern.source}`;
    let bucket = buckets.get(key);

    if (!bucket || bucket.reset <= now) {
      bucket = { count: 0, reset: now + WINDOW_MS };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    prune(now);

    const remaining = Math.max(0, rule.limit - bucket.count);

    if (bucket.count > rule.limit) {
      const res = NextResponse.json(
        { error: 'rate_limit_exceeded', retryAfter: Math.ceil((bucket.reset - now) / 1000) },
        {
          status: 429,
          headers: {
            'Retry-After': String(Math.ceil((bucket.reset - now) / 1000)),
            'X-RateLimit-Limit': String(rule.limit),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(Math.ceil(bucket.reset / 1000)),
          },
        }
      );
      return applySecurityHeaders(res, csp, req.headers.get('host'));
    }

    const requestHeaders = new Headers(req.headers);
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', csp);

    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set('X-RateLimit-Limit', String(rule.limit));
    res.headers.set('X-RateLimit-Remaining', String(remaining));
    res.headers.set('X-RateLimit-Reset', String(Math.ceil(bucket.reset / 1000)));
    return applySecurityHeaders(res, csp, req.headers.get('host'));
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  return applySecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp, req.headers.get('host'));
}

export const config = {
  // Apply to pages and APIs, skip static assets and image optimisation.
  matcher: '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
};
