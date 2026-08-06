// Esquemas Zod para validar respuestas de fuentes upstream no oficiales.
// Todas son laxas (campos opcionales) porque los proveedores cambian sin aviso;
// el objetivo es descartar entradas corruptas, no rechazar la respuesta entera.

import { z } from 'zod';

// --- Neptun (drones/misiles Ucrania) ---
export const neptunMarkerSchema = z.object({
  id: z.string().optional(),
  track_id: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  threat_type: z.string().optional(),
  place: z.string().optional(),
  region: z.string().optional(),
  text: z.string().optional(),
  date: z.string().optional(),
  count: z.number().optional(),
  course_bearing: z.number().optional(),
  confidence_0_100: z.number().optional(),
  positions: z.array(z.object({ lat: z.number(), lng: z.number() })).optional(),
});
export type NeptunMarker = z.infer<typeof neptunMarkerSchema>;

// --- adsb.lol (aeronaves) ---
export const adsbAircraftSchema = z.object({
  hex: z.string().optional(),
  flight: z.string().optional(),
  t: z.string().optional(),
  r: z.string().optional(),
  desc: z.string().optional(),
  ownOp: z.string().optional(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  alt_baro: z.union([z.number(), z.string()]).optional(),
  gs: z.number().optional(),
  track: z.number().optional(),
  squawk: z.string().optional(),
  dbFlags: z.number().optional(),
});
export type AdsbAircraft = z.infer<typeof adsbAircraftSchema>;

// --- Yahoo Finance (meta del chart) ---
export const yahooChartSchema = z.object({
  chart: z.object({
    result: z.array(z.object({
      meta: z.object({
        regularMarketPrice: z.number().optional(),
        chartPreviousClose: z.number().optional(),
        previousClose: z.number().optional(),
      }).passthrough(),
    })).nullable().optional(),
  }).passthrough(),
});

// --- Tzeva Adom (alertas Israel) ---
export const tzevaAdomAlertSchema = z.object({
  date: z.string().optional(),
  title: z.string().optional(),
  data: z.string().optional(),
  threat: z.string().optional(),
  cities: z.array(z.string()).optional(),
});
export const tzevaAdomResponseSchema = z.array(tzevaAdomAlertSchema);
export type TzevaAdomAlert = z.infer<typeof tzevaAdomAlertSchema>;

// --- alerts.com.ua (alertas Ucrania) ---
export const alertsUaSchema = z.object({
  states: z.array(z.object({
    id: z.number().optional(),
    name: z.string().optional(),
    name_en: z.string().optional(),
    alert: z.boolean().optional(),
    changed: z.string().optional(),
  })).optional(),
});

// --- Polymarket (Gamma API) ---
export const polymarketMarketSchema = z.object({
  id: z.string(),
  question: z.string(),
  slug: z.string().default(''),
  outcomes: z.string().default('[]'),
  outcomePrices: z.string().default('[]'),
  volume: z.string().default('0'),
  volume24hr: z.number().default(0),
  liquidity: z.string().default('0'),
  endDate: z.string().default(''),
  oneDayPriceChange: z.number().default(0),
  image: z.string().default(''),
});
export const polymarketResponseSchema = z.array(polymarketMarketSchema);

// --- CoinGecko (simple/price) ---
export const coinGeckoSchema = z.record(
  z.string(),
  z.object({
    usd: z.number().optional(),
    usd_24h_change: z.number().optional(),
  })
);

// --- GeoJSON genérico (GDELT, USGS, NOTAM) ---
export const geoJsonFeatureSchema = z.object({
  type: z.literal('Feature'),
  geometry: z.object({
    type: z.string(),
    coordinates: z.array(z.number()),
  }).passthrough(),
  properties: z.record(z.string(), z.unknown()).nullable().optional(),
});
export const geoJsonCollectionSchema = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(geoJsonFeatureSchema).default([]),
});

// --- ACLED (API propia, JSON plano) ---
export const acledEventSchema = z.object({
  event_id_cnty: z.string().optional(),
  event_date: z.string().optional(),
  event_type: z.string().optional(),
  sub_event_type: z.string().optional(),
  actor1: z.string().optional(),
  country: z.string().optional(),
  location: z.string().optional(),
  latitude: z.union([z.string(), z.number()]).optional(),
  longitude: z.union([z.string(), z.number()]).optional(),
  fatalities: z.union([z.string(), z.number()]).optional(),
  notes: z.string().optional(),
  source: z.string().optional(),
});
export const acledResponseSchema = z.object({
  data: z.array(acledEventSchema).default([]),
}).passthrough();
