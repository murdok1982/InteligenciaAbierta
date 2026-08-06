// Clasificadores puros extraídos de las rutas API para poder testearlos.

export function categorizeAlert(threat: string): string {
  const t = threat.toLowerCase();
  if (t.includes('missile') || t.includes('טיל') || t.includes('ballistic')) return 'MISSILE';
  if (t.includes('rocket') || t.includes('רקט')) return 'ROCKET';
  if (t.includes('drone') || t.includes('uav') || t.includes('כטב') || t.includes('hostile aircraft')) return 'DRONE';
  if (t.includes('mortar')) return 'MORTAR';
  if (t.includes('infiltration') || t.includes('חדיר')) return 'INFILTRATION';
  if (t.includes('earthquake') || t.includes('רעידת')) return 'EARTHQUAKE';
  if (t.includes('tsunami')) return 'TSUNAMI';
  if (t.includes('chemical') || t.includes('hazmat')) return 'HAZMAT';
  return 'ALERT';
}

// Clasifica un track de Neptun en etiqueta + color. El threat_type es grueso
// ("shahed"/"raketa"), así que también se inspecciona el texto ucraniano.
export function threatMeta(type: string, text: string): { label: string; color: string } {
  const s = `${type || ''} ${text || ''}`.toLowerCase();
  if (/shahed|бпла|дрон|\buav\b|герань|geran/.test(s)) return { label: 'Shahed Drone', color: '#ff3366' };
  if (/розвід|развед|rozved|recon/.test(s)) return { label: 'Recon UAV', color: '#ff9900' };
  if (/баліст|балист|balist|iskander|іскандер|кинжал|кинджал|kinzhal/.test(s)) return { label: 'Ballistic Missile', color: '#ff33cc' };
  if (/авіабомб|авиабомб|керована авіа|guided.*bomb|\bkab\b|\bкаб\b/.test(s)) return { label: 'Guided Bomb (KAB)', color: '#ffaa00' };
  if (/крилат|крылат|cruise|калібр|калибр|kalibr|раке|raket|missile|ракет|kh-?\d|х-?\d/.test(s)) return { label: 'Cruise Missile', color: '#ff0044' };
  if (/зліт|взлет|пуск|launch|takeoff|міг|\bmig\b|ту-?95|tu-?95/.test(s)) return { label: 'Launch / Takeoff', color: '#ffcc00' };
  return { label: 'Air Threat', color: '#ff6600' };
}

const MILITARY_CALLSIGN_PREFIXES = [
  'RCH', 'REACH', 'DUKE', 'EVAC', 'GOLD', 'HAWK', 'IRON', 'JAKE', 'KING',
  'KNIFE', 'MAG', 'NAVY', 'ORCA', 'RAGE', 'ROCKY', 'SAM', 'SPAR', 'STEEL',
  'TABOR', 'TEAL', 'THUD', 'TITAN', 'VIPER', 'WRATH', 'DOOM', 'EPIC',
  'FORTE', 'HOMER', 'NCHO', 'SCORE', 'PACK', 'BOLT', 'DAGGER', 'ODIN',
  'ATLAS', 'CLUB', 'CHIEF', 'COBRA', 'COMET', 'DEMON', 'GHOST', 'LANCE',
  'REBEL', 'SKULL', 'STORM', 'SWORD', 'WOLF', 'TOPCT', 'NITE', 'HERC',
  'CASA', 'CSAR', 'IAF', 'RRR', 'ASCOT', 'TARTAN', 'FAF', 'CTM', 'FRAF',
  'NATO', 'MMF', 'GAF', 'IAM', 'TUAF', 'BAF', 'NAF', 'DNAF', 'NOAF',
  'PLF', 'CAAF', 'RSAF', 'QAF', 'KAF', 'ROF', 'AME', 'INDIA',
  'BOXER', 'FIVER', 'HAVE', 'LEAD', 'PUMA', 'RHINO', 'SPARK', 'TANGO',
  'UNITY', 'VALOR', 'WITCH', 'ZERO',
];

