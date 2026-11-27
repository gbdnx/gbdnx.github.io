// Data model. A TYPE holds everything from the flight manual (envelope, stations, fuel, tables,
// corrections). An AIRCRAFT holds what belongs to one airframe (registration, basic weight and
// arm from its weighing schedule). Calculation code reads only these structures: nothing about any
// particular type is hard-coded in src/lib.

export interface SourceNote {
  text: string;
  url?: string;
}

export type FlagLevel = 'unverified' | 'placeholder' | 'info';

export interface Flag {
  level: FlagLevel;
  text: string;
}

export type StationKind = 'seat' | 'baggage';

export interface Station {
  id: string;
  label: string;
  kind: StationKind;
  /** Null when no source publishes the arm: each aircraft must supply it (Aircraft.stationArms). */
  armIn: number | null;
  maxLb?: number;
  source: SourceNote[];
}

/** A limit on the sum of several stations (for example two baggage areas, 120 lb together). */
export interface CombinedLimit {
  id: string;
  label: string;
  stationIds: string[];
  maxLb: number;
}

export interface Envelope {
  /** Polygon vertices as [weight lb, arm in], in order around the boundary. */
  vertices: [number, number][];
  source: SourceNote[];
  notes: string[];
}

export interface FuelSystem {
  armIn: number;
  /** Usable fuel only. Unusable fuel is part of the basic weight. */
  usableUsg: number;
  /** Total tank capacity, usable and unusable. Shown in the setup; no calculation uses it. */
  totalUsg?: number;
  lbPerUsg: number;
  source: SourceNote[];
}

export interface TakeoffTable {
  /** The only weight the table is for. */
  weightLb: number;
  /** Pressure altitude breakpoints, ascending. */
  paFt: number[];
  /** Headwind breakpoints in knots, ascending, starting at 0. */
  headwindKt: number[];
  /** Total distance to clear 50 ft: totalFt[headwindIndex][paIndex]. */
  totalFt: number[][];
  ref: string;
}

export interface LandingTable {
  weightLb: number;
  paFt: number[];
  /** Total distance from 50 ft, per pressure altitude. */
  totalFt: number[];
  /**
   * Ground run (or ground roll) per pressure altitude, the same rows as totalFt. Null when the manual gives
   * none: the approach obstacle check then can't be done.
   */
  groundRunFt: number[] | null;
  ref: string;
}

export interface CruiseRow {
  altitudeFt: number;
  rpm: number;
  percentPower: number;
  tas: number;
  fuelFlowUsgPerHr: number;
}

export interface ClimbRow {
  altitudeFt: number;
  /** Fuel used from sea level to this altitude, including any taxi allowance the manual states. */
  fuelFromSlUsg: number;
}

/** One row of the manual's rate-of-climb table (standard temperature at that altitude). */
export interface ClimbRateRow {
  /** Pressure altitude, ft. */
  paFt: number;
  /** Climb speed the table is flown at, knots indicated. */
  iasKt: number;
  rocFpm: number;
}

/** The manual's rate-of-climb table, used for the climb-out obstacle check. */
export interface ClimbRateTable {
  /** The only weight the table is for. Lighter weights get no credit. */
  weightLb: number;
  /** Ascending pressure altitude. */
  rows: ClimbRateRow[];
  /**
   * The manual's hot-day correction: subtract `fpmPerStep` for each `stepF` above standard. Null when the
   * manual has none: the table is then entered at the density altitude.
   */
  hotDay: { fpmPerStep: number; stepF: number; ref: string } | null;
  ref: string;
}

export interface PerfVariant {
  id: string;
  label: string;
  takeoff: TakeoffTable;
  cruise: CruiseRow[];
  cruiseRef: string;
  climb: ClimbRow[];
  climbRef: string;
  climbNote: string;
  /** Null when the manual's rate-of-climb figures are not available. */
  climbRate: ClimbRateTable | null;
  notes: string[];
}

/** Temperature correction from the manual: percent per `perDegF` above standard, by pressure altitude. */
export interface TempCorrection {
  /** [pressure altitude ft, percent] points, ascending. Linear between, clamped at the ends. */
  pctByPaFt: [number, number][];
  perDegF: number;
  ref: string;
  text: string;
}

export interface LandingHeadwindCorrection {
  /** Percent reduction of total distance per `perKt` knots of headwind. */
  pct: number;
  perKt: number;
  /** Headwind above this earns no further credit (the manual gives no upper bound; set conservatively). */
  maxCreditKt: number;
  ref: string;
  text: string;
}

/** Dry-grass factors from the manual (applied to the total distance). */
export interface GrassCorrection {
  takeoff: number | null;
  landing: number | null;
  ref: string;
  text: string;
}

export interface PohCorrections {
  takeoffTemp: TempCorrection | null;
  landingTemp: TempCorrection | null;
  landingHeadwind: LandingHeadwindCorrection | null;
  /** Dry grass only. Wet grass has no manual figure in any type here, so the CAA factor applies. */
  grassDry: GrassCorrection | null;
}

