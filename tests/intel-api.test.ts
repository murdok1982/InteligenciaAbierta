import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as recordsGET } from '@/app/api/intel/records/route';
import { GET as provenanceGET } from '@/app/api/intel/provenance/[id]/route';
import { GET as graphGET } from '@/app/api/intel/graph/route';

describe('validación de APIs de inteligencia', () => {
  it('records acepta filtros válidos', async () => {
    const res = await recordsGET(new NextRequest('http://localhost/api/intel/records?limit=10&hours=24'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.records)).toBe(true);
    expect(body.count).toBe(0);
  });

  it('records rechaza kind inválido, q larga y sourceId malformado', async () => {
    expect((await recordsGET(new NextRequest('http://localhost/api/intel/records?kind=malware'))).status).toBe(400);
    expect((await recordsGET(new NextRequest(`http://localhost/api/intel/records?q=${'x'.repeat(201)}`))).status).toBe(400);
    expect((await recordsGET(new NextRequest('http://localhost/api/intel/records?sourceId=../etc/passwd'))).status).toBe(400);
  });

  it('graph rechaza q excesivamente larga', async () => {
    const res = await graphGET(new NextRequest(`http://localhost/api/intel/graph?q=${'x'.repeat(201)}`));
    expect(res.status).toBe(400);
  });

  it('provenance valida UUID y devuelve 404 para un registro inexistente', async () => {
    const invalid = await provenanceGET(new NextRequest('http://localhost/api/intel/provenance/nope'), {
      params: Promise.resolve({ id: 'nope' }),
    });
    expect(invalid.status).toBe(400);

    const id = '66666666-6666-4666-8666-666666666666';
    const missing = await provenanceGET(new NextRequest(`http://localhost/api/intel/provenance/${id}`), {
      params: Promise.resolve({ id }),
    });
    expect(missing.status).toBe(404);
  });
});

import { reconnectDelayMs } from '@/lib/ais';

describe('AIS backoff', () => {
  it('crece exponencialmente y respeta el techo de 60 s con jitter acotado', () => {
    expect(reconnectDelayMs(0, () => 0)).toBeCloseTo(4000, 0);
    expect(reconnectDelayMs(1, () => 0)).toBeCloseTo(8000, 0);
    expect(reconnectDelayMs(20, () => 1)).toBeLessThanOrEqual(72_001);
    expect(reconnectDelayMs(20, () => 0)).toBeGreaterThanOrEqual(48_000);
  });
});
