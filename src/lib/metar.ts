// METAR fetch and parse. The app reads the raw METAR line straight from METAR_URL (CORS open) and
// parses it here. With no network, weather is entered by hand.

import { METAR_URL } from '../config';

export interface Metar {
  station: string;
  raw: string;
  /** Observation time, ms since epoch. */
  observedMs: number;
  tempC: number | null;
  qnhHpa: number | null;
  /** Null for a variable (VRB) wind. A calm wind is direction 0, speed 0. */
  windDirDeg: number | null;
  windKt: number | null;
  gustKt: number | null;
  /** "dddVddd" group: direction varies clockwise between these. */
  varying: { from: number; to: number } | null;
}

const KT_PER_MPS = 1.943844;
const KT_PER_KMH = 0.539957;
const HPA_PER_INHG = 33.8639;

/** Groups after these are forecasts or remarks, not the observation. */
const END_OF_BODY = new Set(['RMK', 'TEMPO', 'BECMG', 'NOSIG', 'INTER', 'PROB30', 'PROB40']);

/**
 * Observation time from a "ddhhmmZ" group. The year and month come from `nowMs`: the latest date
 * with that day that isn't more than an hour in the future (clock skew).
 */
export function observationMs(day: number, hour: number, minute: number, nowMs: number): number | null {
  if (day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const now = new Date(nowMs);
  for (let back = 0; back < 3; back++) {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth() - back;
    const t = Date.UTC(y, m, day, hour, minute);
    // Date.UTC rolls 31 Feb into March: reject a day that doesn't exist in that month.
    if (new Date(t).getUTCDate() !== day) continue;
    if (t <= nowMs + 3_600_000) return t;
  }
  return null;
}

const temp = (s: string): number | null => (/^M?\d{1,2}$/.test(s) ? (s.startsWith('M') ? -Number(s.slice(1)) : Number(s)) : null);

/** Parse one raw METAR line, for example "EGNT 262020Z 15007KT 100V200 CAVOK 03/M01 Q1016". */
export function parseMetar(rawLine: string, nowMs: number = Date.now()): Metar | null {
  const raw = rawLine.trim().replace(/\s+/g, ' ');
  const tokens = raw.split(' ');
  let i = 0;
  while (i < tokens.length && /^(METAR|SPECI|COR)$/.test(tokens[i])) i++;
  const station = tokens[i++];
  if (!station || !/^[A-Z][A-Z0-9]{3}$/.test(station)) return null;
  const t = /^(\d{2})(\d{2})(\d{2})Z$/.exec(tokens[i++] ?? '');
  if (!t) return null;
  const observedMs = observationMs(Number(t[1]), Number(t[2]), Number(t[3]), nowMs);
  if (observedMs === null) return null;

  const out: Metar = { station, raw, observedMs, tempC: null, qnhHpa: null, windDirDeg: null, windKt: null, gustKt: null, varying: null };
  let windSeen = false;
  for (; i < tokens.length; i++) {
    const tok = tokens[i];
    if (END_OF_BODY.has(tok)) break;
    if (tok === 'NIL') return null;
    const w = /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/.exec(tok);
    if (w && !windSeen) {
      windSeen = true;
      const k = w[4] === 'KT' ? 1 : w[4] === 'MPS' ? KT_PER_MPS : KT_PER_KMH;
      const conv = (v: string) => Math.round(Number(v) * k);
      out.windKt = conv(w[2]);
      out.gustKt = w[3] ? conv(w[3]) : null;
      const dir = w[1] === 'VRB' ? null : Number(w[1]);
      if (dir !== null && dir > 360) {
        out.windKt = null;
        out.gustKt = null;
        continue;
      }
      // Calm: 00000KT. Direction 0 gives no components.
      out.windDirDeg = out.windKt === 0 ? 0 : dir === null ? null : dir % 360;
      continue;
    }
    const v = /^(\d{3})V(\d{3})$/.exec(tok);
    if (v && windSeen && !out.varying) {
      const from = Number(v[1]);
      const to = Number(v[2]);
      if (from <= 360 && to <= 360) out.varying = { from: from % 360, to: to % 360 };
      continue;
    }
    const tt = /^(M?\d{1,2})\/(M?\d{1,2}|\/\/)?$/.exec(tok);
    if (tt && out.tempC === null) {
      out.tempC = temp(tt[1]);
      continue;
    }
    const q = /^Q(\d{3,4})$/.exec(tok);
    if (q && out.qnhHpa === null) {
      out.qnhHpa = Number(q[1]);
      continue;
    }
    const a = /^A(\d{4})$/.exec(tok);
    if (a && out.qnhHpa === null) {
      out.qnhHpa = Math.round((Number(a[1]) / 100) * HPA_PER_INHG);
      continue;
    }
  }
  if (out.qnhHpa !== null && (out.qnhHpa < 850 || out.qnhHpa > 1100)) out.qnhHpa = null;
  return out;
}

export function isValidIcao(id: string): boolean {
  return /^[A-Z]{4}$/.test(id);
}

export function metarUrl(station: string, template: string = METAR_URL): string {
  return template.replace('{ICAO}', station);
}

export type MetarFetch =
  | { ok: true; metar: Metar }
  | { ok: false; reason: 'bad-station' | 'offline' | 'http' | 'no-report' | 'parse' };

export async function fetchMetar(station: string, template: string = METAR_URL, signal?: AbortSignal): Promise<MetarFetch> {
  const id = station.trim().toUpperCase();
  if (!isValidIcao(id)) return { ok: false, reason: 'bad-station' };
  let res: Response;
  try {
    res = await fetch(metarUrl(id, template), { signal, cache: 'no-store' });
  } catch {
    return { ok: false, reason: 'offline' };
  }
  if (!res.ok) return { ok: false, reason: 'http' };
  let body: string;
  try {
    body = await res.text();
  } catch {
    return { ok: false, reason: 'offline' };
  }
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { ok: false, reason: 'no-report' };
  const now = Date.now();
  const recs = lines.map((l) => parseMetar(l, now)).filter((m): m is Metar => !!m && m.station === id);
  if (recs.length === 0) return { ok: false, reason: 'parse' };
  recs.sort((a, b) => b.observedMs - a.observedMs);
  return { ok: true, metar: recs[0] };
}

/** Age of an observation in whole minutes. */
export function ageMinutes(observedMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - observedMs) / 60000));
}
