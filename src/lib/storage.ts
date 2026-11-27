// Local storage, export and import. No backend: everything stays in the browser unless the user
// exports a file.

import type { Aircraft, Airfield, Flag, Obstacle, Runway, SourceNote } from './model';
import { DEFAULT_UNITS, type Units } from './units';
import { DEFAULT_WIND_METHOD, GUST_MODES, SECTOR_MODES, type GustMode, type SectorMode, type WindMethod } from './wind';

export const STORAGE_KEY = 'gbdnx.v1';
export const EXPORT_KIND = 'gbdnx-user-data';

export type Theme = 'system' | 'dark' | 'light';

export const TABS = ['wb', 'perf', 'fuel', 'manage'] as const;
export type TabId = (typeof TABS)[number];

/** The aircraft and airfield the user has confirmed in the setup. Null: not confirmed yet. */
export interface Setup {
  aircraftId: string | null;
  airfieldId: string | null;
}

export interface LastInputs {
  /** Kept equal to setup.aircraftId and setup.airfieldId so an older cached version still finds them. */
  aircraftId: string | null;
  airfieldId: string | null;
  runwayId: string | null;
  /** Station weights in lb, by station id. */
  loads: Record<string, number | null>;
  fuelUsg: number | null;
  wet: boolean;
  soft: boolean;
  grassLong: boolean;
  cruiseAltFt: number | null;
  cruiseRpm: number | null;
  reserveMin: number;
  /** Null = use the climb table's figure. */
  allowanceUsg: number | null;
  /**
   * Legacy: planning fuel burn entered on the fuel card, US gal/h, by aircraft id. Read only to
   * migrate it into the aircraft (src/lib/setup.ts); always empty after loading.
   */
  planningBurnUsgPerHr: Record<string, number | null>;
}

export interface Saved {
  v: 1;
  units: Units;
  theme: Theme;
  /** The tab last shown. */
  tab: TabId;
  /** How crosswind and tailwind use the gust and a varying sector. Absent in older saves: the default. */
  windMethod: WindMethod;
  /** The user's own aircraft and airfields: confirmed changes to presets, copies and custom ones. */
  aircraft: Aircraft[];
  airfields: Airfield[];
  setup: Setup;
  /** Legacy: performance variant per aircraft id. Migrated into the aircraft; always empty after loading. */
  variants: Record<string, string>;
  last: LastInputs;
}

export const DEFAULT_LAST: LastInputs = {
  aircraftId: null,
  airfieldId: null,
  runwayId: null,
  loads: {},
  fuelUsg: null,
  wet: false,
  soft: false,
  grassLong: false,
  cruiseAltFt: null,
  cruiseRpm: null,
  reserveMin: 45,
  allowanceUsg: null,
  planningBurnUsgPerHr: {},
};

export function defaultSaved(): Saved {
  return {
    v: 1,
    units: { ...DEFAULT_UNITS },
    theme: 'system',
    tab: 'wb',
    windMethod: { ...DEFAULT_WIND_METHOD },
    aircraft: [],
    airfields: [],
    setup: { aircraftId: null, airfieldId: null },
    variants: {},
    last: { ...DEFAULT_LAST, loads: {}, planningBurnUsgPerHr: {} },
  };
}

// ------------------------------------------------------------ validation helpers

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown, max = 500): string | null => (typeof x === 'string' && x.length <= max ? x : null);
const numOrNull = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const bool = (x: unknown, d: boolean): boolean => (typeof x === 'boolean' ? x : d);
const positiveOrNull = (x: unknown): number | null => {
  const n = numOrNull(x);
  return n !== null && n > 0 ? n : null;
};
const positiveOrUndef = (x: unknown): number | undefined => positiveOrNull(x) ?? undefined;

function sources(x: unknown): SourceNote[] {
  if (!Array.isArray(x)) return [];
  return x
    .filter(isObj)
    .map((s) => ({ text: str(s.text, 2000) ?? '', url: str(s.url, 2000) ?? undefined }))
    .filter((s) => s.text !== '' && (!s.url || /^https?:\/\//.test(s.url)));
}

function flags(x: unknown): Flag[] {
  if (!Array.isArray(x)) return [];
  const levels = ['unverified', 'placeholder', 'info'];
  return x
    .filter(isObj)
    .filter((f) => levels.includes(f.level as string) && typeof f.text === 'string')
    .map((f) => ({ level: f.level as Flag['level'], text: (f.text as string).slice(0, 2000) }));
}

const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 2000)) : []);

function stationArms(x: unknown): Record<string, number> | undefined {
  if (!isObj(x)) return undefined;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(x)) if (k.length <= 50 && typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  return Object.keys(out).length ? out : undefined;
}

