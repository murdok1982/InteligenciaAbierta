import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/alertProviders', () => ({
  buildAlertsResponse: vi.fn(async () => ({
    status: 'CLEAR',
    activeCount: 0,
    alerts: [],
    lastChecked: new Date().toISOString(),
    source: 'test',
  })),
}));

import { GET } from '@/app/api/alerts/stream/route';

describe('SSE de alertas — ciclo de vida', () => {
  it('emite el primer evento y cierra el stream al abortar el cliente', async () => {
    const controller = new AbortController();
    const req = new Request('http://localhost/api/alerts/stream?conflict=iran-israel', {
      signal: controller.signal,
    });

    const res = await GET(req);
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    expect(res.headers.get('cache-control')).toContain('no-cache');

    const reader = res.body!.getReader();
    const first = await reader.read();
    expect(first.done).toBe(false);
    const text = new TextDecoder().decode(first.value);
    expect(text).toContain('data:');
    expect(text).toContain('CLEAR');

    controller.abort();
    // The abort listener closes the controller exactly once.
    const finished = await reader.read();
    expect(finished.done).toBe(true);
  });
});
