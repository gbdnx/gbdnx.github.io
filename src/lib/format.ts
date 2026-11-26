// Display formatting. Rounding is always in the safe direction for the quantity: a required distance
// rounds up, an available fuel figure or margin rounds down.

import { S } from './strings';
import { lbTo, mTo, usgTo, type Units, type WeightUnit, type DistanceUnit, type FuelUnit } from './units';

type Mode = 'near' | 'up' | 'down';

function r(n: number, dp: number, mode: Mode): number {
  const f = 10 ** dp;
  const v = mode === 'up' ? Math.ceil(n * f - 1e-9) : mode === 'down' ? Math.floor(n * f + 1e-9) : Math.round(n * f);
  const out = v / f;
  return Object.is(out, -0) ? 0 : out;
}

export const num = (n: number, dp = 0, mode: Mode = 'near'): string =>
  r(n, dp, mode).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });

const weightDp = (u: WeightUnit) => (u === 'kg' ? 1 : 1);
const fuelDp = (u: FuelUnit) => (u === 'usg' ? 1 : 0);

export function weight(lb: number, u: WeightUnit, mode: Mode = 'near'): string {
  return `${num(lbTo(lb, u), weightDp(u), mode)} ${S.unit[u]}`;
}
export function weightAlt(lb: number, u: WeightUnit, mode: Mode = 'near'): string {
  const other: WeightUnit = u === 'kg' ? 'lb' : 'kg';
  return weight(lb, other, mode);
}
export function fuel(usg: number, u: FuelUnit, mode: Mode = 'near'): string {
  return `${num(usgTo(usg, u), fuelDp(u), mode)} ${S.unit[u]}`;
}
export function fuelAlt(usg: number, u: FuelUnit, mode: Mode = 'near'): string {
  return fuel(usg, u === 'usg' ? 'l' : 'usg', mode);
}
export function dist(m: number, u: DistanceUnit, mode: Mode = 'near'): string {
  return `${num(mTo(m, u), 0, mode)} ${S.unit[u]}`;
}
export const ft = (n: number, mode: Mode = 'near') => `${num(n, 0, mode)} ${S.unit.ft}`;
export const arm = (n: number) => `${num(n, 2)} ${S.unit.in}`;
export const moment = (n: number) => `${num(n, 0)} ${S.unit.lbin}`;
export const kt = (n: number) => `${num(n, 0)} ${S.unit.kt}`;
export const kt1 = (n: number) => `${num(n, 1)} ${S.unit.kt}`;
export const pct = (n: number) => `${num(n, 2)}${S.unit.pct}`;
export const degC = (n: number) => `${num(n, 1)} ${S.unit.degC}`;
export const degF = (n: number) => `${num(n, 1)} °F`;
export const factor = (n: number) => `×${num(n, 3)}`;

/** Minutes as h:mm. Negative shown with a minus sign. Rounded down (never overstates endurance). */
export function hmm(min: number): string {
  const neg = min < 0;
  const m = Math.floor(Math.abs(min) + (neg ? 0.999999 : 1e-9));
  const s = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  return neg ? `−${s}` : s;
}

export const fmt = (u: Units) => ({
  w: (lb: number, mode?: Mode) => weight(lb, u.weight, mode),
  wAlt: (lb: number, mode?: Mode) => weightAlt(lb, u.weight, mode),
  f: (usg: number, mode?: Mode) => fuel(usg, u.fuel, mode),
  fAlt: (usg: number, mode?: Mode) => fuelAlt(usg, u.fuel, mode),
  d: (m: number, mode?: Mode) => dist(m, u.distance, mode),
});
