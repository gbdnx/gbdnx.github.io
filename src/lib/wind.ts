// Wind components for a runway.
//
// Headwind CREDIT is always conservative: the mean wind V at the direction that gives the least
// headwind, across the mean direction +/- the runway heading band and any METAR "dddVddd" sector.
//
// Crosswind and tailwind follow the pilot's method (WindMethod):
// - `gust` picks the speed S: the full gust, the mean plus half the gust increment, or the mean.
//   With no gust S is the mean.
// - `sector` picks how a varying sector is used, with b the runway heading band:
//     'mean'   (default) max(S at the mean direction +/- b, V at the worst direction in the sector +/- b)
//     'gust'   S at the worst direction in (mean direction +/- b) together with (sector +/- b)
//     'ignore' S at the mean direction +/- b
// - a variable wind (VRB, no direction) or an unknown runway heading can be from any direction:
//   crosswind and tailwind are both S.
// Each component reports how it was found (`basis`), so the page can show the working.

export interface WindInput {
  /** Direction the wind blows FROM, degrees (true, as in a METAR). Null = variable / unknown. */
  dirDeg: number | null;
  speedKt: number;
  gustKt?: number | null;
  /** METAR "dddVddd": the direction varies clockwise from `from` to `to`. */
  varying?: { from: number; to: number } | null;
}

/** How the wind direction was given. Steady: one direction. Varying: a direction and a "dddVddd" sector. VRB: no steady direction. */
export type WindMode = 'steady' | 'varying' | 'vrb';

/** The wind fields as the pilot enters them. */
export interface WindFields {
  windMode: WindMode;
  windDir: number | null;
  windKt: number | null;
  gustKt: number | null;
  varFrom: number | null;
  varTo: number | null;
}

/** Wind as the calculations take it. Null when not enough is known. Speed 0 is calm whatever the mode. */
export function windInputOf(w: WindFields): WindInput | null {
  if (w.windKt === null) return null;
  if (w.windKt === 0) return { dirDeg: 0, speedKt: 0, gustKt: w.gustKt };
  if (w.windMode === 'vrb') return { dirDeg: null, speedKt: w.windKt, gustKt: w.gustKt };
  if (w.windDir === null) return null;
  const varying = w.windMode === 'varying' && w.varFrom !== null && w.varTo !== null ? { from: w.varFrom, to: w.varTo } : null;
  return { dirDeg: w.windDir, speedKt: w.windKt, gustKt: w.gustKt, varying };
}

/** The direction mode a METAR wind group reports. */
export function windModeOf(dirDeg: number | null, kt: number | null, varying: { from: number; to: number } | null): WindMode {
  if (dirDeg === null && kt !== null && kt > 0) return 'vrb';
  return varying ? 'varying' : 'steady';
}

export type GustMode = 'gust' | 'half' | 'mean';
export type SectorMode = 'mean' | 'gust' | 'ignore';

export interface WindMethod {
  gust: GustMode;
  sector: SectorMode;
}

export const GUST_MODES: readonly GustMode[] = ['gust', 'half', 'mean'];
export const SECTOR_MODES: readonly SectorMode[] = ['mean', 'gust', 'ignore'];
export const DEFAULT_WIND_METHOD: WindMethod = { gust: 'gust', sector: 'mean' };

/** How a crosswind or tailwind figure was found. */
export interface WindBasis {
  /** Which speed: the gust, mean plus half the gust increment, or the mean. */
  speed: GustMode;
  speedKt: number;
  /** Angle between the wind and the runway heading, 0 to 180 degrees. Null: from any direction. */
  angleDeg: number | null;
  /** The angle lies in the varying sector, outside the mean direction's band. */
  sector: boolean;
  /** Side the wind is from at that angle. 'none' when straight along the runway or from any direction. */
  side: 'left' | 'right' | 'none';
}

export interface WindComponents {
  /** Headwind used for performance credit, kt (>= 0). */
  headwindKt: number;
  /** Tailwind used for performance penalty, kt (>= 0). */
  tailwindKt: number;
  /** Crosswind, kt (>= 0). */
  crosswindKt: number;
  /** How the crosswind was found. Null when calm. */
  crossBasis: WindBasis | null;
  /** How the tailwind was found. Null when there is none. */
  tailBasis: WindBasis | null;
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

export interface Extremes {
  minCos: number;
  /** Angle where cos is least. */
  minCosAt: number;
  maxAbsSin: number;
  /** Angle where |sin| is greatest. */
  maxAbsSinAt: number;
}

/** Minimum of cos and maximum of |sin| over the closed interval [lo, hi] degrees, and where they fall. */
export function cosSinExtremes(lo: number, hi: number): Extremes {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo >= 360) return { minCos: -1, minCosAt: 180, maxAbsSin: 1, maxAbsSinAt: 90 };
  const candidates = [lo, hi];
  // Multiples of 90 inside the interval are where cos and sin reach their extremes.
  for (let k = Math.ceil(lo / 90); k * 90 <= hi; k++) candidates.push(k * 90);
  let minCos = Infinity;
  let minCosAt = lo;
  let maxAbsSin = -1;
  let maxAbsSinAt = lo;
  for (const c of candidates) {
    const cs = Math.cos(rad(c));
    const sn = Math.abs(Math.sin(rad(c)));
    if (cs < minCos) [minCos, minCosAt] = [cs, c];
    if (sn > maxAbsSin) [maxAbsSin, maxAbsSinAt] = [sn, c];
  }
  // Clean up floating-point noise at exact multiples of 90.
  if (Math.abs(minCos) < 1e-12) minCos = 0;
  if (maxAbsSin < 1e-12) maxAbsSin = 0;
  return { minCos, minCosAt, maxAbsSin: Math.min(1, maxAbsSin), maxAbsSinAt };
}

