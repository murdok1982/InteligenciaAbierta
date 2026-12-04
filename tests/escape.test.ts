import { describe, expect, it } from 'vitest';
import { esc } from '@/lib/escapeHtml';
import { extractTelegramText } from '@/lib/telegramText';
import { readTextWithLimit, parseXML } from '@/lib/fetcher';

describe('escapeHtml', () => {
  it('neutraliza un payload img/onerror de Telegram', () => {
    const hostile =
      '<div class="tgme_widget_message_text js-message_text" dir="auto">' +
      'Breaking &lt;img src=x onerror=alert(1)&gt; news</div>';
    const html = `<div>${esc(extractTelegramText(hostile))}</div>`;
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it('escapa comillas para que no rompan atributos', () => {
    expect(esc(`"'><`)).toBe('&quot;&#39;&gt;&lt;');
    expect(esc(undefined)).toBe('');
    expect(esc(42)).toBe('42');
  });

  it('no decodifica doblemente &amp;lt;', () => {
    const embed = '<div class="tgme_widget_message_text js-message_text">&amp;lt;b&amp;gt;</div>';
    expect(extractTelegramText(embed)).toBe('&lt;b&gt;');
  });
});

describe('XML hardening', () => {
  it('rechaza XML malformado en lugar de devolver un árbol parcial', () => {
    expect(() => parseXML('<rss><channel><item></rss>')).toThrow(/Malformed XML/);
  });

  it('acepta XML válido', () => {
    const doc = parseXML('<rss><channel><item><title>ok</title></item></channel></rss>');
    expect(doc.getElementsByTagName('item').length).toBe(1);
  });
});

describe('readTextWithLimit', () => {
  it('corta respuestas que superan el límite declarado', async () => {
    const res = new Response('x'.repeat(100), { headers: { 'content-length': '100' } });
    await expect(readTextWithLimit(res, 10)).rejects.toThrow(/too large/);
  });

  it('lee respuestas dentro del límite', async () => {
    await expect(readTextWithLimit(new Response('hola'), 10)).resolves.toBe('hola');
  });
});
