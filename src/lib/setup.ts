// Aircraft and airfield setup: the figures the user confirms, how they are stored, and the migration
// of data saved by earlier versions. Pure functions; the wizard components only call these.
//
// A confirmed preset is stored only when it differs from the preset. It is stored under the preset's
// own id, so it takes the preset's place in the lists, and deleting it brings the preset back.
// Figures that belong to the type (MGW, station arms, fuel) are stored only where they differ from
// the type, so a corrected type figure still reaches every aircraft that didn't change it.

import { typeById } from '../data/types';
import { isReady, type Aircraft, type AircraftType, type Airfield, type Obstacle, type ReadyType, type Runway, type Surface } from './model';
import { effectiveList, mergeById, type Saved, type Setup } from './storage';

// ---------------------------------------------------------------- aircraft

/** The type's figures with this airframe's overrides applied. Every calculation uses this. */
export function effectiveType(t: ReadyType, ac: Aircraft): ReadyType {
  const arms = ac.stationArms ?? {};
  return {
    ...t,
    mgwLb: ac.mgwLb ?? t.mgwLb,
    stations: t.stations.map((s) => (typeof arms[s.id] === 'number' ? { ...s, armIn: arms[s.id] } : s)),
    fuel: {
      ...t.fuel,
      armIn: ac.fuelArmIn ?? t.fuel.armIn,
      usableUsg: ac.fuelUsableUsg ?? t.fuel.usableUsg,
      totalUsg: ac.fuelTotalUsg ?? t.fuel.totalUsg,
    },
  };
}

/** The preset an aircraft or airfield came from, if any. */
export function originOf<T extends { id: string; basedOn?: string }>(item: T, presets: T[]): T | undefined {
  return presets.find((p) => p.id === (item.basedOn ?? item.id));
}

export interface AircraftDraft {
  registration: string;
  typeId: string;
  basicWeightLb: number | null;
  basicArmIn: number | null;
  basicMomentLbIn: number | null;
  mgwLb: number | null;
  /** Every station of the type. Null: no arm. */
  stationArms: Record<string, number | null>;
  fuelArmIn: number | null;
  fuelUsableUsg: number | null;
  fuelTotalUsg: number | null;
  planningBurnUsgPerHr: number | null;
  variantId: string | null;
  /** The user's own source note. */
  note: string;
}

/** The type's own figures, for a custom aircraft or after the type changes. */
export function typeFigures(t: AircraftType | undefined): Pick<AircraftDraft, 'mgwLb' | 'stationArms' | 'fuelArmIn' | 'fuelUsableUsg' | 'fuelTotalUsg' | 'variantId'> {
  if (!isReady(t)) return { mgwLb: null, stationArms: {}, fuelArmIn: null, fuelUsableUsg: null, fuelTotalUsg: null, variantId: null };
  return {
    mgwLb: t.mgwLb,
    stationArms: Object.fromEntries(t.stations.map((s) => [s.id, s.armIn])),
    fuelArmIn: t.fuel.armIn,
    fuelUsableUsg: t.fuel.usableUsg,
    fuelTotalUsg: t.fuel.totalUsg ?? null,
    variantId: t.perf?.defaultVariantId ?? null,
  };
}

/** A user note is a source without a link that the preset doesn't carry. */
function userNote(ac: Aircraft, origin: Aircraft | undefined): string {
  return ac.source.find((s) => !s.url && !origin?.source.some((o) => o.text === s.text))?.text ?? '';
}

/** The form's starting values: the aircraft's figures, with the type's wherever the aircraft has none. */
export function aircraftDraft(ac: Aircraft, presets: Aircraft[]): AircraftDraft {
  const t = typeById(ac.typeId);
  const tf = typeFigures(t);
  const ready = isReady(t) ? effectiveType(t, ac) : null;
  return {
    registration: ac.registration,
    typeId: ac.typeId,
    basicWeightLb: ac.basicWeightLb,
    basicArmIn: ac.basicArmIn,
    basicMomentLbIn: ac.basicMomentLbIn,
    mgwLb: ready ? ready.mgwLb : null,
    stationArms: ready ? Object.fromEntries(ready.stations.map((s) => [s.id, ac.stationArms?.[s.id] ?? s.armIn])) : {},
    fuelArmIn: ready ? ready.fuel.armIn : null,
    fuelUsableUsg: ready ? ready.fuel.usableUsg : null,
    fuelTotalUsg: ready ? (ready.fuel.totalUsg ?? null) : null,
    planningBurnUsgPerHr: ac.planningBurnUsgPerHr ?? null,
    variantId: ac.variantId ?? tf.variantId,
    note: userNote(ac, originOf(ac, presets)),
  };
}

