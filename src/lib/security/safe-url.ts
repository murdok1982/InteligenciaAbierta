// URL scheme guard for any value that may end up in an anchor href or a
// canonical record. Only absolute HTTP(S) URLs are allowed.

export function safeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(String(raw));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.toString().slice(0, 2_000);
  } catch {
    return null;
  }
}
