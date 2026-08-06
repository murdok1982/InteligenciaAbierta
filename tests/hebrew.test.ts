import { describe, it, expect } from 'vitest';
import {
  translateHebrew,
  translateCities,
  isHebrew,
  THREAT_TRANSLATIONS,
  CITY_TRANSLATIONS,
} from '@/lib/hebrew';

describe('isHebrew', () => {
  it('detecta caracteres hebreos', () => {
    expect(isHebrew('צבע אדום')).toBe(true);
    expect(isHebrew('Tel Aviv תל אביב')).toBe(true);
  });

  it('rechaza texto sin hebreo', () => {
    expect(isHebrew('Rocket attack')).toBe(false);
    expect(isHebrew('Київ')).toBe(false);
    expect(isHebrew('')).toBe(false);
  });
});

describe('translateHebrew', () => {
  it('traduce coincidencias exactas de amenazas', () => {
    expect(translateHebrew('צבע אדום')).toBe('Red Alert');
    expect(translateHebrew('חדירת כלי טיס עוין')).toBe('Hostile Aircraft Intrusion');
  });

  it('hace reemplazo parcial dentro de frases', () => {
    const out = translateHebrew('ירי רקטות hacia el norte');
    expect(out).toContain('Rocket Fire');
    expect(out).not.toContain('ירי רקטות');
  });

  it('devuelve el original si no hay traducción', () => {
    expect(translateHebrew('texto sin relacion')).toBe('texto sin relacion');
    expect(translateHebrew('')).toBe('');
  });

  it('las tablas no tienen claves vacías', () => {
    for (const key of Object.keys(THREAT_TRANSLATIONS)) expect(key.length).toBeGreaterThan(0);
    for (const key of Object.keys(CITY_TRANSLATIONS)) expect(key.length).toBeGreaterThan(0);
  });
});

describe('translateCities', () => {
  it('traduce ciudades conocidas y conserva las desconocidas', () => {
    const known = Object.keys(CITY_TRANSLATIONS)[0];
    const result = translateCities([known, 'Ciudad Inventada 12345']);
    expect(result[0]).toBe(CITY_TRANSLATIONS[known]);
    expect(result[1]).toBe('Ciudad Inventada 12345');
  });

  it('recorta espacios antes de buscar', () => {
    const known = Object.keys(CITY_TRANSLATIONS)[0];
    expect(translateCities([`  ${known}  `])[0]).toBe(CITY_TRANSLATIONS[known]);
  });
});
