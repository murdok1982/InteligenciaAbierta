// Cliente AIS en vivo vía aisstream.io (WebSocket, gratuito con registro).
// Se activa con AISSTREAM_API_KEY; sin clave el panel naval sigue usando las
// posiciones estáticas curadas. Singleton perezoso en el proceso del servidor.

import WebSocket from 'ws';
import { CONFLICTS, type BBox } from './conflicts';

export interface LiveVessel {
  mmsi: string;
  name: string;
  lat: number;
  lon: number;
  speed: number;    // nudos
  course: number;   // grados
  shipType: number;
  updated: number;  // epoch ms
}

const vessels = new Map<string, LiveVessel>();
const MAX_VESSELS = 5000;
const STALE_MS = 30 * 60_000; // descartar posiciones de más de 30 min
const PRUNE_EVERY_MS = 5 * 60_000;

let started = false;
let lastPrune = 0;

function allBBoxes(): BBox[] {
  return Object.values(CONFLICTS).map(c => c.server.flightsBBox);
}

function prune() {
  const now = Date.now();
  if (now - lastPrune < PRUNE_EVERY_MS) return;
  lastPrune = now;
  for (const [mmsi, v] of vessels) {
    if (now - v.updated > STALE_MS) vessels.delete(mmsi);
  }
}

interface AisPositionReport {
  MessageType?: string;
  Message?: {
    PositionReport?: {
      UserID?: number;
      Latitude?: number;
      Longitude?: number;
      Sog?: number;
      Cog?: number;
      Type?: number;
      Name?: string;
    };
    ShipStaticData?: {
      UserID?: number;
      Name?: string;
      Type?: number;
    };
  };
  MetaData?: {
    MMSI?: number;
    ShipName?: string;
    latitude?: number;
    longitude?: number;
    time_utc?: string;
  };
}

const names = new Map<string, string>();
const types = new Map<string, number>();

function handleMessage(raw: string) {
  let msg: AisPositionReport;
  try {
    msg = JSON.parse(raw) as AisPositionReport;
  } catch {
    return;
  }

  const meta = msg.MetaData;
  const mmsi = String(meta?.MMSI ?? msg.Message?.PositionReport?.UserID ?? '');
  if (!mmsi) return;

  const staticData = msg.Message?.ShipStaticData;
  if (staticData) {
    if (staticData.Name) names.set(mmsi, staticData.Name.trim());
    if (typeof staticData.Type === 'number') types.set(mmsi, staticData.Type);
  }

  const pos = msg.Message?.PositionReport;
  const lat = pos?.Latitude ?? meta?.latitude;
  const lon = pos?.Longitude ?? meta?.longitude;
  if (typeof lat !== 'number' || typeof lon !== 'number') return;
  if (lat === 91 || lon === 181) return; // valores AIS "no disponible"

  if (vessels.size >= MAX_VESSELS) prune();
  vessels.set(mmsi, {
    mmsi,
    name: (names.get(mmsi) ?? meta?.ShipName ?? '').trim(),
    lat,
    lon,
    speed: pos?.Sog ?? 0,
    course: pos?.Cog ?? 0,
    shipType: types.get(mmsi) ?? pos?.Type ?? 0,
    updated: Date.now(),
  });
  prune();
}

function connect(apiKey: string) {
  const ws = new WebSocket('wss://stream.aisstream.io/v0/stream');

  ws.on('open', () => {
    // Suscribirse a los bounding boxes de todos los teatros configurados
    const boxes = allBBoxes().map(b => [[b.latMin, b.lonMin], [b.latMax, b.lonMax]]);
    ws.send(JSON.stringify({
      APIKey: apiKey,
      BoundingBoxes: boxes,
      FilterMessageTypes: ['PositionReport', 'ShipStaticData'],
    }));
  });

  ws.on('message', (data: WebSocket.RawData) => handleMessage(data.toString()));

  ws.on('close', () => {
    // Reconexión con espera
    setTimeout(() => connect(apiKey), 15_000);
  });

  ws.on('error', (err) => {
    console.error('aisstream error:', err.message);
    try { ws.close(); } catch { /* noop */ }
  });
}

// Arranque perezoso: solo si hay clave configurada
export function ensureAisStream(): boolean {
  const apiKey = process.env.AISSTREAM_API_KEY;
  if (!apiKey) return false;
  if (!started) {
    started = true;
    connect(apiKey);
  }
  return true;
}

// Buques con posición reciente dentro del bbox indicado.
// shipType 35 = military ops en la tabla AIS; también se aceptan tipos 50-59
// (SAR, law enforcement) como tráfico de interés.
export function getLiveVessels(bbox: BBox): LiveVessel[] {
  prune();
  const out: LiveVessel[] = [];
  for (const v of vessels.values()) {
    if (v.lat < bbox.latMin || v.lat > bbox.latMax || v.lon < bbox.lonMin || v.lon > bbox.lonMax) continue;
    if (v.shipType === 35 || (v.shipType >= 50 && v.shipType <= 59) || /navy|warship|coast\s*guard|guardacostas/i.test(v.name)) {
      out.push(v);
    }
  }
  return out;
}
