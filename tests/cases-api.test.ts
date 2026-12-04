import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';

let dir: string;
let casesRoute: typeof import('@/app/api/cases/route');
let caseRoute: typeof import('@/app/api/cases/[id]/route');
let exportRoute: typeof import('@/app/api/cases/[id]/export/route');
let createdId = '';

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'iao-cases-api-'));
  process.env.DATA_DIR = dir;
  casesRoute = await import('@/app/api/cases/route');
  caseRoute = await import('@/app/api/cases/[id]/route');
  exportRoute = await import('@/app/api/cases/[id]/export/route');
});

afterAll(async () => {
  delete process.env.DATA_DIR;
  await rm(dir, { recursive: true, force: true });
});

function jsonRequest(url: string, method: string, body: unknown) {
  return new NextRequest(`http://localhost${url}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('API de casos', () => {
  it('crea un caso válido y lo lista', async () => {
    const res = await casesRoute.POST(jsonRequest('/api/cases', 'POST', {
      title: 'Caso API',
      question: '¿Qué evidencia respalda la hipótesis?',
    }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.case.id).toBeTruthy();
    expect(body.persistent).toBe(true);
    createdId = body.case.id;

    const list = await casesRoute.GET(new NextRequest('http://localhost/api/cases'));
    expect(list.status).toBe(200);
    const listBody = await list.json();
    expect(listBody.cases.some((c: { id: string }) => c.id === createdId)).toBe(true);
  });

  it('rechaza títulos demasiado cortos con errores por campo', async () => {
    const res = await casesRoute.POST(jsonRequest('/api/cases', 'POST', { title: 'x', question: 'corta' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('validation_failed');
    expect(body.fields.length).toBeGreaterThan(0);
  });

  it('rechaza JSON malformado', async () => {
    const req = new NextRequest('http://localhost/api/cases', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{not json',
    });
    const res = await casesRoute.POST(req);
    expect(res.status).toBe(400);
  });

  it('valida el UUID y el estado al actualizar', async () => {
    const badId = await caseRoute.GET(new NextRequest('http://localhost/api/cases/nope'), {
      params: Promise.resolve({ id: 'nope' }),
    });
    expect(badId.status).toBe(400);

    const badStatus = await caseRoute.PATCH(
      jsonRequest(`/api/cases/${createdId}`, 'PATCH', { status: 'HACKED' }),
      { params: Promise.resolve({ id: createdId }) },
    );
    expect(badStatus.status).toBe(400);
  });

  it('devuelve 404 para un caso inexistente', async () => {
    const id = '55555555-5555-4555-8555-555555555555';
    const res = await caseRoute.GET(new NextRequest(`http://localhost/api/cases/${id}`), {
      params: Promise.resolve({ id }),
    });
    expect(res.status).toBe(404);
  });

  it('añade notas y devuelve el detalle actualizado', async () => {
    const res = await caseRoute.PATCH(
      jsonRequest(`/api/cases/${createdId}`, 'PATCH', {
        addNote: { kind: 'hypothesis', text: 'Hipótesis sujeta a verificación.' },
      }),
      { params: Promise.resolve({ id: createdId }) },
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.case.notes.length).toBe(1);
    expect(body.case.revision).toBe(2);
  });

  it('rechaza la exportación sin evidencia asociada (409)', async () => {
    const res = await exportRoute.GET(
      new NextRequest(`http://localhost/api/cases/${createdId}/export?format=markdown`),
      { params: Promise.resolve({ id: createdId }) },
    );
    // Sin DATA_DIR de evidencia en este worker, o sin registros, debe ser 409.
    expect(res.status).toBe(409);
  });

  it('rechaza formatos de export no permitidos (400)', async () => {
    const res = await exportRoute.GET(
      new NextRequest(`http://localhost/api/cases/${createdId}/export?format=exe`),
      { params: Promise.resolve({ id: createdId }) },
    );
    expect(res.status).toBe(400);
  });
});