/** The speed crosswind and tailwind use. */
export function designSpeedKt(meanKt: number, gustKt: number, mode: GustMode): number {
  if (gustKt <= meanKt || mode === 'mean') return meanKt;
  if (mode === 'half') return meanKt + (gustKt - meanKt) / 2;
  return gustKt;
}

const absAngle = (a: number) => Math.abs(normAngle(a));
const sideOf = (a: number): WindBasis['side'] => {
  const sn = Math.sin(rad(a));
  return Math.abs(sn) < 1e-9 ? 'none' : sn > 0 ? 'right' : 'left';
};
const clean = (x: number) => (Math.abs(x) < 1e-9 ? 0 : x);

export function windComponents(
  w: WindInput,
  runwayHeadingDeg: number | null,
  headingUncertaintyDeg = 0,
  method: WindMethod = DEFAULT_WIND_METHOD,
): WindComponents {
  const v = Math.max(0, w.speedKt);
  const g = Math.max(v, w.gustKt ?? 0);
  if (v === 0 && g === 0) {
    return {
      headwindKt: 0,
      tailwindKt: 0,
      crosswindKt: 0,
      crossBasis: null,
      tailBasis: null,
      nominal: { headKt: 0, crossKt: 0, from: 'none' },
      widened: false,
    };
  }
  // With no gust the speed is the mean, whatever the method says.
  const speedMode: GustMode = g > v ? method.gust : 'mean';
  const s = designSpeedKt(v, g, speedMode);

  if (w.dirDeg === null || runwayHeadingDeg === null) {
    const any: WindBasis = { speed: speedMode, speedKt: s, angleDeg: null, sector: false, side: 'none' };
    return { headwindKt: 0, tailwindKt: s, crosswindKt: s, crossBasis: any, tailBasis: any, nominal: null, widened: true };
  }

  const d = normAngle(w.dirDeg - runwayHeadingDeg);
  const b = Math.max(0, headingUncertaintyDeg);
  const meanLo = d - b;
  const meanHi = d + b;
  // The sector from..to (clockwise), widened by the heading band, shifted next to d so that the
  // hull of the two intervals is one interval.
  let sector: [number, number] | null = null;
  if (w.varying && Number.isFinite(w.varying.from) && Number.isFinite(w.varying.to)) {
    const from = normAngle(w.varying.from - runwayHeadingDeg);
    const width = (((w.varying.to - w.varying.from) % 360) + 360) % 360;
    let sLo = from - b;
    let sHi = from + width + b;
    while (sHi < d - 180) {
      sLo += 360;
      sHi += 360;
    }
    while (sLo > d + 180) {
      sLo -= 360;
      sHi -= 360;
    }
    sector = [sLo, sHi];
  }
  const hullLo = sector ? Math.min(meanLo, sector[0]) : meanLo;
  const hullHi = sector ? Math.max(meanHi, sector[1]) : meanHi;

  // Headwind credit: mean speed, least headwind anywhere the wind may be from.
  const hull = cosSinExtremes(hullLo, hullHi);
  const headwindKt = hull.minCos >= 0 ? v * hull.minCos : 0;

  // Candidates for crosswind and tailwind: a speed over an interval of directions.
  type Cand = { speed: GustMode; kt: number; lo: number; hi: number };
  const cands: Cand[] = [];
  if (!sector || method.sector === 'ignore') {
    cands.push({ speed: speedMode, kt: s, lo: meanLo, hi: meanHi });
  } else if (method.sector === 'gust') {
    cands.push({ speed: speedMode, kt: s, lo: hullLo, hi: hullHi });
  } else {
    cands.push({ speed: speedMode, kt: s, lo: meanLo, hi: meanHi });
    cands.push({ speed: 'mean', kt: v, lo: sector[0], hi: sector[1] });
  }
  const inSector = (a: number) => !!sector && (a < meanLo - 1e-9 || a > meanHi + 1e-9);

  let crosswindKt = -1;
  let crossBasis: WindBasis | null = null;
  let tailwindKt = 0;
  let tailBasis: WindBasis | null = null;
  for (const c of cands) {
    const e = cosSinExtremes(c.lo, c.hi);
    const x = c.kt * e.maxAbsSin;
    if (x > crosswindKt + 1e-9) {
      crosswindKt = x;
      crossBasis = { speed: c.speed, speedKt: c.kt, angleDeg: absAngle(e.maxAbsSinAt), sector: inSector(e.maxAbsSinAt), side: sideOf(e.maxAbsSinAt) };
    }
    const t = e.minCos < 0 ? c.kt * -e.minCos : 0;
    if (t > tailwindKt + 1e-9) {
      tailwindKt = t;
      tailBasis = { speed: c.speed, speedKt: c.kt, angleDeg: absAngle(e.minCosAt), sector: inSector(e.minCosAt), side: sideOf(e.minCosAt) };
    }
  }

  const head = v * Math.cos(rad(d));
  const cross = v * Math.sin(rad(d));
  return {
    headwindKt,
    tailwindKt,
    crosswindKt: clean(Math.max(0, crosswindKt)),
    crossBasis,
    tailBasis,
    nominal: {
      headKt: clean(head),
      crossKt: Math.abs(clean(cross)),
      from: clean(cross) === 0 ? 'none' : cross > 0 ? 'right' : 'left',
    },
    widened: hullHi - hullLo > 0,
  };
}