/** A custom aircraft: the type's figures and nothing else. */
export function blankAircraftDraft(typeId: string): AircraftDraft {
  return {
    registration: '',
    typeId,
    basicWeightLb: null,
    basicArmIn: null,
    basicMomentLbIn: null,
    planningBurnUsgPerHr: null,
    note: '',
    ...typeFigures(typeById(typeId)),
  };
}

/** Values within `tol` of the reference are the reference (unit round trips are not changes). */
const snap = (v: number | null, ref: number | null | undefined, tol: number): number | null =>
  v !== null && ref !== null && ref !== undefined && Math.abs(v - ref) < tol ? ref : v;

/** Tolerances for "unchanged": lb, inches, lb.in, US gal, US gal/h. */
const TOL = { lb: 0.02, in: 1e-6, lbin: 0.5, usg: 0.001, gph: 0.001 };

/** Build the aircraft to store from the form. `base` is the aircraft the form started from. */
export function aircraftFromDraft(d: AircraftDraft, base: Aircraft, presets: Aircraft[]): Aircraft {
  const t = typeById(d.typeId);
  const origin = originOf(base, presets);
  const sameType = origin?.typeId === d.typeId;
  const basicWeightLb = snap(d.basicWeightLb, sameType ? origin?.basicWeightLb : null, TOL.lb);
  const basicArmIn = snap(d.basicArmIn, sameType ? origin?.basicArmIn : null, TOL.in);
  const basicMomentLbIn = snap(d.basicMomentLbIn, sameType ? origin?.basicMomentLbIn : null, TOL.lbin);
  const out: Aircraft = {
    id: base.id,
    registration: d.registration.trim().toUpperCase(),
    typeId: d.typeId,
    basicWeightLb,
    basicArmIn,
    basicMomentLbIn,
    variantId: d.variantId ?? undefined,
    planningBurnUsgPerHr: snap(d.planningBurnUsgPerHr, origin?.planningBurnUsgPerHr, TOL.gph),
    source: [],
    flags: base.flags,
    notes: base.notes,
    basedOn: base.basedOn,
  };
  if (isReady(t)) {
    const mgw = snap(d.mgwLb, t.mgwLb, TOL.lb);
    if (mgw !== null && mgw !== t.mgwLb) out.mgwLb = mgw;
    const arms: Record<string, number> = {};
    for (const s of t.stations) {
      const v = snap(d.stationArms[s.id] ?? null, s.armIn, TOL.in);
      if (v !== null && v !== s.armIn) arms[s.id] = v;
    }
    if (Object.keys(arms).length) out.stationArms = arms;
    const fa = snap(d.fuelArmIn, t.fuel.armIn, TOL.in);
    if (fa !== null && fa !== t.fuel.armIn) out.fuelArmIn = fa;
    const fu = snap(d.fuelUsableUsg, t.fuel.usableUsg, TOL.usg);
    if (fu !== null && fu !== t.fuel.usableUsg) out.fuelUsableUsg = fu;
    const ft = snap(d.fuelTotalUsg, t.fuel.totalUsg, TOL.usg);
    if (ft !== null && ft !== t.fuel.totalUsg) out.fuelTotalUsg = ft;
  }
  // The preset's sources describe the preset's figures: its notes without a link go when those change.
  const keepOrigin = !!origin && sameType && basicWeightLb === origin.basicWeightLb && basicArmIn === origin.basicArmIn && basicMomentLbIn === origin.basicMomentLbIn;
  const inherited = origin ? (keepOrigin ? origin.source : origin.source.filter((s) => s.url)) : [];
  const note = d.note.trim();
  out.source = [...(note ? [{ text: note }] : []), ...inherited];
  // Figures the user entered replace a placeholder.
  if (basicWeightLb !== null && !keepOrigin) out.flags = base.flags.filter((f) => f.level !== 'placeholder');
  return out;
}

export interface AircraftProblems {
  registration: boolean;
  basicWeight: boolean;
  /** Weight given without an arm or a moment. */
  basicArm: boolean;
  /** Weight x arm doesn't match the stated moment. */
  moment: boolean;
  mgw: boolean;
  /** Station ids whose arm is required (the type has one) but blank. */
  stationArms: string[];
  fuelArm: boolean;
  fuelUsable: boolean;
  fuelTotal: boolean;
  planningBurn: boolean;
}

