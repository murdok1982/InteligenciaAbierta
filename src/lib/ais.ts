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
const MAX_STATIC_ENTRIES = 10_000;
const MAX_MESSAGE_BYTES = 1_000_000;
const STALE_MS = 30 * 60_000; // descartar posiciones de más de 30 min
const PRUNE_EVERY_MS = 5 * 60_000;
const BASE_RECONNECT_MS = 5_000;
const MAX_RECONNECT_MS = 60_000;

let started = false;
let lastPrune = 0;
let reconnectAttempts = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let activeSocket: WebSocket | null = null;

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

  if (vessels.size >= MAX_VESSELS) {
    prune();
    // If still full, evict the oldest position (Map keeps insertion order).
    if (vessels.size >= MAX_VESSELS) {
      const oldest = vessels.keys().next().value;
      if (oldest !== undefined) vessels.delete(oldest);
    }
  }

  // Bound the static metadata maps independently of position pruning.
  if (names.size > MAX_STATIC_ENTRIES) names.clear();
  if (types.size > MAX_STATIC_ENTRIES) types.clear();

  vessels.set(mmsi, {
    mmsi,
    name: (names.get(mmsi) ?? meta?.ShipName ?? '').trim().slice(0, 120),
    lat,
    lon,
    speed: pos?.Sog ?? 0,
    course: pos?.Cog ?? 0,
    shipType: types.get(mmsi) ?? pos?.Type ?? 0,
    updated: Date.now(),
  });
  prune();
}

export function reconnectDelayMs(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(BASE_RECONNECT_MS * 2 ** Math.max(0, attempt), MAX_RECONNECT_MS);
  return base * (0.8 + random() * 0.4);
}

function scheduleReconnect(apiKey: string) {
  if (reconnectTimer) return;
  const delay = reconnectDelayMs(reconnectAttempts);
  reconnectAttempts = Math.min(reconnectAttempts + 1, 10);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect(apiKey);
  }, delay);
}

function connect(apiKey: string) {
  if (activeSocket) return;

  const ws = new WebSocket('wss://stream.aisstream.io/v0/stream');
  activeSocket = ws;

  ws.on('open', () => {
    reconnectAttempts = 0;
    // Subscribe to the bounding boxes of every configured theater.
    const boxes = allBBoxes().map(b => [[b.latMin, b.lonMin], [b.latMax, b.lonMax]]);
    ws.send(JSON.stringify({
      APIKey: apiKey,
      BoundingBoxes: boxes,
      FilterMessageTypes: ['PositionReport', 'ShipStaticData'],
    }));
  });

  ws.on('message', (data: WebSocket.RawData) => {
    const size = Array.isArray(data) ? data.reduce((n, b) => n + b.byteLength, 0) : data.byteLength;
    if (size > MAX_MESSAGE_BYTES) return; // ignore oversized frames
    handleMessage(data.toString());
  });

  ws.on('close', () => {
    if (activeSocket === ws) activeSocket = null;
    scheduleReconnect(apiKey);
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
