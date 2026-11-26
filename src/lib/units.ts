// Unit conversions. Every factor is an exact definition unless noted.
// The app calculates in POH units (lb, inches, US gallons, feet) and converts only at the edges.

export const KG_PER_LB = 0.45359237; // exact (international pound, 1959)
export const LITRES_PER_USG = 3.785411784; // exact (231 cubic inches)
export const M_PER_FT = 0.3048; // exact (international foot)
export const M_PER_STATUTE_MILE = 1609.344; // exact
export const M_PER_NM = 1852; // exact
export const KT_PER_MPH = M_PER_STATUTE_MILE / M_PER_NM; // 0.868976...

export const lbToKg = (lb: number): number => lb * KG_PER_LB;
export const kgToLb = (kg: number): number => kg / KG_PER_LB;
export const usgToLitres = (usg: number): number => usg * LITRES_PER_USG;
export const litresToUsg = (l: number): number => l / LITRES_PER_USG;
export const ftToM = (ft: number): number => ft * M_PER_FT;
export const mToFt = (m: number): number => m / M_PER_FT;
export const mphToKt = (mph: number): number => mph * KT_PER_MPH;
export const ktToMph = (kt: number): number => kt / KT_PER_MPH;
export const cToF = (c: number): number => (c * 9) / 5 + 32;
export const fToC = (f: number): number => ((f - 32) * 5) / 9;
/** A temperature DIFFERENCE in Celsius degrees expressed in Fahrenheit degrees (no 32 offset). */
export const deltaCToDeltaF = (dc: number): number => (dc * 9) / 5;

export type WeightUnit = 'kg' | 'lb';
export type FuelUnit = 'usg' | 'l';
export type DistanceUnit = 'm' | 'ft';
export type SpeedUnit = 'mph' | 'kt';

export interface Units {
  weight: WeightUnit;
  fuel: FuelUnit;
  distance: DistanceUnit;
}

export const DEFAULT_UNITS: Units = { weight: 'kg', fuel: 'usg', distance: 'm' };

/** Convert a weight in pounds into the display unit. */
export const lbTo = (lb: number, u: WeightUnit): number => (u === 'lb' ? lb : lbToKg(lb));
/** Convert a weight in the display unit into pounds. */
export const toLb = (v: number, u: WeightUnit): number => (u === 'lb' ? v : kgToLb(v));
export const usgTo = (usg: number, u: FuelUnit): number => (u === 'usg' ? usg : usgToLitres(usg));
export const toUsg = (v: number, u: FuelUnit): number => (u === 'usg' ? v : litresToUsg(v));
export const mTo = (m: number, u: DistanceUnit): number => (u === 'm' ? m : mToFt(m));
export const toM = (v: number, u: DistanceUnit): number => (u === 'm' ? v : ftToM(v));
export const speedToKt = (v: number, u: SpeedUnit): number => (u === 'kt' ? v : mphToKt(v));

/**
 * Parse a number typed by a person. Accepts a decimal comma. Returns null for empty or
 * unparseable input; never returns NaN.
 */
export function parseNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const t = raw.trim().replace(/\s+/g, '');
  // "1,200" is ambiguous (thousands or decimal): refuse rather than read it as 1.2.
  if (/^[-+]?\d{1,3},\d{3}$/.test(t)) return null;
  const s = t.replace(',', '.');
  if (s === '' || s === '-' || s === '.') return null;
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Round to a number of decimals, for display only. */
export function round(n: number, dp = 0): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

/** Floor to a number of decimals (used where rounding up could overstate a limit). */
export function floorTo(n: number, dp = 0): number {
  const f = 10 ** dp;
  return Math.floor(n * f + 1e-9) / f;
}

/** Ceil to a number of decimals (used where rounding down could understate a requirement). */
export function ceilTo(n: number, dp = 0): number {
  const f = 10 ** dp;
  return Math.ceil(n * f - 1e-9) / f;
}