/** Weight x arm and a stated moment may differ by rounding only (same tolerance as wb.ts). */
const MOMENT_TOLERANCE = 0.002;

export function aircraftProblems(d: AircraftDraft): AircraftProblems {
  const t = typeById(d.typeId);
  const ready = isReady(t);
  const w = d.basicWeightLb;
  const pos = (v: number | null) => v !== null && v > 0;
  return {
    registration: d.registration.trim() === '',
    basicWeight: w !== null && !(w > 0),
    basicArm: w !== null && d.basicArmIn === null && d.basicMomentLbIn === null,
    moment:
      w !== null && d.basicArmIn !== null && d.basicMomentLbIn !== null && d.basicMomentLbIn !== 0
        ? Math.abs(w * d.basicArmIn - d.basicMomentLbIn) / Math.abs(d.basicMomentLbIn) > MOMENT_TOLERANCE
        : false,
    mgw: ready && !pos(d.mgwLb),
    stationArms: ready ? t.stations.filter((s) => s.armIn !== null && (d.stationArms[s.id] ?? null) === null).map((s) => s.id) : [],
    fuelArm: ready && d.fuelArmIn === null,
    fuelUsable: ready && !pos(d.fuelUsableUsg),
    fuelTotal: ready && d.fuelTotalUsg !== null && (!(d.fuelTotalUsg > 0) || (d.fuelUsableUsg !== null && d.fuelTotalUsg < d.fuelUsableUsg - 1e-9)),
    planningBurn: d.planningBurnUsgPerHr !== null && !(d.planningBurnUsgPerHr > 0),
  };
}

export const hasProblems = (p: AircraftProblems): boolean =>
  Object.values(p).some((v) => (Array.isArray(v) ? v.length > 0 : v));

function effectiveVariant(ac: Aircraft): string | null {
  const t = typeById(ac.typeId);
  return ac.variantId ?? (isReady(t) ? (t.perf?.defaultVariantId ?? null) : null);
}

/** Same figures as the preset: nothing worth storing. */
export function sameAsPreset(ac: Aircraft, preset: Aircraft): boolean {
  const key = (a: Aircraft) =>
    JSON.stringify([
      a.registration,
      a.typeId,
      a.basicWeightLb,
      a.basicArmIn,
      a.basicMomentLbIn,
      a.mgwLb ?? null,
      Object.entries(a.stationArms ?? {}).sort(),
      a.fuelArmIn ?? null,
      a.fuelUsableUsg ?? null,
      a.fuelTotalUsg ?? null,
      a.planningBurnUsgPerHr ?? null,
      effectiveVariant(a),
      a.source,
    ]);
  return key(ac) === key(preset);
}

function dropKeys<T>(rec: Record<string, T>, keys: (string | undefined)[]): Record<string, T> {
  const out = { ...rec };
  for (const k of keys) if (k !== undefined) delete out[k];
  return out;
}

/**
 * Confirm an aircraft. Returns the new user list and the id now in use. Same figures as its preset:
 * any stored copy is removed and the preset is used.
 */
export function confirmAircraft(s: Pick<Saved, 'aircraft'>, ac: Aircraft, presets: Aircraft[]): { aircraft: Aircraft[]; id: string } {
  const origin = originOf(ac, presets);
  const clean: Aircraft = { ...ac, preset: undefined, fieldSources: undefined };
  if (origin && sameAsPreset(clean, origin)) {
    return { aircraft: s.aircraft.filter((x) => x.id !== ac.id), id: origin.id };
  }
  return { aircraft: mergeById(s.aircraft, [clean]), id: ac.id };
}

// ---------------------------------------------------------------- airfields

export interface RunwayDraft {
  /** Stable key for the form. */
  key: number;
  /** Id of the runway this row started from. Null: a new row. */
  srcId: string | null;
  designator: string;
  headingDeg: number | null;
  bandDeg: number | null;
  surface: Surface;
  slopePct: number | null;
  /** Metres. */
  toraM: number | null;
  ldaM: number | null;
  /** Obstacle beyond the far end (climb-out) and before the threshold (approach). */
  departure: ObstacleDraft;
  approach: ObstacleDraft;
}

export interface ObstacleDraft {
  heightFt: number | null;
  /** Metres. */
  distanceM: number | null;
  note: string;
}

