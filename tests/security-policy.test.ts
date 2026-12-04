import { describe, expect, it } from 'vitest';
import { checkUpstreamUrl, assertUpstreamUrl } from '@/lib/security/upstream-policy';
import { CONFLICTS } from '@/lib/conflicts';

describe('upstream URL policy (anti-SSRF)', () => {
  it('permite hosts públicos explícitamente registrados', () => {
    expect(checkUpstreamUrl('https://news.google.com/rss/search?q=test').ok).toBe(true);
    expect(checkUpstreamUrl('https://api.adsb.lol/v2/mil').ok).toBe(true);
    expect(checkUpstreamUrl('https://firms.modaps.eosdis.nasa.gov/data/x.csv').ok).toBe(true);
  });

  it('bloquea HTTP plano', () => {
    expect(checkUpstreamUrl('http://news.google.com/rss').ok).toBe(false);
    expect(checkUpstreamUrl('http://news.google.com/rss').reason).toBe('protocol_not_allowed');
  });

  it('bloquea loopback, redes privadas y metadatos cloud', () => {
    for (const url of [
      'https://127.0.0.1/x',
      'https://localhost/x',
      'https://169.254.169.254/latest/meta-data',
      'https://10.0.0.5/x',
      'https://192.168.1.1/x',
      'https://172.16.0.1/x',
      'https://[::1]/x',
    ]) {
      expect(checkUpstreamUrl(url).ok, url).toBe(false);
    }
  });

  it('bloquea hosts no registrados, credenciales y puertos raros', () => {
    expect(checkUpstreamUrl('https://evil.example/x').ok).toBe(false);
    expect(checkUpstreamUrl('https://user:pass@news.google.com/x').ok).toBe(false);
    expect(checkUpstreamUrl('https://news.google.com:8443/x').ok).toBe(false);
  });

  it('assertUpstreamUrl lanza con motivo saneado', () => {
    expect(() => assertUpstreamUrl('https://evil.example/x')).toThrow(/host_not_allowed/);
  });

  it('todas las fuentes RSS configuradas pasan la allowlist', () => {
    for (const conflict of Object.values(CONFLICTS)) {
      for (const feed of conflict.server.newsFeeds) {
        const result = checkUpstreamUrl(feed.url);
        expect(result.ok, `${feed.name}: ${feed.url} → ${result.reason}`).toBe(true);
      }
    }
  });
});
