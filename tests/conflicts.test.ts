import { describe, it, expect } from 'vitest';
import {
  CONFLICTS,
  CONFLICT_KEYS,
  DEFAULT_CONFLICT,
  isConflictKey,
  getConflict,
  getConflictFromRequest,
} from '@/lib/conflicts';

describe('registro de conflictos', () => {
  it('contiene los tres teatros esperados', () => {
    expect(CONFLICT_KEYS).toContain('iran-israel');
    expect(CONFLICT_KEYS).toContain('russia-ukraine');
    expect(CONFLICT_KEYS).toContain('taiwan-china');
    expect(CONFLICT_KEYS).toHaveLength(3);
  });

  it('cada config tiene client y server completos', () => {
    for (const key of CONFLICT_KEYS) {
      const c = CONFLICTS[key];
      expect(c.key).toBe(key);
      expect(c.label.length).toBeGreaterThan(0);
      expect(c.client.mapCenter).toHaveLength(2);
      expect(c.server.newsFeeds.length).toBeGreaterThan(0);
      expect(c.server.telegramChannels.length).toBeGreaterThan(0);
    }
  });
});

describe('isConflictKey', () => {
  it('acepta claves válidas', () => {
    expect(isConflictKey('iran-israel')).toBe(true);
    expect(isConflictKey('russia-ukraine')).toBe(true);
    expect(isConflictKey('taiwan-china')).toBe(true);
  });

  it('rechaza valores inválidos', () => {
    expect(isConflictKey('narnia')).toBe(false);
    expect(isConflictKey('')).toBe(false);
    expect(isConflictKey(null)).toBe(false);
    expect(isConflictKey(42)).toBe(false);
    expect(isConflictKey({})).toBe(false);
  });
});

describe('getConflict', () => {
  it('devuelve el config pedido', () => {
    expect(getConflict('russia-ukraine').key).toBe('russia-ukraine');
  });

  it('cae al default con claves inválidas', () => {
    expect(getConflict('hack').key).toBe(DEFAULT_CONFLICT);
    expect(getConflict(null).key).toBe(DEFAULT_CONFLICT);
    expect(getConflict(undefined).key).toBe(DEFAULT_CONFLICT);
  });
});

describe('getConflictFromRequest', () => {
  it('lee el parametro ?conflict=', () => {
    const req = { url: 'https://x/api/news?conflict=russia-ukraine' };
    expect(getConflictFromRequest(req).key).toBe('russia-ukraine');
  });

  it('cae al default sin parametro o con URL inválida', () => {
    expect(getConflictFromRequest({ url: 'https://x/api/news' }).key).toBe(DEFAULT_CONFLICT);
    expect(getConflictFromRequest({ url: 'not a url' }).key).toBe(DEFAULT_CONFLICT);
    expect(getConflictFromRequest({ url: 'https://x/?conflict=evil' }).key).toBe(DEFAULT_CONFLICT);
  });
});
