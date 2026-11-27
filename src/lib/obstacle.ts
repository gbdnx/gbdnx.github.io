// Obstacle checks for one runway direction, against obstacles the pilot enters.
//
// Climb-out (an obstacle h ft high, d m beyond the far end of the runway):
// - D is the factored take-off distance to 50 ft, from the start of the take-off run.
// - From the 50 ft point the aircraft climbs at the manual's rate of climb, entered at the pressure
//   altitude with the manual's hot-day correction, or at the density altitude when the manual has none
//   (never below the pressure altitude: no credit for a cold day). Below the table's lowest row the
//   lowest row is used: the rate of climb falls with altitude, so this understates it. The table is
//   for one weight and lighter weights get no credit. Nothing is extrapolated.
// - Ground speed is the table's climb speed as TAS (IAS / sqrt(sigma), position error ignored, no
//   credit for air denser than ISA sea level) plus the tailwind component. Headwind earns no credit.
// - Height at the obstacle = 50 + gradient x (TORA + d - D). If the aircraft is not at 50 ft by the
//   obstacle the check fails.
//
// Approach (an obstacle h ft high, d m before the threshold): the manual's own approach path. Its landing
// table gives the total distance from 50 ft and the ground run, so the aircraft descends 50 ft over the air
// distance A = total - ground run. Both are read at the pressure altitude the landing figure uses, from the
// unfactored table: no safety factor, wind or surface correction changes the gradient g = 50 / A. The path
// crosses the threshold at 50 ft and is 50 + g x d (in ft) high at the obstacle. If the obstacle is above the
// path, the 50 ft point moves down the runway until the path clears it, by (h - 50) / g - d, and the LDA
// shrinks by the same distance. A manual with no ground run gives no path, and there is no fallback slope.

import { densityAltitudeFt, densityRatio, isaTempC } from './atmosphere';
import { interp1 } from './interp';
import type { ClimbRateTable, LandingTable, Obstacle } from './model';
import { judge, type PerfResult } from './performance';
import { M_PER_FT, M_PER_NM, deltaCToDeltaF, ftToM, mToFt } from './units';

/** Screen height the take-off and landing distances are measured to and from, ft. */
export const SCREEN_FT = 50;
/** Clearance below this is a caution, ft. */
export const CAUTION_CLEARANCE_FT = 50;

/** Feet per minute of climb that one knot of ground speed covers at a 100% gradient. */
const FPM_PER_KT = M_PER_NM / M_PER_FT / 60;

export type ObstacleVerdict = 'go' | 'caution' | 'nogo' | 'unknown';

export type ClimbOutCheck =
  | { status: 'no-climb-data' }
  | { status: 'not-assessed'; reason: 'takeoff' | 'tora' }
  | { status: 'outside'; reason: 'weight-above-table' | 'pa-above-table' | 'bad-table'; limit?: number }
  | {
      status: 'ok';
      verdict: ObstacleVerdict;
      /** Some take-off factors are switched off: no GO or caution, only NO-GO. */
      factorsOff: boolean;
      obstacle: Obstacle;
      /** Factored take-off distance to 50 ft, ft. */
      requiredFt: number;
      /** Start of the take-off run to the obstacle (TORA + d), ft. */
      toObstacleFt: number;
      /** Ground covered from the 50 ft point to the obstacle, ft. Negative: not at 50 ft by the obstacle. */
      climbGroundFt: number;
      /** Altitude the table was entered at, ft. */
      enteredAtFt: number;
      /** The table was entered at the density altitude (no hot-day correction in the manual). */
      byDensityAlt: boolean;
      /** Hot-day reduction from the manual, fpm (0 when none applies). */
      hotDayFpm: number;
      rocFpm: number;
      iasKt: number;
      tasKt: number;
      tailwindKt: number;
      groundSpeedKt: number;
      /** Climb gradient over the ground, as a fraction (0.08 = 8%). */
      gradient: number;
      /** Height above the runway at the obstacle, ft. Null: not at 50 ft by the obstacle. */
      heightFt: number | null;
      clearanceFt: number | null;
      tableRef: string;
    };

