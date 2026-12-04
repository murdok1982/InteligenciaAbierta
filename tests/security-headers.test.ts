import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import proxy from '@/proxy';

type NextInit = ConstructorParameters<typeof NextRequest>[1];

function request(path: string, init: NextInit = {}) {
  return new NextRequest(`http://localhost${path}`, init);
}

const originalTrust = process.env.TRUST_PROXY;

beforeAll(() => {
  delete process.env.TRUST_PROXY;
});

afterAll(() => {
  if (originalTrust === undefined) delete process.env.TRUST_PROXY;
  else process.env.TRUST_PROXY = originalTrust;
});

describe('security headers', () => {
  it('aplica CSP con nonce y cabeceras de endurecimiento', () => {
    const res = proxy(request('/'));
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toMatch(/'nonce-[0-9a-f-]+'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    // HSTS is intentionally not sent to loopback hosts.
    expect(res.headers.get('strict-transport-security')).toBeNull();

    const env = process.env as Record<string, string | undefined>;
    const previous = env.NODE_ENV;
    try {
      env.NODE_ENV = 'production';
      const publicRes = proxy(request('/', { headers: { host: 'intel.example.com' } }));
      expect(publicRes.headers.get('strict-transport-security')).toContain('max-age=');
    } finally {
      env.NODE_ENV = previous;
    }
  });

  it('rechaza escrituras cross-origin', () => {
    const res = proxy(request('/api/cases', {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'localhost' },
    }));
    expect(res.status).toBe(403);
  });
});

describe('rate limiting', () => {
  it('bloquea con 429 y Retry-After al superar el límite de Telegram', () => {
    let last = proxy(request('/api/telegram'));
    for (let i = 0; i < 25; i++) {
      last = proxy(request('/api/telegram'));
    }
    expect(last.status).toBe(429);
    expect(Number(last.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(last.headers.get('x-ratelimit-remaining')).toBe('0');
  });

  it('no confía en X-Forwarded-For si TRUST_PROXY no está activo', () => {
    let last = proxy(request('/api/health', { headers: { 'x-forwarded-for': '1.1.1.1' } }));
    // Different spoofed IP each time must still share the same local bucket.
    for (let i = 0; i < 15; i++) {
      last = proxy(request('/api/health', { headers: { 'x-forwarded-for': `10.0.0.${i}` } }));
    }
    expect(last.status).toBe(429);
  });
});
