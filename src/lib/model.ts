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
  armIn: number;
  maxLb?: number;
  source: SourceNote[];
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

export interface PerfVariant {
  id: string;
  label: string;
  takeoff: TakeoffTable;
  cruise: CruiseRow[];
  cruiseRef: string;
  climb: ClimbRow[];
  climbRef: string;
  climbNote: string;
  notes: string[];
}

/** Take-off temperature correction from the manual: percent per stepF above standard, by pressure altitude. */
export interface TakeoffTempCorrection {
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

export interface PohCorrections {
  takeoffTemp: TakeoffTempCorrection | null;
  landingTemp: null; // no type in the app has one yet; the CAA factor is used instead
  landingHeadwind: LandingHeadwindCorrection | null;
}

/** Everything performance-related. Null on a type whose manual has not been transcribed. */
export interface TypePerf {
  variants: PerfVariant[];
  defaultVariantId: string;
  landing: LandingTable;
  corrections: PohCorrections;
  /** Speed used to scale the CAA tailwind factor ("tailwind of 10% of lift-off speed"). */
  tailwindRefSpeed: { kt: number; text: string; flag?: Flag };
  demonstratedCrosswind: { kt: number; text: string; flag?: Flag; lowerKt?: number; lowerText?: string } | null;
  cruiseSpeedUnit: 'mph' | 'kt';
}

export interface ReadyType {
  status: 'ready';
  id: string;
  name: string;
  mgwLb: number;
  mgwSource: SourceNote[];
  basicWeightIncludes: string;
  stations: Station[];
  fuel: FuelSystem;
  envelope: Envelope;
  perf: TypePerf | null;
  sources: SourceNote[];
  flags: Flag[];
}

export interface PendingType {
  status: 'pending';
  id: string;
  name: string;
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
  /** Default performance variant (for example propeller) for this airframe. */
  variantId?: string;
  source: SourceNote[];
  flags: Flag[];
  notes: string[];
  preset?: boolean;
  /** Set on a user copy of a preset: the copy replaces the preset in the lists. */
  basedOn?: string;
}

export type Surface = 'paved' | 'grass';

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
