import { describe, it, expect } from 'vitest';
import { parseXML, getTextContent } from '@/lib/fetcher';

describe('parseXML + getTextContent', () => {
  it('extrae texto de un item RSS', () => {
    const doc = parseXML(
      '<rss><channel><item><title>Hola</title><link>https://x</link><pubDate>Mon, 01 Jan 2024</pubDate></item></channel></rss>'
    );
    const item = doc.getElementsByTagName('item')[0];
    expect(getTextContent(item, 'title')).toBe('Hola');
    expect(getTextContent(item, 'link')).toBe('https://x');
  });

  it('devuelve cadena vacía para etiquetas ausentes', () => {
    const doc = parseXML('<item><title>Solo titulo</title></item>');
    const item = doc.getElementsByTagName('item')[0];
    expect(getTextContent(item, 'missing')).toBe('');
  });

  it('parsea Atom entries', () => {
    const doc = parseXML(
      '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>A</title><published>2024-01-01</published></entry></feed>'
    );
    const entry = doc.getElementsByTagName('entry')[0];
    expect(getTextContent(entry, 'title')).toBe('A');
  });
});