const obstacleDraft = (o: Obstacle | undefined): ObstacleDraft =>
  o ? { heightFt: o.heightFt, distanceM: o.distanceM, note: o.note } : { heightFt: null, distanceM: null, note: '' };

/** Height without distance or distance without height: which one is missing. */
function obstacleMissing(o: ObstacleDraft): { height: boolean; distance: boolean } {
  const h = o.heightFt !== null;
  const d = o.distanceM !== null;
  return { height: d && !h, distance: h && !d };
}

/**
 * The obstacle to store, or none. Distances within half a metre of the old or the preset's are that one. Its
 * source stays only while the height and distance are unchanged.
 */
function obstacleFromDraft(o: ObstacleDraft, src: Obstacle | undefined, preset: Obstacle | undefined): Obstacle | undefined {
  if (o.heightFt === null || o.distanceM === null || o.heightFt < 0 || o.distanceM < 0) return undefined;
  // Back to the preset's figures (or a unit round trip of them) brings its source back too.
  const ref = [src, preset].find((x) => x && x.heightFt === o.heightFt && Math.abs(x.distanceM - o.distanceM!) < 0.5);
  const out: Obstacle = { heightFt: o.heightFt, distanceM: ref ? ref.distanceM : o.distanceM, note: o.note.trim() };
  if (ref?.source) out.source = ref.source;
  return out;
}

export interface AirfieldDraft {
  name: string;
  icao: string;
  elevationFt: number | null;
  station: string;
  stationName: string;
  onSite: boolean;
  stationNm: number | null;
  note: string;
  runways: RunwayDraft[];
}

let rowKey = 0;
export const newRunwayDraft = (): RunwayDraft => ({
  key: rowKey++,
  srcId: null,
  designator: '',
  headingDeg: null,
  bandDeg: 0,
  surface: 'paved',
  slopePct: null,
  toraM: null,
  ldaM: null,
  departure: obstacleDraft(undefined),
  approach: obstacleDraft(undefined),
});

export function runwayDraft(r: Runway): RunwayDraft {
  return {
    key: rowKey++,
    srcId: r.id,
    designator: r.designator,
    headingDeg: r.headingDeg,
    bandDeg: r.headingUncertaintyDeg,
    surface: r.surface,
    slopePct: r.slopePct,
    toraM: r.toraM,
    ldaM: r.ldaM,
    departure: obstacleDraft(r.departureObstacle),
    approach: obstacleDraft(r.approachObstacle),
  };
}

export function airfieldDraft(af: Airfield, presets: Airfield[]): AirfieldDraft {
  const origin = originOf(af, presets);
  return {
    name: af.name,
    icao: af.icao ?? '',
    elevationFt: af.elevationFt,
    station: af.metar?.icao ?? '',
    stationName: af.metar?.name ?? '',
    onSite: af.metar?.onSite ?? false,
    stationNm: af.metar?.distanceNm ?? null,
    note: af.source.find((s) => !s.url && !origin?.source.some((o) => o.text === s.text))?.text ?? '',
    runways: af.runways.map(runwayDraft),
  };
}

export function blankAirfieldDraft(): AirfieldDraft {
  return { name: '', icao: '', elevationFt: null, station: '', stationName: '', onSite: false, stationNm: null, note: '', runways: [newRunwayDraft()] };
}

const ICAO = /^[A-Z]{4}$/;

export interface AirfieldProblems {
  name: boolean;
  icao: boolean;
  station: boolean;
  /** Runway row keys with a problem, and which fields. */
  runways: Record<
    number,
    {
      designator: boolean;
      heading: boolean;
      duplicate: boolean;
      departure: { height: boolean; distance: boolean };
      approach: { height: boolean; distance: boolean };
    }
  >;
}

export function airfieldProblems(d: AirfieldDraft): AirfieldProblems {
  const runways: AirfieldProblems['runways'] = {};
  const seen = new Map<string, number>();
  for (const r of d.runways) seen.set(r.designator.trim().toUpperCase(), (seen.get(r.designator.trim().toUpperCase()) ?? 0) + 1);
  for (const r of d.runways) {
    const des = r.designator.trim().toUpperCase();
    const p = {
      designator: des === '',
      heading: r.headingDeg !== null && (r.headingDeg < 0 || r.headingDeg > 360),
      duplicate: des !== '' && (seen.get(des) ?? 0) > 1,
      departure: obstacleMissing(r.departure),
      approach: obstacleMissing(r.approach),
    };
    const obs = (o: { height: boolean; distance: boolean }) => o.height || o.distance;
    if (p.designator || p.heading || p.duplicate || obs(p.departure) || obs(p.approach)) runways[r.key] = p;
  }
  const icao = d.icao.trim().toUpperCase();
  const st = d.station.trim().toUpperCase();
  return { name: d.name.trim() === '', icao: icao !== '' && !ICAO.test(icao), station: st !== '' && !ICAO.test(st), runways };
}

