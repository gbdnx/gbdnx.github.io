// Wind components for a runway. Conservative by construction:
// - headwind CREDIT uses the mean wind only (never the gust);
// - tailwind and crosswind use the gust when there is one;
// - when the runway heading is uncertain (for example taken from the designator), the worst heading
//   inside the band is used for each component;
// - a variable wind (no direction) is treated as possibly from any direction.

export interface WindInput {
  /** Direction the wind blows FROM, degrees (true, as in a METAR). Null = variable / unknown. */
  dirDeg: number | null;
  speedKt: number;
  gustKt?: number | null;
  /** METAR "dddVddd": the direction varies clockwise from `from` to `to`. Components use the worst direction in the sector. */
  varying?: { from: number; to: number } | null;
}

export interface WindComponents {
  /** Headwind used for performance credit, kt (>= 0). */
  headwindKt: number;
  /** Tailwind used for performance penalty, kt (>= 0). */
  tailwindKt: number;
  /** Worst crosswind, kt (>= 0). */
  crosswindKt: number;
  /** Nominal components at the stated heading with the mean wind (for display). */
  nominal: { headKt: number; crossKt: number; from: 'left' | 'right' | 'none' } | null;
  /** True when a heading band or a variable wind widened the result. */
  widened: boolean;
}

const rad = (d: number) => (d * Math.PI) / 180;

/** Normalise an angle to (-180, 180]. */
export function normAngle(d: number): number {
  let a = ((d % 360) + 360) % 360;
  if (a > 180) a -= 360;
  return a;
}

/** Minimum of cos and maximum of |sin| over the closed interval [lo, hi] degrees. */
export function cosSinExtremes(lo: number, hi: number): { minCos: number; maxAbsSin: number } {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo >= 360) return { minCos: -1, maxAbsSin: 1 };
  const candidates = [lo, hi];
  // Multiples of 90 inside the interval are where cos and sin reach their extremes.
  for (let k = Math.ceil(lo / 90); k * 90 <= hi; k++) candidates.push(k * 90);
  let minCos = Infinity;
  let maxAbsSin = 0;
  for (const c of candidates) {
    const cs = Math.cos(rad(c));
    const sn = Math.abs(Math.sin(rad(c)));
    if (cs < minCos) minCos = cs;
    if (sn > maxAbsSin) maxAbsSin = sn;
  }
  // Clean up floating-point noise at exact multiples of 90.
  if (Math.abs(minCos) < 1e-12) minCos = 0;
  return { minCos, maxAbsSin: Math.min(1, maxAbsSin) };
}

export function windComponents(w: WindInput, runwayHeadingDeg: number | null, headingUncertaintyDeg = 0): WindComponents {
  const v = Math.max(0, w.speedKt);
  const g = Math.max(v, w.gustKt ?? 0);
  if (v === 0 && g === 0) {
    return { headwindKt: 0, tailwindKt: 0, crosswindKt: 0, nominal: { headKt: 0, crossKt: 0, from: 'none' }, widened: false };
  }
  let lo: number;
  let hi: number;
  let nominal: WindComponents['nominal'] = null;
  if (w.dirDeg === null || runwayHeadingDeg === null) {
    lo = -180;
    hi = 180;
  } else {
    const d = normAngle(w.dirDeg - runwayHeadingDeg);
    const u = Math.max(0, headingUncertaintyDeg);
    lo = d - u;
    hi = d + u;
    if (w.varying && Number.isFinite(w.varying.from) && Number.isFinite(w.varying.to)) {
      const from = normAngle(w.varying.from - runwayHeadingDeg);
      const width = (((w.varying.to - w.varying.from) % 360) + 360) % 360;
      // The sector from..to (clockwise), widened by the heading band, and always covering the mean direction.
      let sLo = from - u;
      let sHi = from + width + u;
      // Shift the sector next to d so the union is one interval.
      while (sHi < d - 180) {
        sLo += 360;
        sHi += 360;
      }
      while (sLo > d + 180) {
        sLo -= 360;
        sHi -= 360;
      }
      lo = Math.min(lo, sLo);
      hi = Math.max(hi, sHi);
    }
    const head = v * Math.cos(rad(d));
    const cross = v * Math.sin(rad(d));
    nominal = {
      headKt: Math.abs(head) < 1e-9 ? 0 : head,
      crossKt: Math.abs(cross) < 1e-9 ? 0 : Math.abs(cross),
      from: Math.abs(cross) < 1e-9 ? 'none' : cross > 0 ? 'right' : 'left',
    };
  }
  const { minCos, maxAbsSin } = cosSinExtremes(lo, hi);
  const headwindKt = minCos >= 0 ? v * minCos : 0;
  const tailwindKt = minCos < 0 ? g * -minCos : 0;
  const crosswindKt = g * maxAbsSin;
  return { headwindKt, tailwindKt, crosswindKt, nominal, widened: hi - lo > 0 };
}
