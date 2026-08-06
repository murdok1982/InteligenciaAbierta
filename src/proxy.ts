import { NextRequest, NextResponse } from 'next/server';

// Rate limit en memoria por IP para las rutas /api/*.
// Ventana deslizante de 60 s; pensado para despliegue de instancia única
// (standalone / Docker). Los límites admiten ~10 pestañas abiertas a la vez.

const WINDOW_MS = 60_000;

const RULES: { pattern: RegExp; limit: number }[] = [
  { pattern: /^\/api\/telegram/, limit: 20 },
  { pattern: /^\/api\/health/, limit: 10 },
  { pattern: /^\/api\//, limit: 180 },
];

const buckets = new Map<string, { count: number; reset: number }>();

function prune(now: number) {
  if (buckets.size < 1000) return;
  for (const [key, b] of buckets) {
    if (b.reset <= now) buckets.delete(key);
  }
}

export default function proxy(req: NextRequest) {
  const now = Date.now();
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local';

  const rule = RULES.find(r => r.pattern.test(req.nextUrl.pathname));
  if (!rule) return NextResponse.next();

  const key = `${ip}:${rule.limit}`;
  let bucket = buckets.get(key);
  if (!bucket || bucket.reset <= now) {
    bucket = { count: 0, reset: now + WINDOW_MS };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  prune(now);

  if (bucket.count > rule.limit) {
    return NextResponse.json(
      { error: 'rate limit exceeded' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil((bucket.reset - now) / 1000)) },
      }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/api/:path*',
};
