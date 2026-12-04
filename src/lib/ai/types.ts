// Provider-agnostic LLM interface. The platform only relies on local models:
// Ollama by default and any OpenAI-compatible local server as an alternative.

export interface LLMRequest {
  system: string;
  prompt: string;
  format?: 'json';
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface LLMResponse {
  text: string;
  providerId: string;
  modelId: string;
  durationMs: number;
}

export interface LLMProvider {
  readonly id: string;
  readonly model: string;
  available(): Promise<boolean>;
  generate(request: LLMRequest): Promise<LLMResponse>;
}

export class LLMUnavailableError extends Error {
  constructor(message = 'Local LLM provider unavailable') {
    super(message);
    this.name = 'LLMUnavailableError';
  }
}
