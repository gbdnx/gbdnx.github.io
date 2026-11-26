// Runway parameters for today's calculation: the airfield's data with any changes the pilot made on
// the take-off and landing tab. Changes last for the session only; permanent changes are made by
// editing the airfield.

import type { Airfield, Runway, Surface } from './model';

export interface RunwayChange {
  headingDeg?: number | null;
  surface?: Surface;
  toraM?: number | null;
  ldaM?: number | null;
  slopePct?: number | null;
}

/** Changes for one airfield: elevation for the whole airfield, the rest by runway id. */
export interface AirfieldChanges {
  elevationFt?: number | null;
  runways: Record<string, RunwayChange>;
}

export type RunwayField = 'elevationFt' | keyof RunwayChange;

export interface EffectiveRunway {
  elevationFt: number | null;
  headingDeg: number | null;
  headingUncertaintyDeg: number;
  surface: Surface;
  slopePct: number | null;
  slopeSignKnown: boolean;
  toraM: number | null;
  ldaM: number | null;
  edited: Record<RunwayField, boolean>;
}

/** The airfield's own value for a field. Untrusted declared distances count as unknown. */
export function airfieldValue(af: Airfield, rw: Runway | null, field: RunwayField): number | Surface | null {
  if (field === 'elevationFt') return af.elevationFt;
  if (!rw) return null;
  switch (field) {
    case 'headingDeg':
      return rw.headingDeg;
    case 'surface':
      return rw.surface;
    case 'slopePct':
      return rw.slopePct;
    case 'toraM':
      return rw.ddTrusted ? rw.toraM : null;
    case 'ldaM':
      return rw.ddTrusted ? rw.ldaM : null;
  }
}

const has = <T extends object>(o: T | undefined, k: PropertyKey): boolean => !!o && Object.prototype.hasOwnProperty.call(o, k);

export function effectiveRunway(af: Airfield, rw: Runway, ch: AirfieldChanges | undefined): EffectiveRunway {
  const r = ch?.runways[rw.id];
  const edited: Record<RunwayField, boolean> = {
    elevationFt: has(ch, 'elevationFt'),
    headingDeg: has(r, 'headingDeg'),
    surface: has(r, 'surface'),
    toraM: has(r, 'toraM'),
    ldaM: has(r, 'ldaM'),
    slopePct: has(r, 'slopePct'),
  };
  return {
    elevationFt: edited.elevationFt ? (ch!.elevationFt ?? null) : af.elevationFt,
    headingDeg: edited.headingDeg ? (r!.headingDeg ?? null) : rw.headingDeg,
    // A heading the pilot typed is taken as exact.
    headingUncertaintyDeg: edited.headingDeg ? 0 : rw.headingUncertaintyDeg,
    surface: edited.surface ? r!.surface! : rw.surface,
    slopePct: edited.slopePct ? (r!.slopePct ?? null) : rw.slopePct,
    slopeSignKnown: edited.slopePct ? true : rw.slopeSignKnown,
    toraM: edited.toraM ? (r!.toraM ?? null) : (airfieldValue(af, rw, 'toraM') as number | null),
    ldaM: edited.ldaM ? (r!.ldaM ?? null) : (airfieldValue(af, rw, 'ldaM') as number | null),
    edited,
  };
}

/** How close a typed value must be to the airfield's to count as unchanged (unit round trips). */
const SAME: Record<RunwayField, number> = { elevationFt: 0.5, headingDeg: 0.005, surface: 0, toraM: 0.5, ldaM: 0.5, slopePct: 0.0005 };

/**
 * Apply one change and return the new changes for the airfield. A value equal to the airfield's own
 * removes the change, so "edited" always means "differs from the airfield data".
 */
export function setChange(
  af: Airfield,
  rw: Runway | null,
  ch: AirfieldChanges | undefined,
  field: RunwayField,
  value: number | Surface | null,
): AirfieldChanges {
  const out: AirfieldChanges = { ...(ch ?? {}), runways: { ...(ch?.runways ?? {}) } };
  const orig = airfieldValue(af, rw, field);
  // A slope typed over one of unknown direction states the direction: always a change.
  const signUnknown = field === 'slopePct' && !!rw && !rw.slopeSignKnown && value !== null;
  const same =
    !signUnknown &&
    (value === orig ||
    (typeof value === 'number' && typeof orig === 'number' && Math.abs(value - orig) < SAME[field]));
  if (field === 'elevationFt') {
    if (same) delete out.elevationFt;
    else out.elevationFt = value as number | null;
    return out;
  }
  if (!rw) return out;
  const r: RunwayChange = { ...(out.runways[rw.id] ?? {}) };
  if (same) delete r[field];
  else (r as Record<string, unknown>)[field] = value;
  if (Object.keys(r).length) out.runways[rw.id] = r;
  else delete out.runways[rw.id];
  return out;
}

export function hasChanges(ch: AirfieldChanges | undefined): boolean {
  return !!ch && (has(ch, 'elevationFt') || Object.keys(ch.runways).length > 0);
}
