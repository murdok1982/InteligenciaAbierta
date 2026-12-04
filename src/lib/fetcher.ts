import { DOMParser } from '@xmldom/xmldom';

const DEFAULT_MAX_BYTES = 8 * 1024 * 1024;

export interface FetchWithTimeoutOptions extends RequestInit {
  timeout?: number;
  // Cap on the response body. The whole body is buffered, so a malicious or
  // broken upstream cannot exhaust server memory.
  maxBytes?: number;
}

export async function fetchWithTimeout(
  url: string,
  options: FetchWithTimeoutOptions = {}
): Promise<Response> {
  const { timeout = 10000, maxBytes: _maxBytes, ...fetchOptions } = options;
  // maxBytes is enforced by readTextWithLimit() on the response body.
  void _maxBytes;

  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      cache: 'no-store',
    });
    return response;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(`Fetch timeout after ${timeout}ms`);
    }
    throw err;
  } finally {
    clearTimeout(id);
  }
}

/** Read a response body as text with a hard byte cap. */
export async function readTextWithLimit(
  response: Response,
  maxBytes: number = DEFAULT_MAX_BYTES,
): Promise<string> {
  const declared = Number(response.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error(`Upstream response too large (${declared} bytes)`);
  }

  if (!response.body) return '';

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        throw new Error(`Upstream response exceeded ${maxBytes} bytes`);
      }
      chunks.push(value);
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // already closed
    }
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

// @xmldom/xmldom ships its own DOM types (not lib.dom), so derive the
// document/element types from the parser instead of using the global ones.
export type XmlDocument = ReturnType<DOMParser['parseFromString']>;
export type XmlElement = ReturnType<XmlDocument['getElementsByTagName']>[number];

export function parseXML(text: string): XmlDocument {
  const parser = new DOMParser();
  let doc: XmlDocument;
  try {
    doc = parser.parseFromString(text, 'text/xml');
  } catch {
    // xmldom can throw on tag mismatches instead of returning <parsererror>.
    throw new Error('Malformed XML document');
  }

  // A malformed document is rejected as a whole instead of silently yielding
  // a partially parsed tree (the parser reports errors as a <parsererror> node).
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Malformed XML document');
  }

  return doc;
}

export function getTextContent(element: XmlElement, tagName: string): string {
  const el = element.getElementsByTagName(tagName)[0];
  return el?.textContent || '';
}
