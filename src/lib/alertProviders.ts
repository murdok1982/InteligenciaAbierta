// Lógica de alertas aéreas compartida entre /api/alerts (REST),
// /api/alerts/stream (SSE) y /api/export. Incluye la caché sticky de 90 s,
// la grabación de historial y los dos proveedores gratuitos.

import { fetchUpstream } from './upstream';
import { translateHebrew, translateCities, isHebrew, translateFreeText, CITY_TRANSLATIONS } from './hebrew';
import { CONFLICTS, DEFAULT_CONFLICT, isConflictKey, type ConflictKey } from './conflicts';
import { tzevaAdomResponseSchema, alertsUaSchema, type TzevaAdomAlert } from './schemas';
import { categorizeAlert } from './classify';
import { recordHistory } from './history';

const STICKY_DURATION = 90_000; // 90 segundos visible tras desaparecer del API
const stickyByConflict: Partial<Record<ConflictKey, (AlertEvent & { firstSeen: number })[]>> = {};

export interface AlertEvent {
  id: string;
  time: string;
  type: string;
  threat: string;
  threatOriginal: string;
  locations: string[];
  locationsOriginal: string[];
  source: string;
  active: boolean;
}

export interface AlertsResponse {
  status: 'ACTIVE' | 'CLEAR';
  activeCount: number;
  /** Alerts kept visible by the 90 s sticky window. */
  stickyCount?: number;
  alerts: AlertEvent[];
  lastChecked: string;
  source: string;
  /** OK only when the provider answered; DEGRADED means the state is unknown. */
  dataStatus: 'OK' | 'DEGRADED' | 'NOT_APPLICABLE';
}

export async function buildAlertsResponse(key: string | null | undefined): Promise<AlertsResponse> {
  const conflictKey: ConflictKey = isConflictKey(key) ? key : DEFAULT_CONFLICT;
  const { client, server } = CONFLICTS[conflictKey];
  const sourceLabel = client.alertSystemName;
  let stickyAlerts = stickyByConflict[conflictKey] || [];

  const providerResult =
    server.alertProvider === 'alertsua'
      ? await fetchUkraineAlerts(sourceLabel)
      : server.alertProvider === 'tzevaadom'
        ? await fetchTzevaAdomAlerts(sourceLabel)
        : { alerts: [] as AlertEvent[], ok: false, applicable: false };
  const alerts = providerResult.alerts;

  // Añadir nuevas alertas a la caché sticky
  const now = Date.now();
  for (const alert of alerts) {
    const exists = stickyAlerts.find(s => s.threatOriginal === alert.threatOriginal && s.locationsOriginal.join() === alert.locationsOriginal.join());
    if (!exists) {
      stickyAlerts.push({ ...alert, firstSeen: now });
    }
  }

  // Expirar entradas de más de 90 s
  stickyAlerts = stickyAlerts.filter(s => now - s.firstSeen < STICKY_DURATION);
  stickyByConflict[conflictKey] = stickyAlerts;

  // Marcar las que ya no están en el API como no activas
  const allAlerts = stickyAlerts.map(s => ({
    ...s,
    active: alerts.some(a => a.threatOriginal === s.threatOriginal && a.locationsOriginal.join() === s.locationsOriginal.join()),
  }));

  // Historial: solo alertas activas (fire-and-forget)
  const activeNow = allAlerts.filter(a => a.active);
  if (activeNow.length > 0) {
    recordHistory('alerts', conflictKey, activeNow);
  }

  return {
    // Sticky alerts remain visible for 90 s after clearing, but they are not
    // counted as active. This prevents a cleared theater from looking active.
    status: activeNow.length > 0 ? 'ACTIVE' : 'CLEAR',
    activeCount: activeNow.length,
    stickyCount: allAlerts.length,
    alerts: allAlerts,
    lastChecked: new Date().toISOString(),
    source: sourceLabel,
    dataStatus: providerResult.applicable === false
      ? 'NOT_APPLICABLE'
      : providerResult.ok ? 'OK' : 'DEGRADED',
  };
}