const MILITARY_AIRCRAFT_TYPES = [
  'C17', 'C5', 'C130', 'C2', 'C40', 'KC135', 'KC46', 'KC10', 'KC30',
  'E3', 'E6', 'E8', 'RC135', 'EC130', 'EP3', 'P8', 'P3',
  'RQ4', 'MQ9', 'MQ1', 'RQ170',
  'F15', 'F16', 'F18', 'F22', 'F35', 'F14',
  'A10', 'B52', 'B1', 'B2', 'B21',
  'V22', 'H60', 'CH47', 'AH64', 'MH53', 'UH1',
  'A400', 'C295', 'CN35',
  'E2C', 'E2D',
  'EUFI',
  'F2KA',
  'TOR',
  'HAWK',
  'GLF5', 'GLF6',
  'B737',
  'B738', 'B739',
  'A332',
  'A310',
  'A124',
  'IL76', 'IL78',
  'AN12', 'AN22', 'AN26', 'AN32', 'AN72',
];

export function isMilitaryCallsign(callsign: string): boolean {
  if (!callsign) return false;
  for (const prefix of MILITARY_CALLSIGN_PREFIXES) {
    if (callsign.startsWith(prefix)) return true;
  }
  if (/^\d{5,6}$/.test(callsign)) return true;
  return false;
}

export function isMilitaryType(type: string): boolean {
  if (!type) return false;
  const upper = type.toUpperCase();
  return MILITARY_AIRCRAFT_TYPES.some(mt => upper.includes(mt));
}

export function classifyAircraft(callsign: string, acType: string, desc: string, altitude: number, speed: number): string {
  const cs = callsign.toUpperCase();
  const t = acType.toUpperCase();
  const d = desc.toLowerCase();

  if (t.includes('RQ4') || t.includes('MQ9') || t.includes('MQ1')) return 'ISR Drone (UAV)';
  if (t.includes('RC135') || t.includes('EP3') || t.includes('EC130')) return 'SIGINT/ELINT';
  if (t.includes('E3') || t.includes('E767')) return 'AWACS';
  if (t.includes('E8')) return 'JSTARS';
  if (t.includes('E6')) return 'TACAMO (Nuclear C2)';
  if (t.includes('E2')) return 'Hawkeye (AEW)';
  if (t.includes('P8') || t.includes('P3')) return 'Maritime Patrol';
  if (t.includes('KC135') || t.includes('KC46') || t.includes('KC10') || t.includes('KC30') || t.includes('A332') || t.includes('A310')) return 'Aerial Tanker';
  if (t.includes('C17')) return 'Strategic Airlift (C-17)';
  if (t.includes('C5')) return 'Strategic Airlift (C-5)';
  if (t.includes('C130') || t.includes('C295') || t.includes('CN35') || t.includes('A400')) return 'Tactical Transport';
  if (t.includes('C40') || (t.includes('B737') && cs.startsWith('NAVY'))) return 'Navy Transport (C-40)';
  if (t.includes('V22')) return 'Tiltrotor (V-22)';
  if (t.includes('H60') || t.includes('MH53') || t.includes('CH47') || t.includes('AH64')) return 'Helicopter';
  if (t.includes('F35')) return 'Fighter (F-35)';
  if (t.includes('F22')) return 'Fighter (F-22)';
  if (t.includes('F16')) return 'Fighter (F-16)';
  if (t.includes('F15')) return 'Fighter (F-15)';
  if (t.includes('F18')) return 'Fighter (F/A-18)';
  if (t.includes('EUFI') || t.includes('F2KA') || t.includes('TOR')) return 'Fighter (NATO)';
  if (t.includes('A10')) return 'Attack (A-10)';
  if (t.includes('B52') || t.includes('B1') || t.includes('B2') || t.includes('B21')) return 'Bomber';
  if (t.includes('A124') || t.includes('IL76') || t.includes('AN')) return 'Heavy Transport';
  if (t.includes('GLF')) return 'VIP/C2 Transport';

  if (cs.startsWith('FORTE')) return 'RQ-4 Global Hawk (ISR)';
  if (cs.startsWith('RCH') || cs.startsWith('REACH') || cs.startsWith('ATLAS')) return 'Strategic Airlift';
  if (cs.startsWith('TOPCT')) return 'Aerial Tanker';
  if (cs.startsWith('KING') || cs.startsWith('CSAR')) return 'CSAR/Rescue';
  if (cs.startsWith('NAVY') || cs.startsWith('ORCA')) return 'Navy Aviation';
  if (cs.startsWith('KNIFE') || cs.startsWith('DOOM')) return 'Special Operations';
  if (cs.startsWith('SAM') || cs.startsWith('SPAR') || cs.startsWith('INDIA')) return 'VIP/Government';
  if (cs.startsWith('EVAC')) return 'Medical Evacuation';
  if (cs.startsWith('ASCOT') || cs.startsWith('RRR')) return 'RAF Transport';

  if (d.includes('tanker') || d.includes('refuel')) return 'Aerial Tanker';
  if (d.includes('surveillance') || d.includes('reconnaissance')) return 'ISR';
  if (d.includes('fighter') || d.includes('combat')) return 'Fighter';
  if (d.includes('transport') || d.includes('cargo')) return 'Military Transport';
  if (d.includes('patrol')) return 'Maritime Patrol';
  if (d.includes('helicopter') || d.includes('rotary')) return 'Helicopter';

  if (altitude > 50000) return 'High-Alt ISR/Drone';
  if (speed > 500 && altitude > 30000) return 'Fast Mover';

  return 'Military Aircraft';
}

