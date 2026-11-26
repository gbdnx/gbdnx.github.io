// METAR fetch and parse. The app reads aviationweather.gov's JSON through a small relay (see
// worker/), because aviationweather.gov sends no CORS header. With no relay configured the app runs
// on manual entry only.

import { METAR_RELAY_URL } from '../config';

export interface Metar {
  station: string;
  raw: string;
  /** Observation time, ms since epoch. */
  observedMs: number;
  tempC: number | null;
  qnhHpa: number | null;
  /** Null for a variable wind. */
  windDirDeg: number | null;
  windKt: number | null;
  gustKt: number | null;
  /** "dddVddd" group: direction varies clockwise between these. */
  varying: { from: number; to: number } | null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Parse one record of aviationweather.gov's /api/data/metar?format=json response. */
export function parseMetarRecord(r: unknown): Metar | null {
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  const station = typeof o.icaoId === 'string' ? o.icaoId : null;
  if (!station) return null;
  let observedMs: number | null = null;
  if (typeof o.obsTime === 'number') observedMs = o.obsTime * 1000;
  else if (typeof o.reportTime === 'string') {
    const t = Date.parse(o.reportTime);
    if (Number.isFinite(t)) observedMs = t;
  }
  if (observedMs === null) return null;
  const wdir = o.wdir;
  const windKt = num(o.wspd);
  let windDirDeg: number | null = null;
  if (typeof wdir === 'number' && Number.isFinite(wdir)) windDirDeg = wdir;
  // A calm wind (0 kt) has direction 0 and no components; VRB stays null (worst case direction).
  const raw = typeof o.rawOb === 'string' ? o.rawOb : '';
  const v = /\s(\d{3})V(\d{3})(?=\s)/.exec(` ${raw} `);
  const varying = v ? { from: Number(v[1]), to: Number(v[2]) } : null;
  return {
    station,
    raw,
    observedMs,
    tempC: num(o.temp),
    qnhHpa: num(o.altim),
    windDirDeg,
    windKt,
    gustKt: num(o.wgst),
    varying,
  };
}

export function isValidIcao(id: string): boolean {
  return /^[A-Z]{4}$/.test(id);
}

export type MetarFetch =
  | { ok: true; metar: Metar }
  | { ok: false; reason: 'no-relay' | 'bad-station' | 'offline' | 'http' | 'no-report' | 'parse' };

export async function fetchMetar(station: string, relay: string = METAR_RELAY_URL, signal?: AbortSignal): Promise<MetarFetch> {
  const id = station.trim().toUpperCase();
  if (!relay) return { ok: false, reason: 'no-relay' };
  if (!isValidIcao(id)) return { ok: false, reason: 'bad-station' };
  let res: Response;
  try {
    res = await fetch(`${relay.replace(/\/$/, '')}/metar?ids=${id}`, { signal, cache: 'no-store' });
  } catch {
    return { ok: false, reason: 'offline' };
  }
  if (!res.ok) return { ok: false, reason: res.status === 204 ? 'no-report' : 'http' };
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return { ok: false, reason: 'parse' };
  }
  if (!Array.isArray(body) || body.length === 0) return { ok: false, reason: 'no-report' };
  const recs = body.map(parseMetarRecord).filter((m): m is Metar => !!m && m.station === id);
  if (recs.length === 0) return { ok: false, reason: 'parse' };
  recs.sort((a, b) => b.observedMs - a.observedMs);
  return { ok: true, metar: recs[0] };
}

/** Age of an observation in whole minutes. */
export function ageMinutes(observedMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - observedMs) / 60000));
}
