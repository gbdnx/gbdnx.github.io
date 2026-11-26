// Weight and balance. All arithmetic in lb, inches, lb.in and US gallons.

import { pointInPolygon } from './geometry';
import type { Aircraft, ReadyType, Station } from './model';

export interface WbLine {
  id: string;
  label: string;
  weightLb: number;
  armIn: number;
  momentLbIn: number;
}

export interface WbPoint {
  weightLb: number;
  momentLbIn: number;
  armIn: number;
}

export interface LoadInput {
  /** Weight per station id, lb. Missing or null = 0. */
  stations: Record<string, number | null | undefined>;
  /** Usable fuel, US gallons. Missing or null = 0. */
  fuelUsg: number | null | undefined;
}

export interface StationCheck {
  id: string;
  label: string;
  weightLb: number;
  maxLb: number;
  ok: boolean;
}

export interface WbResult {
  status: 'ok';
  lines: WbLine[];
  loaded: WbPoint;
  zeroFuel: WbPoint;
  mgw: { ok: boolean; weightLb: number; limitLb: number; marginLb: number };
  cgLoaded: boolean;
  cgZeroFuel: boolean;
  /** The loaded or zero-fuel weight is below the lowest charted envelope weight: neither pass nor fail. */
  belowChart: boolean;
  /** Every point between zero fuel and the loaded fuel is inside the envelope. */
  cgBurn: boolean;
  stationLimits: StationCheck[];
  fuel: { ok: boolean; usg: number; maxUsg: number };
  negativeInput: boolean;
  allOk: boolean;
}

export type WbOutcome =
  | WbResult
  | { status: 'incomplete'; reason: 'basic-weight-unknown' | 'basic-mismatch' }
  | { status: 'incomplete'; reason: 'station-arm-unknown'; stationIds: string[] };

/** The arm for a station on this aircraft: the aircraft's own (weight schedule), else the type's. Null if neither. */
export function stationArm(s: Station, ac: Aircraft): number | null {
  const a = ac.stationArms?.[s.id];
  if (typeof a === 'number' && Number.isFinite(a)) return a;
  return s.armIn;
}

/** Weight x arm and a stated moment may differ by rounding only (G-BDNX: 0.003%). */
export const MOMENT_TOLERANCE = 0.002;

/** True when the schedule states weight, arm and moment and they do not agree. */
export function basicMismatch(ac: Aircraft): boolean {
  const { basicWeightLb: w, basicArmIn: a, basicMomentLbIn: m } = ac;
  if (w === null || a === null || m === null || m === 0) return false;
  return Math.abs(w * a - m) / Math.abs(m) > MOMENT_TOLERANCE;
}

/** Basic weight point of an airframe. Uses the schedule's moment when it gives one. */
export function basicPoint(ac: Aircraft): WbPoint | null {
  const w = ac.basicWeightLb;
  if (w === null || !Number.isFinite(w) || !(w > 0)) return null;
  if (basicMismatch(ac)) return null;
  let m: number | null = null;
  if (ac.basicMomentLbIn !== null && Number.isFinite(ac.basicMomentLbIn)) m = ac.basicMomentLbIn;
  else if (ac.basicArmIn !== null && Number.isFinite(ac.basicArmIn)) m = w * ac.basicArmIn;
  if (m === null) return null;
  return { weightLb: w, momentLbIn: m, armIn: m / w };
}

export const pointOf = (weightLb: number, momentLbIn: number): WbPoint => ({
  weightLb,
  momentLbIn,
  armIn: weightLb > 0 ? momentLbIn / weightLb : 0,
});

/** Lowest weight the envelope is charted to. Below it the data says nothing, so nothing passes. */
export function minChartedWeightLb(t: ReadyType): number {
  return Math.min(...t.envelope.vertices.map((v) => v[0]));
}

export type CgState = 'in' | 'out' | 'below-chart';

/** Where a point sits against an envelope given as [weight, arm] vertices. */
export function cgStateIn(vertices: [number, number][], p: WbPoint): CgState {
  if (p.weightLb < Math.min(...vertices.map((v) => v[0])) - 1e-9) return 'below-chart';
  // Envelope vertices are [weight, arm]; test in the same order.
  return pointInPolygon([p.weightLb, p.armIn], vertices) ? 'in' : 'out';
}

export function cgState(t: ReadyType, p: WbPoint): CgState {
  return cgStateIn(t.envelope.vertices, p);
}

/** True when the point is inside (or on) the envelope polygon. */
export function inEnvelope(t: ReadyType, p: WbPoint): boolean {
  return cgState(t, p) === 'in';
}

