// Endurance from the manual's cruise table. Rows are picked, never interpolated.

import type { ClimbRow, CruiseRow, PerfVariant } from './model';
import { interp1 } from './interp';

export interface EnduranceInput {
  fuelUsg: number;
  row: CruiseRow;
  /** Fuel for taxi, take-off and climb, US gal. */
  allowanceUsg: number;
  reserveMin: number;
}

export interface EnduranceResult {
  /** Fuel left for cruise after the allowance, US gal (may be negative). */
  cruiseFuelUsg: number;
  /** Minutes of cruise until the tanks are dry. */
  toDryMin: number;
  /** Minutes of cruise until only the reserve is left. */
  toReserveMin: number;
  reserveUsg: number;
  fuelFlowUsgPerHr: number;
}

export function endurance(inp: EnduranceInput): EnduranceResult {
  const ff = inp.row.fuelFlowUsgPerHr;
  const cruiseFuelUsg = inp.fuelUsg - Math.max(0, inp.allowanceUsg);
  const toDryMin = ff > 0 ? Math.max(0, cruiseFuelUsg) / ff * 60 : 0;
  const reserveMin = Math.max(0, inp.reserveMin);
  return {
    cruiseFuelUsg,
    toDryMin,
    toReserveMin: toDryMin - reserveMin,
    reserveUsg: (ff * reserveMin) / 60,
    fuelFlowUsgPerHr: ff,
  };
}

/** Distinct cruise altitudes with at least one usable row, ascending. */
export function cruiseAltitudes(v: PerfVariant): number[] {
  return [...new Set(v.cruise.filter((r) => r.percentPower <= MAX_LEANED_PCT).map((r) => r.altitudeFt))].sort((a, b) => a - b);
}

/**
 * Highest power for which the table's leaned fuel flow applies. Above it the manuals call for full
 * rich, so the table under-states fuel burn; those rows are not offered.
 */
export const MAX_LEANED_PCT = 75;

/** Rows at one altitude that can be used for endurance, highest RPM first. */
export function cruiseRowsAt(v: PerfVariant, altitudeFt: number): CruiseRow[] {
  return v.cruise
    .filter((r) => r.altitudeFt === altitudeFt && r.percentPower <= MAX_LEANED_PCT)
    .sort((a, b) => b.rpm - a.rpm);
}

/**
 * Default taxi/take-off/climb allowance: the climb table's "fuel used from sea level" at the cruise
 * altitude. Null if the altitude is outside the climb table (no extrapolation).
 */
export function climbAllowanceUsg(climb: ClimbRow[], altitudeFt: number): number | null {
  const r = interp1(
    climb.map((c) => c.altitudeFt),
    climb.map((c) => c.fuelFromSlUsg),
    altitudeFt,
  );
  return r.ok ? r.value : null;
}