/** Everything performance-related. Null on a type whose manual has not been transcribed. */
export interface TypePerf {
  variants: PerfVariant[];
  defaultVariantId: string;
  /** Null when the manual's landing table is not available for this type. */
  landing: LandingTable | null;
  corrections: PohCorrections;
  /** Speed used to scale the CAA tailwind factor ("tailwind of 10% of lift-off speed"). */
  tailwindRefSpeed: { kt: number; text: string; flag?: Flag };
  demonstratedCrosswind: { kt: number; text: string; flag?: Flag; lowerKt?: number; lowerText?: string } | null;
  cruiseSpeedUnit: 'mph' | 'kt';
}

/**
 * A utility category with limits of its own, on a type certified in both categories. Absent on a
 * utility-only type (its envelope and maximum weight are already the utility limits) and on a
 * normal-only type.
 */
export interface Utility {
  envelope: Envelope;
  maxWeightLb: number;
  /** Stations that must carry nothing in the utility category. */
  emptyStationIds: string[];
}

export interface ReadyType {
  status: 'ready';
  id: string;
  name: string;
  /** Short name for one-line summaries. */
  shortName?: string;
  mgwLb: number;
  mgwSource: SourceNote[];
  basicWeightIncludes: string;
  stations: Station[];
  combinedLimits?: CombinedLimit[];
  fuel: FuelSystem;
  envelope: Envelope;
  perf: TypePerf | null;
  utility?: Utility;
  sources: SourceNote[];
  flags: Flag[];
}

export interface PendingType {
  status: 'pending';
  id: string;
  name: string;
  shortName?: string;
  pendingNote: string;
  sources: SourceNote[];
  flags: Flag[];
}

export type AircraftType = ReadyType | PendingType;

export interface Aircraft {
  id: string;
  registration: string;
  typeId: string;
  /** Basic (empty) weight as on the weighing schedule. Null when not known. */
  basicWeightLb: number | null;
  basicArmIn: number | null;
  /** If the schedule states a moment, it is used for totals in preference to weight x arm. */
  basicMomentLbIn: number | null;
  /**
   * Station arms for this airframe, inches. Required where the type gives none; elsewhere an
   * override of the type's arm (from this aircraft's weight schedule).
   */
  stationArms?: Record<string, number>;
  /** Overrides of the type's figures for this airframe. Absent: the type's own. */
  mgwLb?: number;
  fuelArmIn?: number;
  fuelUsableUsg?: number;
  fuelTotalUsg?: number;
  /** Default performance variant (for example propeller) for this airframe. */
  variantId?: string;
  /**
   * Planning fuel burn, US gal per hour. Endurance uses the higher of this and the cruise table's
   * fuel flow. Null or absent: the table only.
   */
  planningBurnUsgPerHr?: number | null;
  source: SourceNote[];
  flags: Flag[];
  notes: string[];
  preset?: boolean;
  /** Set on a user copy of a preset: the copy replaces the preset in the lists. */
  basedOn?: string;
  /** Presets only: where single figures come from, shown in the aircraft setup. */
  fieldSources?: Partial<Record<'basic' | 'variant' | 'planningBurn', string>>;
}

export type Surface = 'paved' | 'grass';

/** An obstacle on the extended centreline, entered by the pilot. */
export interface Obstacle {
  /** Height above the runway end (climb-out) or threshold (approach) elevation, ft. */
  heightFt: number;
  /** Distance along the extended centreline from the runway end (climb-out) or the threshold (approach), m. */
  distanceM: number;
  /** What it is, for example trees. */
  note: string;
  /** Where a preset's figures come from. Dropped when the pilot changes the height or distance. */
  source?: string;
}

export interface Runway {
  id: string;
  designator: string;
  /** Heading of the runway direction in degrees TRUE (METAR winds are true). Null if unknown. */
  headingDeg: number | null;
  /** +/- degrees. Wind components are taken at the worst heading inside this band. */
  headingUncertaintyDeg: number;
  headingNote: string;
  surface: Surface;
  /** Percent, positive = uphill in the direction of this runway. Null = not known. */
  slopePct: number | null;
  /** False when a slope is known but its direction is not: it is then applied as a penalty both ways. */
  slopeSignKnown: boolean;
  toraM: number | null;
  ldaM: number | null;
  /** False: distances are shown for reference only and the user must enter them. */
  ddTrusted: boolean;
  /** Beyond the far end of the runway, under the climb-out. Absent: none entered. */
  departureObstacle?: Obstacle;
  /** Before this runway's threshold, under the approach. Absent: none entered. */
  approachObstacle?: Obstacle;
  source: SourceNote[];
  flags: Flag[];
}

export interface MetarStation {
  icao: string;
  name: string;
  /** True only when the station is the airfield itself. */
  onSite: boolean;
  distanceNm?: number;
}

export interface Airfield {
  id: string;
  name: string;
  icao: string | null;
  elevationFt: number | null;
  metar: MetarStation | null;
  runways: Runway[];
  source: SourceNote[];
  flags: Flag[];
  notes: string[];
  preset?: boolean;
  basedOn?: string;
}

export const isReady = (t: AircraftType | undefined | null): t is ReadyType => !!t && t.status === 'ready';