/** Points along the fuel burn from `fuelUsg` down to zero (inclusive). */
function burnPathOk(t: ReadyType, zf: WbPoint, fuelUsg: number, vertices = t.envelope.vertices, steps = 200): boolean {
  const inside = (p: WbPoint) => cgStateIn(vertices, p) === 'in';
  if (fuelUsg <= 0) return inside(zf);
  for (let i = 0; i <= steps; i++) {
    const f = (fuelUsg * i) / steps;
    const w = f * t.fuel.lbPerUsg;
    if (!inside(pointOf(zf.weightLb + w, zf.momentLbIn + w * t.fuel.armIn))) return false;
  }
  return true;
}

export function computeWb(t: ReadyType, ac: Aircraft, load: LoadInput): WbOutcome {
  if (basicMismatch(ac)) return { status: 'incomplete', reason: 'basic-mismatch' };
  const basic = basicPoint(ac);
  if (!basic) return { status: 'incomplete', reason: 'basic-weight-unknown' };

  const lines: WbLine[] = [
    { id: 'basic', label: 'basic', weightLb: basic.weightLb, armIn: basic.armIn, momentLbIn: basic.momentLbIn },
  ];
  const stationLimits: StationCheck[] = [];
  let negativeInput = false;
  const missingArms: string[] = [];
  for (const s of t.stations) {
    const raw = load.stations[s.id];
    const w = raw === null || raw === undefined ? 0 : raw;
    if (!Number.isFinite(w) || w < 0) negativeInput = true;
    const armIn = stationArm(s, ac);
    // An unknown arm matters only when something is loaded there.
    if (armIn === null && w !== 0) missingArms.push(s.id);
    lines.push({ id: s.id, label: s.label, weightLb: w, armIn: armIn ?? 0, momentLbIn: w * (armIn ?? 0) });
    if (s.maxLb !== undefined) stationLimits.push({ id: s.id, label: s.label, weightLb: w, maxLb: s.maxLb, ok: w <= s.maxLb });
  }
  if (missingArms.length) return { status: 'incomplete', reason: 'station-arm-unknown', stationIds: missingArms };
  for (const c of t.combinedLimits ?? []) {
    const w = c.stationIds.reduce((a, id) => a + (lines.find((l) => l.id === id)?.weightLb ?? 0), 0);
    stationLimits.push({ id: c.id, label: c.label, weightLb: w, maxLb: c.maxLb, ok: w <= c.maxLb });
  }

  const zfW = lines.reduce((a, l) => a + l.weightLb, 0);
  const zfM = lines.reduce((a, l) => a + l.momentLbIn, 0);
  const zeroFuel = pointOf(zfW, zfM);

  const fuelUsg = load.fuelUsg ?? 0;
  if (!Number.isFinite(fuelUsg) || fuelUsg < 0) negativeInput = true;
  const fuelLb = fuelUsg * t.fuel.lbPerUsg;
  lines.push({ id: 'fuel', label: 'fuel', weightLb: fuelLb, armIn: t.fuel.armIn, momentLbIn: fuelLb * t.fuel.armIn });

  const loaded = pointOf(zfW + fuelLb, zfM + fuelLb * t.fuel.armIn);
  const mgw = {
    ok: loaded.weightLb <= t.mgwLb + 1e-9,
    weightLb: loaded.weightLb,
    limitLb: t.mgwLb,
    marginLb: t.mgwLb - loaded.weightLb,
  };
  const loadedState = cgState(t, loaded);
  const zeroFuelState = cgState(t, zeroFuel);
  const cgLoaded = loadedState === 'in';
  const cgZeroFuel = zeroFuelState === 'in';
  const belowChart = loadedState === 'below-chart' || zeroFuelState === 'below-chart';
  const cgBurn = cgLoaded && cgZeroFuel && burnPathOk(t, zeroFuel, Math.max(0, fuelUsg));
  const fuel = { ok: fuelUsg >= 0 && fuelUsg <= t.fuel.usableUsg + 1e-9, usg: fuelUsg, maxUsg: t.fuel.usableUsg };

  const allOk =
    !negativeInput && mgw.ok && cgLoaded && cgZeroFuel && cgBurn && fuel.ok && stationLimits.every((s) => s.ok);

  return { status: 'ok', lines, loaded, zeroFuel, mgw, cgLoaded, cgZeroFuel, belowChart, cgBurn, stationLimits, fuel, negativeInput, allOk };
}

export type MaxFuelLimit = 'capacity' | 'mgw' | 'cg';

export type MaxFuel =
  | { ok: true; usg: number; limitedBy: MaxFuelLimit }
  | { ok: false; reason: 'basic-weight-unknown' | 'basic-mismatch' | 'station-arm-unknown' | 'zero-fuel-out-of-limits' | 'zero-fuel-below-chart' | 'station-limit' | 'negative-input' };

