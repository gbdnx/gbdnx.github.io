// Runway parameters for today's calculation and the runway the picker starts on. The figures come
// from the confirmed airfield; the pilot changes them through the airfield setup.

import type { Airfield, Runway, Surface } from './model';
import { windComponents, type WindInput, type WindMethod } from './wind';

export interface EffectiveRunway {
  elevationFt: number | null;
  headingDeg: number | null;
  headingUncertaintyDeg: number;
  surface: Surface;
  slopePct: number | null;
  slopeSignKnown: boolean;
  toraM: number | null;
  ldaM: number | null;
}

/** The figures every calculation uses. Declared distances not trusted count as unknown. */
export function effectiveRunway(af: Airfield, rw: Runway): EffectiveRunway {
  return {
    elevationFt: af.elevationFt,
    headingDeg: rw.headingDeg,
    headingUncertaintyDeg: rw.headingUncertaintyDeg,
    surface: rw.surface,
    slopePct: rw.slopePct,
    slopeSignKnown: rw.slopeSignKnown,
    toraM: rw.ddTrusted ? rw.toraM : null,
    ldaM: rw.ddTrusted ? rw.ldaM : null,
  };
}

/** Headwinds closer than this count as equal (knots). */
const TIE_KT = 0.05;

/**
 * The runway to start on. With a known wind: the one with the most headwind (a tailwind counts as
 * negative headwind). Among equals the last used wins, then the first listed. Without a wind, or when
 * no runway has a heading: the last used, else the first.
 */
export function defaultRunway(runways: Runway[], wind: WindInput | null, lastId: string | null, method?: WindMethod): Runway | null {
  if (!runways.length) return null;
  const last = runways.find((r) => r.id === lastId) ?? null;
  if (!wind) return last ?? runways[0];
  let best: Runway[] = [];
  let bestKt = -Infinity;
  for (const r of runways) {
    if (r.headingDeg === null) continue;
    const c = windComponents(wind, r.headingDeg, r.headingUncertaintyDeg, method);
    const kt = c.headwindKt - c.tailwindKt;
    if (kt > bestKt + TIE_KT) {
      best = [r];
      bestKt = kt;
    } else if (Math.abs(kt - bestKt) <= TIE_KT) {
      best.push(r);
    }
  }
  if (!best.length) return last ?? runways[0];
  return last && best.includes(last) ? last : best[0];
}