export const airfieldHasProblems = (p: AirfieldProblems): boolean => p.name || p.icao || p.station || Object.keys(p.runways).length > 0;

/** Build the airfield to store from the form. `base` is the airfield the form started from. */
export function airfieldFromDraft(d: AirfieldDraft, base: Airfield, presets: Airfield[]): Airfield {
  const origin = originOf(base, presets);
  const note = d.note.trim();
  const st = d.station.trim().toUpperCase();
  const used = new Set<string>();
  const runways: Runway[] = d.runways.map((r) => {
    // A row from "Back to preset values" may name a runway the stored copy had removed: take it from the preset.
    const presetRw = r.srcId !== null ? origin?.runways.find((x) => x.id === r.srcId) : undefined;
    const src = (r.srcId !== null ? (base.runways.find((x) => x.id === r.srcId) ?? presetRw) : undefined) ?? null;
    const designator = r.designator.trim().toUpperCase();
    // Unit round trips (m to ft to m) are not changes.
    const toraM = snap(r.toraM !== null && r.toraM > 0 ? r.toraM : null, src?.toraM, 0.5);
    const ldaM = snap(r.ldaM !== null && r.ldaM > 0 ? r.ldaM : null, src?.ldaM, 0.5);
    const changedDd = !src || toraM !== src.toraM || ldaM !== src.ldaM;
    let id = src?.id ?? designator;
    for (let i = 2; used.has(id); i++) id = `${designator}-${i}`;
    used.add(id);
    const sameHeading = !!src && src.headingDeg === r.headingDeg;
    return {
      id,
      designator,
      headingDeg: r.headingDeg,
      headingUncertaintyDeg: Math.max(0, Math.min(180, r.bandDeg ?? 0)),
      headingNote: sameHeading ? src!.headingNote : '',
      surface: r.surface,
      slopePct: r.slopePct,
      slopeSignKnown: src && src.slopePct === r.slopePct ? src.slopeSignKnown : true,
      toraM,
      ldaM,
      // Figures the user typed are theirs to stand behind; unchanged figures keep their status.
      ddTrusted: changedDd ? toraM !== null && ldaM !== null : src!.ddTrusted,
      departureObstacle: obstacleFromDraft(r.departure, src?.departureObstacle, presetRw?.departureObstacle),
      approachObstacle: obstacleFromDraft(r.approach, src?.approachObstacle, presetRw?.approachObstacle),
      source: src?.source ?? [],
      flags: src?.flags ?? [],
    };
  });
  const inherited = origin ? origin.source : base.source.filter((s) => s.url);
  return {
    id: base.id,
    name: d.name.trim(),
    icao: d.icao.trim().toUpperCase() || null,
    elevationFt: d.elevationFt,
    metar: st ? { icao: st, name: d.stationName.trim() || st, onSite: d.onSite, distanceNm: d.onSite ? undefined : (d.stationNm ?? undefined) } : null,
    runways,
    source: [...(note ? [{ text: note }] : []), ...inherited],
    flags: base.flags,
    notes: base.notes,
    basedOn: base.basedOn,
  };
}

/** Same figures as the preset: nothing worth storing. */
export function airfieldSameAsPreset(af: Airfield, preset: Airfield): boolean {
  const key = (a: Airfield) =>
    JSON.stringify([
      a.name,
      a.icao,
      a.elevationFt,
      a.metar ? [a.metar.icao, a.metar.name, a.metar.onSite, a.metar.distanceNm ?? null] : null,
      a.runways.map((r) => [
        r.id,
        r.designator,
        r.headingDeg,
        r.headingUncertaintyDeg,
        r.surface,
        r.slopePct,
        r.slopeSignKnown,
        r.toraM,
        r.ldaM,
        r.ddTrusted,
        r.departureObstacle ?? null,
        r.approachObstacle ?? null,
      ]),
      a.source,
    ]);
  return key(af) === key(preset);
}

