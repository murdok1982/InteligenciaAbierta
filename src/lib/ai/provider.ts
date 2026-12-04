// Local-first LLM providers. No commercial API is required for any core
// function; if no local model is configured the intelligence endpoint reports
// itself unavailable instead of inventing an answer.

import { LLMProvider, LLMRequest, LLMResponse, LLMUnavailableError } from './types';

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

function isLoopback(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';
}

function parseBase(raw: string | undefined, fallback: string): URL {
  try {
    const url = new URL(raw?.trim() || fallback);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('invalid protocol');
    if (!isLoopback(url.hostname) && process.env.AI_ALLOW_REMOTE !== '1') {
      throw new Error('remote LLM host not allowed (set AI_ALLOW_REMOTE=1 to opt in)');
    }
    return url;
  } catch {
    return new URL(fallback);
  }
}

async function postJson(url: string, body: unknown, timeoutMs: number, headers: Record<string, string> = {}): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: 'no-store',
    });

    if (!res.ok) throw new LLMUnavailableError(`LLM HTTP ${res.status}`);
    const declared = Number(res.headers.get('content-length') ?? '0');
    if (declared > MAX_RESPONSE_BYTES) throw new LLMUnavailableError('LLM response too large');
    const text = await res.text();
    if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) {
      throw new LLMUnavailableError('LLM response too large');
    }
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

export class OllamaProvider implements LLMProvider {
  readonly id = 'ollama';
  readonly model: string;
  private readonly base: URL;

  constructor() {
    this.model = process.env.OLLAMA_MODEL?.trim() ?? '';
    this.base = parseBase(process.env.OLLAMA_BASE_URL, 'http://127.0.0.1:11434');
  }

  async available(): Promise<boolean> {
    if (!this.model) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1_500);
    try {
      const res = await fetch(new URL('/api/tags', this.base), {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { models?: { name?: string }[] };
      return Array.isArray(data.models) && data.models.some(m => m.name?.split(':')[0] === this.model.split(':')[0]);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async generate(request: LLMRequest): Promise<LLMResponse> {
    const started = Date.now();
    const data = (await postJson(new URL('/api/generate', this.base).toString(), {
      model: this.model,
      system: request.system,
      prompt: request.prompt,
      stream: false,
      ...(request.format ? { format: request.format } : {}),
      options: {
        temperature: request.temperature ?? 0,
        num_predict: request.maxTokens ?? 1_200,
      },
    }, request.timeoutMs ?? 90_000)) as { response?: string };

    if (typeof data.response !== 'string' || !data.response.trim()) {
      throw new LLMUnavailableError('Empty LLM response');
    }

    return {
      text: data.response,
      providerId: this.id,
      modelId: this.model,
      durationMs: Date.now() - started,
    };
  }
}

export class OpenAICompatibleProvider implements LLMProvider {
  readonly id = 'openai-compatible';
  readonly model: string;
  private readonly base: URL;
  private readonly apiKey: string;

  constructor() {
    this.model = process.env.AI_MODEL?.trim() ?? '';
    this.base = parseBase(process.env.AI_BASE_URL, 'http://127.0.0.1:8080/v1');
    this.apiKey = process.env.AI_API_KEY?.trim() ?? '';
  }

  async available(): Promise<boolean> {
    if (!this.model) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1_500);
    try {
      const res = await fetch(new URL('/models', this.base), {
        headers: this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {},
        signal: controller.signal,
        cache: 'no-store',
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async generate(request: LLMRequest): Promise<LLMResponse> {
    const started = Date.now();
    const data = (await postJson(new URL('/chat/completions', this.base).toString(), {
      model: this.model,
      temperature: request.temperature ?? 0,
      max_tokens: request.maxTokens ?? 1_200,
      response_format: request.format === 'json' ? { type: 'json_object' } : undefined,
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: request.prompt },
      ],
    }, request.timeoutMs ?? 90_000, this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {})) as {
      choices?: { message?: { content?: string } }[];
    };

    const text = data.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) throw new LLMUnavailableError('Empty LLM response');

    return { text, providerId: this.id, modelId: this.model, durationMs: Date.now() - started };
  }
}

let selected: LLMProvider | null = null;

export function getProvider(): LLMProvider {
  if (selected) return selected;
  selected = process.env.AI_BASE_URL || process.env.AI_MODEL
    ? new OpenAICompatibleProvider()
    : new OllamaProvider();
  return selected;
}

export function providerStatus() {
  const provider = getProvider();
  return {
    id: provider.id,
    model: provider.model || null,
    configured: Boolean(provider.model),
    localFirst: true,
  };
}
