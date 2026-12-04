import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const saved = {
  OLLAMA_MODEL: process.env.OLLAMA_MODEL,
  AI_MODEL: process.env.AI_MODEL,
  AI_BASE_URL: process.env.AI_BASE_URL,
};

let analyzeWithLocalAI: typeof import('@/lib/ai/orchestrator').analyzeWithLocalAI;

beforeAll(async () => {
  delete process.env.OLLAMA_MODEL;
  delete process.env.AI_MODEL;
  delete process.env.AI_BASE_URL;
  ({ analyzeWithLocalAI } = await import('@/lib/ai/orchestrator'));
});

afterAll(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('IA local deshabilitada', () => {
  it('falla cerrado con unavailable cuando no hay modelo local', async () => {
    const result = await analyzeWithLocalAI({
      question: '¿Qué ocurrió según la evidencia?',
      evidenceIds: ['44444444-4444-4444-8444-444444444444'],
    });
    expect(result.status).toBe('unavailable');
    if (result.status === 'unavailable') {
      expect(result.reason).toBe('no_local_model');
      expect(result.provider.configured).toBe(false);
    }
  });
});