export function confirmAirfield(s: Pick<Saved, 'airfields'>, af: Airfield, presets: Airfield[]): { airfields: Airfield[]; id: string } {
  const origin = originOf(af, presets);
  const clean: Airfield = { ...af, preset: undefined };
  if (origin && airfieldSameAsPreset(clean, origin)) {
    return { airfields: s.airfields.filter((x) => x.id !== af.id), id: origin.id };
  }
  return { airfields: mergeById(s.airfields, [clean]), id: af.id };
}

// ---------------------------------------------------------------- migration

/**
 * Bring data saved by an earlier version up to date. Nothing the user saved is dropped:
 * - the propeller choice and the fuel card's planning burn, once kept per aircraft id, move into
 *   the aircraft itself (a preset gets a stored copy only if the value differs from the preset's);
 * - the setup keeps only ids that still exist.
 */
export function migrateSaved(s: Saved, presetAircraft: Aircraft[], presetAirfields: Airfield[]): Saved {
  let aircraft = s.aircraft;
  const list = () => effectiveList(presetAircraft, aircraft);
  const legacyIds = new Set([...Object.keys(s.variants), ...Object.keys(s.last.planningBurnUsgPerHr)]);
  for (const id of legacyIds) {
    const ac = list().find((a) => a.id === id);
    if (!ac) continue;
    const next: Aircraft = { ...ac, preset: undefined, fieldSources: undefined };
    if (id in s.variants) next.variantId = s.variants[id];
    if (id in s.last.planningBurnUsgPerHr) next.planningBurnUsgPerHr = s.last.planningBurnUsgPerHr[id];
    const mine = aircraft.some((a) => a.id === id);
    if (mine || !sameAsPreset(next, ac)) aircraft = mergeById(aircraft, [next]);
  }
  const airfields = s.airfields;
  const acIds = new Set(effectiveList(presetAircraft, aircraft).map((a) => a.id));
  const afIds = new Set(effectiveList(presetAirfields, airfields).map((a) => a.id));
  const setup: Setup = {
    aircraftId: s.setup.aircraftId !== null && acIds.has(s.setup.aircraftId) ? s.setup.aircraftId : null,
    airfieldId: s.setup.airfieldId !== null && afIds.has(s.setup.airfieldId) ? s.setup.airfieldId : null,
  };
  return {
    ...s,
    aircraft,
    airfields,
    setup,
    variants: {},
    last: {
      ...s.last,
      aircraftId: setup.aircraftId ?? s.last.aircraftId,
      airfieldId: setup.airfieldId ?? s.last.airfieldId,
      planningBurnUsgPerHr: {},
    },
  };
}

/** After a user aircraft or airfield is deleted: the setup falls back to its preset, or to none. */
export function setupAfterDelete(setup: Setup, deleted: { id: string; basedOn?: string }, kind: 'aircraft' | 'airfield', presetIds: string[]): Setup {
  const key = kind === 'aircraft' ? 'aircraftId' : 'airfieldId';
  if (setup[key] !== deleted.id) return setup;
  const back = presetIds.find((p) => p === (deleted.basedOn ?? deleted.id)) ?? null;
  return { ...setup, [key]: back };
}

// ---------------------------------------------------------------- wizard steps

export type SetupKind = 'aircraft' | 'airfield';
export type SetupStep = 'choose' | 'form';

export interface WizardStep {
  kind: SetupKind;
  step: SetupStep;
  /** The step being shown. */
  current: boolean;
  /** The step can be opened from the step list: one already done, the current one, or a Check step once something is chosen. */
  enabled: boolean;
}

/**
 * The step list of the setup wizard. The first run shows all four steps (aircraft, then airfield);
 * later the wizard for one kind shows its own two. `hasItem`: something is chosen (or confirmed),
 * so its Check step can open.
 */
export function wizardSteps(o: { firstRun: boolean; kind: SetupKind; step: SetupStep; hasItem: boolean }): WizardStep[] {
  const kinds: SetupKind[] = o.firstRun ? ['aircraft', 'airfield'] : [o.kind];
  return kinds.flatMap((kind) =>
    (['choose', 'form'] as const).map((step) => {
      const current = kind === o.kind && step === o.step;
      let enabled: boolean;
      if (kind !== o.kind) enabled = kind === 'aircraft'; // the aircraft is done before the airfield
      else enabled = step === 'choose' || current || o.hasItem;
      return { kind, step, current, enabled };
    }),
  );
}