export function validateAircraft(x: unknown): Aircraft | null {
  if (!isObj(x)) return null;
  const id = str(x.id, 100);
  const registration = str(x.registration, 20);
  const typeId = str(x.typeId, 50);
  if (!id || !registration || !typeId) return null;
  const basicWeightLb = numOrNull(x.basicWeightLb);
  if (basicWeightLb !== null && basicWeightLb <= 0) return null;
  return {
    id,
    registration,
    typeId,
    basicWeightLb,
    basicArmIn: numOrNull(x.basicArmIn),
    basicMomentLbIn: numOrNull(x.basicMomentLbIn),
    stationArms: stationArms(x.stationArms),
    variantId: str(x.variantId, 50) ?? undefined,
    planningBurnUsgPerHr: positiveOrNull(x.planningBurnUsgPerHr),
    mgwLb: positiveOrUndef(x.mgwLb),
    fuelArmIn: numOrNull(x.fuelArmIn) ?? undefined,
    fuelUsableUsg: positiveOrUndef(x.fuelUsableUsg),
    fuelTotalUsg: positiveOrUndef(x.fuelTotalUsg),
    source: sources(x.source),
    flags: flags(x.flags),
    notes: strings(x.notes),
    basedOn: str(x.basedOn, 100) ?? undefined,
  };
}

/** An obstacle needs a height and a distance, both zero or more. Anything else is dropped. */
function obstacle(x: unknown): Obstacle | undefined {
  if (!isObj(x)) return undefined;
  const heightFt = numOrNull(x.heightFt);
  const distanceM = numOrNull(x.distanceM);
  if (heightFt === null || distanceM === null || heightFt < 0 || distanceM < 0) return undefined;
  const source = str(x.source, 1000) ?? undefined;
  return { heightFt, distanceM, note: str(x.note, 100) ?? '', ...(source ? { source } : {}) };
}

function validateRunway(x: unknown): Runway | null {
  if (!isObj(x)) return null;
  const id = str(x.id, 50);
  const designator = str(x.designator, 20);
  if (!id || !designator) return null;
  const surface = x.surface === 'grass' ? 'grass' : x.surface === 'paved' ? 'paved' : null;
  if (!surface) return null;
  const heading = numOrNull(x.headingDeg);
  const toraM = numOrNull(x.toraM);
  const ldaM = numOrNull(x.ldaM);
  return {
    id,
    designator,
    headingDeg: heading !== null && heading >= 0 && heading <= 360 ? heading : null,
    headingUncertaintyDeg: Math.max(0, Math.min(180, numOrNull(x.headingUncertaintyDeg) ?? 0)),
    headingNote: str(x.headingNote, 1000) ?? '',
    surface,
    slopePct: numOrNull(x.slopePct),
    slopeSignKnown: bool(x.slopeSignKnown, true),
    toraM: toraM !== null && toraM > 0 ? toraM : null,
    ldaM: ldaM !== null && ldaM > 0 ? ldaM : null,
    ddTrusted: bool(x.ddTrusted, false),
    departureObstacle: obstacle(x.departureObstacle),
    approachObstacle: obstacle(x.approachObstacle),
    source: sources(x.source),
    flags: flags(x.flags),
  };
}

export function validateAirfield(x: unknown): Airfield | null {
  if (!isObj(x)) return null;
  const id = str(x.id, 100);
  const name = str(x.name, 100);
  if (!id || !name) return null;
  const runways = Array.isArray(x.runways) ? x.runways.map(validateRunway).filter((r): r is Runway => !!r) : [];
  let metar: Airfield['metar'] = null;
  if (isObj(x.metar) && typeof x.metar.icao === 'string' && /^[A-Z]{4}$/.test(x.metar.icao)) {
    metar = {
      icao: x.metar.icao,
      name: str(x.metar.name, 100) ?? x.metar.icao,
      onSite: bool(x.metar.onSite, false),
      distanceNm: numOrNull(x.metar.distanceNm) ?? undefined,
    };
  }
  return {
    id,
    name,
    icao: str(x.icao, 4),
    elevationFt: numOrNull(x.elevationFt),
    metar,
    runways,
    source: sources(x.source),
    flags: flags(x.flags),
    notes: strings(x.notes),
    basedOn: str(x.basedOn, 100) ?? undefined,
  };
}

// ------------------------------------------------------------ load / save

