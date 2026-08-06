import { describe, it, expect } from 'vitest';
import {
  categorizeAlert,
  threatMeta,
  isMilitaryCallsign,
  isMilitaryType,
  classifyAircraft,
  getOriginFromHex,
  scoreSeverity,
} from '@/lib/classify';

describe('categorizeAlert', () => {
  it('clasifica amenazas en inglés y hebreo', () => {
    expect(categorizeAlert('Ballistic missile launch')).toBe('MISSILE');
    expect(categorizeAlert('rocket fire')).toBe('ROCKET');
    expect(categorizeAlert('hostile aircraft intrusion')).toBe('DRONE');
    expect(categorizeAlert('ירי רקטות וטילים')).toBe('MISSILE'); // cohetes+misiles: gana misil
    expect(categorizeAlert('רקטות')).toBe('ROCKET');
    expect(categorizeAlert('רעידת אדמה')).toBe('EARTHQUAKE');
  });

  it('cae a ALERT con texto desconocido', () => {
    expect(categorizeAlert('something else')).toBe('ALERT');
  });
});

describe('threatMeta', () => {
  it('identifica Shahed por tipo y por texto ucraniano', () => {
    expect(threatMeta('shahed', '').label).toBe('Shahed Drone');
    expect(threatMeta('', 'Група БпЛА зі сходу').label).toBe('Shahed Drone');
  });

  it('identifica balísticos, KAB y crucero', () => {
    expect(threatMeta('raketa', 'балістична ракета').label).toBe('Ballistic Missile');
    expect(threatMeta('', 'Керована авіабомба').label).toBe('Guided Bomb (KAB)');
    expect(threatMeta('raketa', 'крилата ракета').label).toBe('Cruise Missile');
  });

  it('prioriza shahed sobre genérico y cae a Air Threat', () => {
    expect(threatMeta('shahed', 'raketa').label).toBe('Shahed Drone');
    expect(threatMeta('', '').label).toBe('Air Threat');
  });
});

describe('isMilitaryCallsign', () => {
  it('acepta prefijos militares y numéricos', () => {
    expect(isMilitaryCallsign('RCH123')).toBe(true);
    expect(isMilitaryCallsign('FORTE10')).toBe(true);
    expect(isMilitaryCallsign('123456')).toBe(true);
  });

  it('rechaza callsigns civiles', () => {
    expect(isMilitaryCallsign('UAL123')).toBe(false);
    expect(isMilitaryCallsign('')).toBe(false);
  });
});

describe('isMilitaryType', () => {
  it('reconoce tipos militares', () => {
    expect(isMilitaryType('F16')).toBe(true);
    expect(isMilitaryType('kC135R')).toBe(true);
  });

  it('rechaza tipos civiles y vacío', () => {
    expect(isMilitaryType('A20N')).toBe(false);
    expect(isMilitaryType('')).toBe(false);
  });
});

describe('classifyAircraft', () => {
  it('clasifica por tipo antes que por callsign', () => {
    expect(classifyAircraft('UAL1', 'F35', '', 30000, 400)).toBe('Fighter (F-35)');
    expect(classifyAircraft('X', 'RC135', '', 40000, 450)).toBe('SIGINT/ELINT');
    expect(classifyAircraft('X', 'KC46', '', 25000, 420)).toBe('Aerial Tanker');
  });

  it('usa callsign cuando el tipo no dice nada', () => {
    expect(classifyAircraft('FORTE12', '', '', 55000, 350)).toBe('RQ-4 Global Hawk (ISR)');
    expect(classifyAircraft('RCH555', '', '', 30000, 450)).toBe('Strategic Airlift');
  });

  it('usa descripción y características de vuelo como respaldo', () => {
    expect(classifyAircraft('ZZZ', '', 'Military transport aircraft', 20000, 300)).toBe('Military Transport');
    expect(classifyAircraft('ZZZ', '', '', 60000, 200)).toBe('High-Alt ISR/Drone');
    expect(classifyAircraft('ZZZ', '', '', 20000, 300)).toBe('Military Aircraft');
  });
});

describe('getOriginFromHex', () => {
  it('mapea rangos ICAO conocidos', () => {
    expect(getOriginFromHex('AE1234')).toBe('United States');
    expect(getOriginFromHex('738ABC')).toBe('Israel');
    expect(getOriginFromHex('140123')).toBe('Russia');
    expect(getOriginFromHex('508123')).toBe('Ukraine');
  });

  it('devuelve vacío para rangos desconocidos', () => {
    expect(getOriginFromHex('FFFFFF')).toBe('');
  });
});

describe('scoreSeverity', () => {
  it('asigna severidad por palabras clave', () => {
    expect(scoreSeverity('30 killed in bombing')).toBe('critical');
    expect(scoreSeverity('Missile strike hits base')).toBe('critical'); // 'hits' gana a 'strike'
    expect(scoreSeverity('Drone attack intercepted')).toBe('high');
    expect(scoreSeverity('Military forces on alert amid regional tension')).toBe('medium');
    expect(scoreSeverity('Local elections held')).toBe('low');
  });
});
