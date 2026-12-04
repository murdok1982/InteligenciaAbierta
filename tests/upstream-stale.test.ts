import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchUpstream } from '@/lib/upstream';

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
});

describe('stale-while-error del upstream', () => {
  it('sirve la última copia buena con x-ironsight-stale tras un fallo', async () => {
    const url = `https://news.google.com/rss/search?q=stale-test-${Date.now()}`;

    global.fetch = vi.fn(async () => new Response('good-body', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })) as typeof fetch;

    const fresh = await fetchUpstream(url, { timeout: 2000 });
    expect(fresh.headers.get('x-ironsight-stale')).toBeNull();
    expect(await fresh.text()).toBe('good-body');

    // Network failure on both attempts (the client does one bounded retry).
    global.fetch = vi.fn(async () => {
      throw new Error('network down');
    }) as typeof fetch;

    const stale = await fetchUpstream(url, { timeout: 2000 });
    expect(stale.status).toBe(200);
    expect(stale.headers.get('x-ironsight-stale')).toBe('1');
    expect(await stale.text()).toBe('good-body');
  });
});