export function parseSaved(raw: string | null): Saved {
  const d = defaultSaved();
  if (!raw) return d;
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    return d;
  }
  if (!isObj(x) || x.v !== 1) return d;
  const u = isObj(x.units) ? x.units : {};
  d.units = {
    weight: u.weight === 'lb' ? 'lb' : 'kg',
    fuel: u.fuel === 'l' ? 'l' : 'usg',
    distance: u.distance === 'ft' ? 'ft' : 'm',
  };
  d.theme = x.theme === 'dark' || x.theme === 'light' ? x.theme : 'system';
  d.tab = (TABS as readonly unknown[]).includes(x.tab) ? (x.tab as TabId) : 'wb';
  const wm = isObj(x.windMethod) ? x.windMethod : {};
  d.windMethod = {
    gust: (GUST_MODES as readonly unknown[]).includes(wm.gust) ? (wm.gust as GustMode) : DEFAULT_WIND_METHOD.gust,
    sector: (SECTOR_MODES as readonly unknown[]).includes(wm.sector) ? (wm.sector as SectorMode) : DEFAULT_WIND_METHOD.sector,
  };
  d.aircraft = Array.isArray(x.aircraft) ? x.aircraft.map(validateAircraft).filter((a): a is Aircraft => !!a) : [];
  d.airfields = Array.isArray(x.airfields) ? x.airfields.map(validateAirfield).filter((a): a is Airfield => !!a) : [];
  if (isObj(x.variants)) for (const [k, v] of Object.entries(x.variants)) if (typeof v === 'string') d.variants[k] = v;
  if (isObj(x.setup)) d.setup = parseSetup(x.setup);
  if (isObj(x.last)) {
    const l = x.last;
    const loads: Record<string, number | null> = {};
    if (isObj(l.loads)) for (const [k, v] of Object.entries(l.loads)) loads[k] = numOrNull(v);
    const burns: Record<string, number | null> = {};
    if (isObj(l.planningBurnUsgPerHr)) {
      for (const [k, v] of Object.entries(l.planningBurnUsgPerHr)) {
        // A cleared entry (null) is kept; anything else must be a positive number.
        if (v === null) burns[k] = null;
        else if (positiveOrNull(v) !== null) burns[k] = v as number;
      }
    }
    d.last = {
      aircraftId: str(l.aircraftId, 100),
      airfieldId: str(l.airfieldId, 100),
      runwayId: str(l.runwayId, 50),
      loads,
      fuelUsg: numOrNull(l.fuelUsg),
      wet: bool(l.wet, false),
      soft: bool(l.soft, false),
      grassLong: bool(l.grassLong, false),
      cruiseAltFt: numOrNull(l.cruiseAltFt),
      cruiseRpm: numOrNull(l.cruiseRpm),
      reserveMin: numOrNull(l.reserveMin) ?? 45,
      allowanceUsg: numOrNull(l.allowanceUsg),
      planningBurnUsgPerHr: burns,
    };
    // Saved before the setup existed: what was selected then counts as confirmed.
    if (!isObj(x.setup)) d.setup = { aircraftId: d.last.aircraftId, airfieldId: d.last.airfieldId };
  }
  return d;
}

function parseSetup(x: Record<string, unknown>): Setup {
  return { aircraftId: str(x.aircraftId, 100), airfieldId: str(x.airfieldId, 100) };
}

export function loadSaved(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Saved {
  try {
    return parseSaved(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return defaultSaved();
  }
}

export function save(s: Saved, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): boolean {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------ export / import

export interface ExportFile {
  kind: typeof EXPORT_KIND;
  v: 1;
  exportedAt: string;
  aircraft: Aircraft[];
  airfields: Airfield[];
  /** Absent in files from before the setup existed. */
  setup?: Setup;
}

export function makeExport(s: Saved, now = new Date()): ExportFile {
  return {
    kind: EXPORT_KIND,
    v: 1,
    exportedAt: now.toISOString(),
    aircraft: s.aircraft,
    airfields: s.airfields,
    setup: { ...s.setup },
  };
}

export type ImportResult =
  | { ok: true; aircraft: Aircraft[]; airfields: Airfield[]; setup: Setup | null; skipped: number }
  | { ok: false; reason: 'not-json' | 'wrong-kind' };

export function parseImport(text: string): ImportResult {
  let x: unknown;
  try {
    x = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json' };
  }
  if (!isObj(x) || x.kind !== EXPORT_KIND || x.v !== 1) return { ok: false, reason: 'wrong-kind' };
  const rawA = Array.isArray(x.aircraft) ? x.aircraft : [];
  const rawF = Array.isArray(x.airfields) ? x.airfields : [];
  const aircraft = rawA.map(validateAircraft).filter((a): a is Aircraft => !!a);
  const airfields = rawF.map(validateAirfield).filter((a): a is Airfield => !!a);
  // Files from earlier versions may carry runway entries: they are ignored.
  const setup = isObj(x.setup) ? parseSetup(x.setup) : null;
  return { ok: true, aircraft, airfields, setup, skipped: rawA.length + rawF.length - aircraft.length - airfields.length };
}

/** Items in `incoming` replace items with the same id; the rest are appended. */
export function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const out = existing.slice();
  for (const it of incoming) {
    const i = out.findIndex((e) => e.id === it.id);
    if (i >= 0) out[i] = it;
    else out.push(it);
  }
  return out;
}

/**
 * The list a user picks from: presets, except those a user copy replaces (`basedOn`), then the
 * user's own items.
 */
export function effectiveList<T extends { id: string; basedOn?: string }>(presets: T[], user: T[]): T[] {
  const replaced = new Set(user.map((u) => u.basedOn).filter(Boolean));
  const userIds = new Set(user.map((u) => u.id));
  return [...presets.filter((p) => !replaced.has(p.id) && !userIds.has(p.id)), ...user];
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
