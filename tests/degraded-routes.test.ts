import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/upstream', () => ({
  fetchUpstream: vi.fn(async () => {
    throw new Error('simulated upstream outage');
  }),
  getBreakerStates: () => ({}),
}));

vi.mock('@/lib/ais', () => ({
  ensureAisStream: () => false,
  getLiveVessels: () => [],
}));

let news: typeof import('@/app/api/news/route');
let conflicts: typeof import('@/app/api/conflicts/route');
let strikes: typeof import('@/app/api/strikes/route');
let flights: typeof import('@/app/api/flights/route');
let fires: typeof import('@/app/api/fires/route');
let quakes: typeof import('@/app/api/earthquakes/route');
let gdelt: typeof import('@/app/api/gdelt/route');

beforeAll(async () => {
  news = await import('@/app/api/news/route');
  conflicts = await import('@/app/api/conflicts/route');
  strikes = await import('@/app/api/strikes/route');
  flights = await import('@/app/api/flights/route');
  fires = await import('@/app/api/fires/route');
  quakes = await import('@/app/api/earthquakes/route');
  gdelt = await import('@/app/api/gdelt/route');
});

const req = (path: string) => new NextRequest(`http://localhost${path}`);

describe('degradación explícita con upstream caído', () => {
  it.each([
    ['news', () => news.GET(req('/api/news?conflict=iran-israel'))],
    ['conflicts', () => conflicts.GET(req('/api/conflicts?conflict=iran-israel'))],
    ['strikes', () => strikes.GET(req('/api/strikes?conflict=iran-israel'))],
    ['flights', () => flights.GET(req('/api/flights?conflict=iran-israel'))],
    ['fires', () => fires.GET(req('/api/fires?conflict=iran-israel'))],
    ['earthquakes', () => quakes.GET(req('/api/earthquakes?conflict=iran-israel'))],
    ['gdelt', () => gdelt.GET()],
  ])('%s devuelve 503 en vez de 200 vacío', async (_name, call) => {
    const res = await call();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.status).toBe('degraded');
  });
});