/**
 * The most usable fuel for the given occupants and baggage that keeps weight at or below MGW and
 * the CG inside the envelope at every fuel state from that load down to zero. Searched in steps of
 * 0.01 US gal and then rounded DOWN to 0.1 US gal, capped at usable tank capacity.
 */
export function maxFuel(t: ReadyType, ac: Aircraft, stations: LoadInput['stations']): MaxFuel {
  const zero = computeWb(t, ac, { stations, fuelUsg: 0 });
  if (zero.status !== 'ok') return { ok: false, reason: zero.reason };
  if (zero.negativeInput) return { ok: false, reason: 'negative-input' };
  if (!zero.stationLimits.every((s) => s.ok)) return { ok: false, reason: 'station-limit' };
  if (zero.belowChart) return { ok: false, reason: 'zero-fuel-below-chart' };
  if (!zero.mgw.ok || !zero.cgZeroFuel) return { ok: false, reason: 'zero-fuel-out-of-limits' };

  const zf = zero.zeroFuel;
  const step = 0.01;
  const nSteps = Math.round(t.fuel.usableUsg / step);
  let best = 0;
  let limitedBy: MaxFuelLimit = 'capacity';
  for (let i = 1; i <= nSteps; i++) {
    const f = i * step;
    const w = f * t.fuel.lbPerUsg;
    const p = pointOf(zf.weightLb + w, zf.momentLbIn + w * t.fuel.armIn);
    if (p.weightLb > t.mgwLb + 1e-9) {
      limitedBy = 'mgw';
      break;
    }
    if (!inEnvelope(t, p)) {
      limitedBy = 'cg';
      break;
    }
    best = f;
  }
  // Round down to 0.1 USG so the figure shown is never above the true limit.
  const usg = Math.min(t.fuel.usableUsg, Math.floor(best * 10 + 1e-6) / 10);
  return { ok: true, usg, limitedBy };
}

export type SpinCheck =
  | { status: 'prohibited'; ref: string }
  | { status: 'ok'; flapsUp: boolean }
  /** The utility envelope is not charted this low: neither pass nor fail. */
  | { status: 'below-chart' }
  | {
      status: 'fail';
      /** Stations that must be empty in the utility category but carry a load. */
      occupied: string[];
      /** The utility maximum weight when the loaded weight is above it, else null. */
      overLb: number | null;
      /** CG outside the utility envelope at the loaded point, at zero usable fuel, or between them. */
      cgOut: boolean;
      /** A normal weight and balance limit fails (weight, CG, fuel, a station limit, an entry). */
      otherLimits: boolean;
    };

/**
 * Whether this loading allows spins. Null when the type has no utility data. Spins need the utility
 * category: its weight limit, its envelope from the loaded point down to zero usable fuel, its empty
 * stations, and every normal weight and balance limit.
 */
export function spinCheck(t: ReadyType, r: WbResult): SpinCheck | null {
  const u = t.utility;
  if (!u) return null;
  if (u.spins.status === 'prohibited') return { status: 'prohibited', ref: u.spins.ref };
  const vertices = u.envelope?.vertices ?? t.envelope.vertices;
  const maxLb = u.maxWeightLb ?? t.mgwLb;
  const occupied = u.emptyStationIds.filter((id) => (r.lines.find((l) => l.id === id)?.weightLb ?? 0) !== 0);
  const over = r.loaded.weightLb > maxLb + 1e-9;
  const ls = cgStateIn(vertices, r.loaded);
  const zs = cgStateIn(vertices, r.zeroFuel);
  const belowChart = ls === 'below-chart' || zs === 'below-chart';
  // Above the utility weight the envelope has no top to test against: the weight fails, not the CG.
  const cgOut =
    (zs === 'out' && r.zeroFuel.weightLb <= maxLb + 1e-9) ||
    (!over && (ls === 'out' || (ls === 'in' && zs === 'in' && !burnPathOk(t, r.zeroFuel, Math.max(0, r.fuel.usg), vertices))));
  const normalCgOut = !r.belowChart && !(r.cgLoaded && r.cgZeroFuel && r.cgBurn);
  const otherLimits = r.negativeInput || !r.fuel.ok || !r.mgw.ok || !r.stationLimits.every((s) => s.ok) || normalCgOut;
  if (occupied.length || over || cgOut || otherLimits) return { status: 'fail', occupied, overLb: over ? maxLb : null, cgOut, otherLimits };
  if (belowChart) return { status: 'below-chart' };
  return { status: 'ok', flapsUp: u.spins.flapsUp };
}
