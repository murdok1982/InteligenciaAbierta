import { describe, it, expect } from 'vitest';
import { TtlCache } from '@/lib/cache';

describe('TtlCache', () => {
  it('guarda y recupera valores', () => {
    const c = new TtlCache<string>(10, 60_000);
    c.set('a', '1');
    expect(c.get('a')).toBe('1');
    expect(c.has('a')).toBe(true);
    expect(c.size).toBe(1);
  });

  it('expira entradas pasado el TTL', async () => {
    const c = new TtlCache<string>(10, 20);
    c.set('a', '1');
    await new Promise(r => setTimeout(r, 30));
    expect(c.get('a')).toBeUndefined();
    expect(c.has('a')).toBe(false);
  });

  it('respeta TTL por entrada', async () => {
    const c = new TtlCache<string>(10, 60_000);
    c.set('corta', 'x', 20);
    c.set('larga', 'y');
    await new Promise(r => setTimeout(r, 30));
    expect(c.get('corta')).toBeUndefined();
    expect(c.get('larga')).toBe('y');
  });

  it('expulsa la entrada más antigua al superar el máximo', () => {
    const c = new TtlCache<number>(3, 60_000);
    c.set('a', 1);
    c.set('b', 2);
    c.set('c', 3);
    c.set('d', 4);
    expect(c.size).toBe(3);
    expect(c.get('a')).toBeUndefined();
    expect(c.get('d')).toBe(4);
  });

  it('un get refresca la posición LRU', () => {
    const c = new TtlCache<number>(2, 60_000);
    c.set('a', 1);
    c.set('b', 2);
    c.get('a'); // a pasa a ser la más reciente
    c.set('c', 3); // expulsa b, no a
    expect(c.get('a')).toBe(1);
    expect(c.get('b')).toBeUndefined();
  });

  it('set sobre la misma clave no duplica entradas', () => {
    const c = new TtlCache<number>(5, 60_000);
    c.set('a', 1);
    c.set('a', 2);
    expect(c.size).toBe(1);
    expect(c.get('a')).toBe(2);
  });
});
