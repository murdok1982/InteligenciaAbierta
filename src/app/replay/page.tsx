'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type * as Leaflet from 'leaflet';
import { useConflict } from '@/lib/conflicts/context';
import { esc } from '@/lib/escapeHtml';

let L: typeof Leaflet | null = null;

interface HistoryRecord {
  ts: number;
  data: Record<string, unknown>;
}

interface HistoryResponse {
  enabled: boolean;
  count: number;
  records: HistoryRecord[];
}

const LAYERS = [
  { type: 'strikes', color: '#ff6600', label: 'STRIKES' },
  { type: 'alerts', color: '#ff3366', label: 'ALERTS' },
  { type: 'drones', color: '#ff33cc', label: 'DRONES' },
  { type: 'fires', color: '#ffaa00', label: 'FIRES' },
] as const;

type LayerType = (typeof LAYERS)[number]['type'];

function recordCoords(type: LayerType, d: Record<string, unknown>): [number, number] | null {
  const lat = d.lat ?? d.latitude;
  const lon = d.lon ?? d.lng ?? d.longitude;
  if (typeof lat === 'number' && typeof lon === 'number') return [lat, lon];
  return null;
}

function recordLabel(type: LayerType, d: Record<string, unknown>): string {
  if (type === 'strikes') return `[${d.category ?? ''}] ${d.title ?? ''}`;
  if (type === 'alerts') return `${d.type ?? ''}: ${d.threat ?? ''} (${(d.locations as string[] | undefined)?.join(', ') ?? ''})`;
  if (type === 'drones') return `${d.label ?? 'Track'} ${d.place ? `→ ${d.place}` : ''}`;
  return `Fire FRP ${d.frp ?? '?'} (${d.intensity ?? ''})`;
}

export default function ReplayPage() {
  const { key: conflictKey, config } = useConflict();
  const [mounted, setMounted] = useState(false);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);

  const [data, setData] = useState<Record<LayerType, HistoryRecord[]>>({ strikes: [], alerts: [], drones: [], fires: [] });
  const [enabled, setEnabled] = useState(true);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== conflictKey;
  const [range, setRange] = useState<{ min: number; max: number }>({ min: 0, max: 0 });
  const [cursor, setCursor] = useState(0); // epoch ms — se muestran eventos <= cursor
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    import('leaflet').then(leaflet => { L = leaflet; setMounted(true); });
  }, []);

  // Cargar historial (24 h) del teatro activo
  useEffect(() => {
    Promise.all(
      LAYERS.map(l =>
        fetch(`/api/history?type=${l.type}&hours=24&conflict=${conflictKey}`, { cache: 'no-store' })
          .then(r => (r.ok ? (r.json() as Promise<HistoryResponse>) : null))
          .catch(() => null)
      )
    ).then(results => {
      const next: Record<LayerType, HistoryRecord[]> = { strikes: [], alerts: [], drones: [], fires: [] };
      let anyEnabled = false;
      results.forEach((r, i) => {
        if (r) {
          next[LAYERS[i].type] = r.records;
          if (r.enabled) anyEnabled = true;
        }
      });
      setData(next);
      setEnabled(anyEnabled);
      const all = Object.values(next).flat();
      if (all.length > 0) {
        const min = Math.min(...all.map(r => r.ts));
        const max = Math.max(...all.map(r => r.ts));
        setRange({ min, max });
        setCursor(max);
      } else {
        const now = Date.now();
        setRange({ min: now - 24 * 60 * 60_000, max: now });
        setCursor(now);
      }
      setLoadedKey(conflictKey);
    });
  }, [conflictKey]);

  // Inicializar mapa
  useEffect(() => {
    if (!mounted || !L || mapRef.current) return;
    const map = L.map('replay-map', {
      center: config.client.mapCenter,
      zoom: config.client.mapZoom,
      zoomControl: true,
      attributionControl: false,
    });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, [mounted, config]);

  // Re-dibujar al mover el cursor
  useEffect(() => {
    if (!L || !layerRef.current) return;
    layerRef.current.clearLayers();
    for (const layer of LAYERS) {
      for (const rec of data[layer.type]) {
        if (rec.ts > cursor) continue;
        const coords = recordCoords(layer.type, rec.data);
        if (!coords) continue;
        const m = L.circleMarker(coords, {
          radius: 6, color: layer.color, fillColor: layer.color, fillOpacity: 0.4, weight: 1,
        });
        m.bindPopup(`<div style="font-family:monospace;font-size:11px;color:#000;"><strong>${esc(layer.label)}</strong><br/>${esc(recordLabel(layer.type, rec.data))}<br/><em style="color:#888">${esc(new Date(rec.ts).toLocaleString())}</em></div>`);
        m.addTo(layerRef.current);
      }
    }
  }, [cursor, data]);

  // Reproducción automática: avanza el cursor 5 min de historia por segundo
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setCursor(c => {
        const next = c + 5 * 60_000;
        if (next >= range.max) {
          setPlaying(false);
          return range.max;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [playing, range.max]);

  const counts = LAYERS.map(l => ({
    ...l,
    shown: data[l.type].filter(r => r.ts <= cursor).length,
    total: data[l.type].length,
  }));

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[var(--bg-primary)]">
      <header className="border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-1.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-sm font-bold tracking-[3px] text-[var(--cyan)]">INTELIGENCIA ABIERTA</Link>
          <span className="text-[9px] text-[var(--text-secondary)] tracking-[2px]">REPLAY // LAST 24H</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/intelligence" className="text-[9px] text-[var(--text-secondary)] hover:text-[var(--cyan)]">INTEL</Link>
          <Link href="/" className="text-[9px] text-[var(--text-secondary)] hover:text-[var(--cyan)]">← DASHBOARD</Link>
        </div>
      </header>

      <main className="flex-1 relative min-h-0">
        {!mounted ? <div className="loading-shimmer w-full h-full" /> : <div id="replay-map" className="w-full h-full" />}
        {!enabled && !loading && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-[1000] text-[10px] px-3 py-2 rounded"
            style={{ background: 'rgba(10,14,23,0.95)', border: '1px solid var(--amber)', color: 'var(--amber)' }}>
            Historial desactivado — define DATA_DIR en el servidor para grabar eventos y usar el replay.
          </div>
        )}
        <div className="absolute top-2 right-2 z-[1000] flex flex-col gap-1 text-[9px]">
          {counts.map(c => (
            <span key={c.type} className="px-2 py-0.5 rounded" style={{ background: 'rgba(10,14,23,0.9)', border: `1px solid ${c.color}`, color: c.color }}>
              {c.label}: {c.shown}/{c.total}
            </span>
          ))}
        </div>
      </main>

      <footer className="border-t border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-2 flex items-center gap-3 shrink-0">
        <button
          onClick={() => { if (cursor >= range.max) setCursor(range.min); setPlaying(!playing); }}
          className="text-[10px] px-3 py-1 rounded border font-bold"
          style={{ color: 'var(--cyan)', borderColor: 'var(--cyan)' }}
        >
          {playing ? '⏸ PAUSE' : '▶ PLAY'}
        </button>
        <input
          type="range"
          min={range.min}
          max={range.max}
          step={60000}
          value={cursor}
          onChange={e => { setPlaying(false); setCursor(Number(e.target.value)); }}
          className="flex-1 accent-[#00d4ff]"
        />
        <span className="text-[10px] font-mono text-[var(--text-primary)] whitespace-nowrap">
          {cursor ? new Date(cursor).toLocaleString() : '—'}
        </span>
      </footer>
    </div>
  );
}