export function getOriginFromHex(hex: string): string {
  const n = parseInt(hex, 16);
  if (n >= 0xA00000 && n <= 0xAFFFFF) return 'United States';
  if (n >= 0x430000 && n <= 0x43FFFF) return 'United Kingdom';
  if (n >= 0x380000 && n <= 0x3BFFFF) return 'France';
  if (n >= 0x3C0000 && n <= 0x3FFFFF) return 'Germany';
  if (n >= 0x300000 && n <= 0x33FFFF) return 'Italy';
  if (n >= 0x340000 && n <= 0x37FFFF) return 'Spain';
  if (n >= 0x738000 && n <= 0x73FFFF) return 'Israel';
  if (n >= 0x730000 && n <= 0x737FFF) return 'Iran';
  if (n >= 0x740000 && n <= 0x741FFF) return 'Turkey';
  if (n >= 0x710000 && n <= 0x71FFFF) return 'Saudi Arabia';
  if (n >= 0x896000 && n <= 0x896FFF) return 'UAE';
  if (n >= 0x140000 && n <= 0x1FFFFF) return 'Russia';
  if (n >= 0x508000 && n <= 0x50FFFF) return 'Ukraine';
  if (n >= 0x510000 && n <= 0x5103FF) return 'Belarus';
  if (n >= 0x400000 && n <= 0x43FFFF) return 'NATO/Europe';
  return '';
}

// Severidad de titulares para el monitor regional
const CRITICAL_TERMS = [
  'killed', 'dead', 'deaths', 'casualties', 'massacre',
  'struck', 'hits', 'bombs', 'bombing', 'bombard',
  'invasion', 'invade', 'ground operation',
  'siren', 'air raid', 'take shelter', 'incoming',
  'nuclear', 'chemical',
];

const HIGH_TERMS = [
  'strike', 'airstrike', 'air strike', 'missile',
  'attack', 'attacked', 'intercept', 'shoot down',
  'explosion', 'blast', 'destroyed', 'damage',
  'drone', 'rocket', 'shell', 'artillery',
  'deploy', 'mobilize', 'escalat',
];

const MEDIUM_TERMS = [
  'military', 'troops', 'forces', 'war',
  'conflict', 'tension', 'threaten', 'warn',
  'airspace', 'no-fly', 'evacuate',
  'defense', 'defence',
  'ceasefire', 'negotiate',
];

export function scoreSeverity(title: string): 'critical' | 'high' | 'medium' | 'low' {
  const t = title.toLowerCase();
  if (CRITICAL_TERMS.some(kw => t.includes(kw))) return 'critical';
  if (HIGH_TERMS.some(kw => t.includes(kw))) return 'high';
  if (MEDIUM_TERMS.some(kw => t.includes(kw))) return 'medium';
  return 'low';
}