// --- Proveedor: Pikud HaOref vía Tzeva Adom (hebreo) ---
async function fetchTzevaAdomAlerts(sourceLabel: string): Promise<{ alerts: AlertEvent[]; ok: boolean; applicable: boolean }> {
  const alerts: AlertEvent[] = [];
  let ok = false;
  try {
    const res = await fetchUpstream('https://api.tzevaadom.co.il/notifications', {
      timeout: 12000,
      headers: { 'User-Agent': 'IronSight/1.0', 'Accept': 'application/json' },
      staleTtlMs: 5 * 60_000,
    });

    if (res.ok) {
      ok = true;
      const raw: unknown = await res.json();
      const parsed = tzevaAdomResponseSchema.safeParse(raw);
      const data: TzevaAdomAlert[] = parsed.success ? parsed.data : [];
      if (data.length > 0) {
        data.forEach((alert, i) => {
          const rawThreat = alert.threat || alert.title || 'Alert';
          const rawCities = Array.isArray(alert.cities) ? alert.cities : [alert.data || 'Unknown'];

          let translatedThreat = translateHebrew(rawThreat);
          const translatedLocations = translateCities(rawCities);

          // El API a veces pone la ciudad en el campo "threat"
          if (CITY_TRANSLATIONS[rawThreat]) {
            if (!rawCities.includes(rawThreat)) {
              translatedLocations.push(CITY_TRANSLATIONS[rawThreat]);
            }
            translatedThreat = 'Rocket/Missile Alert';
          }

          alerts.push({
            id: `tzeva-${i}-${Date.now()}`,
            time: alert.date || new Date().toISOString(),
            type: categorizeAlert(rawThreat),
            threat: translatedThreat,
            threatOriginal: rawThreat,
            locations: translatedLocations,
            locationsOriginal: rawCities,
            source: sourceLabel,
            active: true,
          });
        });
      }
    }
  } catch (err) {
    const isTimeout = err instanceof Error && (err.message.includes('Timeout') || (err as NodeJS.ErrnoException).code === 'UND_ERR_CONNECT_TIMEOUT');
    if (!isTimeout) console.error('Tzeva Adom fetch error:', err);
  }

  // Google Translate para el hebreo que el diccionario no cubra
  await Promise.all(alerts.map(async (alert) => {
    if (isHebrew(alert.threat)) {
      alert.threat = await translateFreeText(alert.threat);
    }
    alert.locations = await Promise.all(
      alert.locations.map(loc => isHebrew(loc) ? translateFreeText(loc) : Promise.resolve(loc))
    );
  }));

  return { alerts, ok, applicable: true };
}

// --- Proveedor: alertas por óblast de Ucrania vía alerts.com.ua ---
async function fetchUkraineAlerts(sourceLabel: string): Promise<{ alerts: AlertEvent[]; ok: boolean; applicable: boolean }> {
  const alerts: AlertEvent[] = [];
  let ok = false;
  try {
    const res = await fetchUpstream('https://alerts.com.ua/api/states', {
      timeout: 12000,
      headers: { 'User-Agent': 'IronSight/1.0', 'Accept': 'application/json' },
      staleTtlMs: 5 * 60_000,
    });
    if (res.ok) {
      ok = true;
      const raw: unknown = await res.json();
      const parsed = alertsUaSchema.safeParse(raw);
      const states = parsed.success ? (parsed.data.states ?? []) : [];
      states.filter(s => s.alert).forEach((s, i) => {
        const name = s.name_en || s.name || 'Unknown';
        alerts.push({
          id: `ua-${s.id ?? i}-${Date.now()}`,
          time: s.changed || new Date().toISOString(),
          type: 'ALERT',
          threat: 'Air Raid Alert',
          threatOriginal: `ua-${s.id ?? name}`,
          locations: [name],
          locationsOriginal: [name],
          source: sourceLabel,
          active: true,
        });
      });
    }
  } catch (err) {
    const isTimeout = err instanceof Error && (err.message.includes('Timeout') || (err as NodeJS.ErrnoException).code === 'UND_ERR_CONNECT_TIMEOUT');
    if (!isTimeout) console.error('alerts.com.ua fetch error:', err);
  }
  return { alerts, ok, applicable: true };
}