export function climbOutCheck(
  table: ClimbRateTable | null,
  to: PerfResult | null,
  toraM: number | null,
  obstacle: Obstacle,
  weightLb: number,
): ClimbOutCheck {
  if (!table || !table.rows.length) return { status: 'no-climb-data' };
  if (!to || to.status !== 'ok') return { status: 'not-assessed', reason: 'takeoff' };
  if (toraM === null || !Number.isFinite(toraM) || toraM <= 0) return { status: 'not-assessed', reason: 'tora' };
  if (!(weightLb <= table.weightLb + 1e-9)) return { status: 'outside', reason: 'weight-above-table', limit: table.weightLb };

  // The take-off result carries the deviation from the standard temperature of the column it used.
  const oatC = to.isaDevC + isaTempC(to.paUsedFt);
  const pas = table.rows.map((r) => r.paFt);
  const byDensityAlt = table.hotDay === null;
  const wanted = byDensityAlt ? Math.max(to.paFt, densityAltitudeFt(to.paFt, oatC)) : to.paFt;
  const top = pas[pas.length - 1];
  if (wanted > top + 1e-9) return { status: 'outside', reason: 'pa-above-table', limit: top };
  const enteredAtFt = Math.max(wanted, pas[0]);
  const roc = interp1(pas, table.rows.map((r) => r.rocFpm), enteredAtFt);
  const ias = interp1(pas, table.rows.map((r) => r.iasKt), enteredAtFt);
  if (!roc.ok || !ias.ok) return { status: 'outside', reason: 'bad-table' };

  let hotDayFpm = 0;
  if (table.hotDay) {
    const devF = deltaCToDeltaF(oatC - isaTempC(enteredAtFt));
    if (devF > 0) hotDayFpm = table.hotDay.fpmPerStep * (devF / table.hotDay.stepF);
  }
  const rocFpm = Math.max(0, roc.value - hotDayFpm);
  const tasKt = ias.value / Math.sqrt(Math.min(1, densityRatio(to.paFt, oatC)));
  const tailwindKt = to.wind.tailwindKt;
  const groundSpeedKt = tasKt + tailwindKt;
  const gradient = rocFpm / (groundSpeedKt * FPM_PER_KT);

  const requiredFt = to.factoredFt;
  const toObstacleFt = mToFt(toraM + obstacle.distanceM);
  const climbGroundFt = toObstacleFt - requiredFt;
  const heightFt = climbGroundFt >= 0 ? SCREEN_FT + gradient * climbGroundFt : null;
  const clearanceFt = heightFt === null ? null : heightFt - obstacle.heightFt;
  const factorsOff = !to.allEnabled;
  let verdict: ObstacleVerdict;
  if (clearanceFt === null || clearanceFt < 0) verdict = 'nogo';
  else if (factorsOff) verdict = 'unknown';
  else verdict = clearanceFt < CAUTION_CLEARANCE_FT ? 'caution' : 'go';

  return {
    status: 'ok',
    verdict,
    factorsOff,
    obstacle,
    requiredFt,
    toObstacleFt,
    climbGroundFt,
    enteredAtFt,
    byDensityAlt,
    hotDayFpm,
    rocFpm,
    iasKt: ias.value,
    tasKt,
    tailwindKt,
    groundSpeedKt,
    gradient,
    heightFt,
    clearanceFt,
    tableRef: table.ref,
  };
}

export type ApproachCheck =
  | { status: 'not-assessed'; reason: 'landing' }
  | { status: 'no-ground-run' }
  | { status: 'outside'; reason: 'bad-table' }
  | {
      status: 'ok';
      verdict: Exclude<ObstacleVerdict, 'caution'>;
      factorsOff: boolean;
      obstacle: Obstacle;
      /** The manual's total landing distance from 50 ft and ground run at the pressure altitude used, ft. */
      totalFt: number;
      groundRunFt: number;
      /** Ground covered from 50 ft to touchdown in the manual (total less ground run), ft. */
      airFt: number;
      /** Approach gradient, 50 / airFt, as a fraction (0.072 = 7.2%). */
      gradient: number;
      /** Height of the approach path at the obstacle, above the threshold, ft. */
      pathFt: number;
      /** Obstacle height above the path, ft. Negative: below it by that much. */
      aboveFt: number;
      /** How far the 50 ft point moves down the runway, m (0 when the obstacle is at or below the path). */
      displacementM: number;
      ldaM: number | null;
      /** LDA less the displacement, m. Null when the LDA is unknown. */
      effectiveLdaM: number | null;
      requiredM: number;
      marginM: number | null;
      tableRef: string;
    };

export function approachCheck(table: LandingTable | null, ld: PerfResult | null, ldaM: number | null, obstacle: Obstacle): ApproachCheck {
  if (!table) return { status: 'not-assessed', reason: 'landing' };
  if (!table.groundRunFt) return { status: 'no-ground-run' };
  if (!ld || ld.status !== 'ok') return { status: 'not-assessed', reason: 'landing' };
  // Read where the landing figure was read: the pressure altitude, raised to the lowest row if below it.
  const total = interp1(table.paFt, table.totalFt, ld.paUsedFt);
  const ground = interp1(table.paFt, table.groundRunFt, ld.paUsedFt);
  if (!total.ok || !ground.ok) return { status: 'outside', reason: 'bad-table' };
  const airFt = total.value - ground.value;
  if (!(airFt > 0)) return { status: 'outside', reason: 'bad-table' };
  const gradient = SCREEN_FT / airFt;
  const distFt = mToFt(obstacle.distanceM);
  const pathFt = SCREEN_FT + gradient * distFt;
  const aboveFt = obstacle.heightFt - pathFt;
  const displacementM = aboveFt > 0 ? ftToM((obstacle.heightFt - SCREEN_FT) / gradient - distFt) : 0;
  const lda = ldaM !== null && Number.isFinite(ldaM) && ldaM > 0 ? ldaM : null;
  const effectiveLdaM = lda === null ? null : lda - displacementM;
  const factorsOff = !ld.allEnabled;
  const j = judge(ld.factoredFt, effectiveLdaM, ld.allEnabled);
  const common = {
    status: 'ok' as const,
    factorsOff,
    obstacle,
    totalFt: total.value,
    groundRunFt: ground.value,
    airFt,
    gradient,
    pathFt,
    aboveFt,
    displacementM,
    ldaM: lda,
    effectiveLdaM,
    requiredM: j.requiredM,
    tableRef: table.ref,
  };
  // judge() treats nothing available as unknown; an obstacle that uses up the whole runway is a NO-GO.
  if (effectiveLdaM !== null && effectiveLdaM <= 0) return { ...common, verdict: 'nogo', marginM: effectiveLdaM - j.requiredM };
  return { ...common, verdict: j.verdict, marginM: j.marginM };
}
