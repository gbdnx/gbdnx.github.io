// Grumman American AA-1B Trainer / TR-2. Built directly from research/aa1b-poh.json, which was
// transcribed cell by cell from the 1979 reissue of the AA-1B owner's manual (AA1B-137-3). The FAA TCDS
// is used only where that manual is silent. Tests check the figures that matter against the printed values.

import poh from '../../../research/aa1b-poh.json';
import type { ClimbRateTable, ClimbRow, CruiseRow, Flag, PerfVariant, ReadyType, SourceNote, TakeoffTable, TypePerf } from '../../lib/model';
import { mphToKt } from '../../lib/units';

const POH: SourceNote = {
  text: 'Gulfstream American Owner\'s Manual, Model AA-1B Trainer and Tr2, AA1B-137-3 reissue (Jan 1979)',
  url: poh.sources['POH-1979'].url,
};
const TCDS: SourceNote = {
  text: 'FAA Type Certificate Data Sheet A11EA, Revision 13 (Dec 2013), AA-1B section',
  url: poh.sources['TCDS-A11EA-R13'].url,
};

const TO_VARIANTS = {
  climb: 'Trainer (climb prop, std)',
  cruise: 'TR-2 (cruise prop, std)',
} as const;

function takeoffTable(variantKey: string): TakeoffTable {
  const rows = poh.takeoff.rows.filter((r) => r.variant === variantKey);
  const paFt = [...new Set(rows.map((r) => r.pressure_altitude_ft))].sort((a, b) => a - b);
  const headwindKt = [...new Set(rows.map((r) => r.headwind_kt))].sort((a, b) => a - b);
  const totalFt = headwindKt.map((hw) =>
    paFt.map((pa) => {
      const r = rows.find((x) => x.headwind_kt === hw && x.pressure_altitude_ft === pa);
      if (!r) throw new Error(`AA-1B take-off table gap at ${hw} kt / ${pa} ft`);
      return r.total_to_clear_50ft_ft;
    }),
  );
  return { weightLb: poh.takeoff.conditions.weight_lb, paFt, headwindKt, totalFt, ref: 'POH 5-2 Figure 8' };
}

function cruiseRows(rows: typeof poh.cruise.Trainer_climb_prop_std.rows): CruiseRow[] {
  return rows.map((r) => ({
    altitudeFt: r.altitude_ft,
    rpm: r.rpm,
    percentPower: r.percent_power,
    tas: r.tas_mph,
    fuelFlowUsgPerHr: r.fuel_flow_usgph,
  }));
}

function climbRows(rows: number[][]): ClimbRow[] {
  // columns: altitude_ft, temp_F, ias_mph, roc_fpm, fuel_used_from_SL_usg
  return rows.map((r) => ({ altitudeFt: r[0], fuelFromSlUsg: r[4] }));
}

const climbNote = poh.rate_of_climb.notes_verbatim[1];

/** "1560 lb, flaps retracted, full throttle": the table's only weight. */
function weightOf(conditions: string): number {
  const m = /^(\d+) lb/.exec(conditions);
  if (!m) throw new Error(`AA-1B climb table: no weight in "${conditions}"`);
  return Number(m[1]);
}

// Rate of climb for the climb-out obstacle check. The manual gives no hot-day correction, so the table is
// entered at the density altitude. Note 3 (humidity can cost up to 100 fpm at sea level) is not applied,
// as the take-off table takes no account of humidity either.
function climbRate(rows: number[][], ref: string): ClimbRateTable {
  // columns: altitude_ft, temp_F, ias_mph, roc_fpm, fuel_used_from_SL_usg
  return {
    weightLb: weightOf(poh.rate_of_climb.conditions),
    rows: rows.map((r) => ({ paFt: r[0], iasKt: mphToKt(r[2]), rocFpm: r[3] })),
    hotDay: null,
    ref,
  };
}

// Cruise note 1 says the POH's range and endurance figures include take-off and climb. The app does not
// use those figures (it subtracts its own allowance), so the note is not shown.
const cruiseNotes = (notes: string[]) => notes.filter((n) => !n.startsWith('1. Range and endurance data include'));

const variants: PerfVariant[] = [
  {
    id: 'climb',
    label: 'Climb propeller, 71/53 (Trainer tables)',
    takeoff: takeoffTable(TO_VARIANTS.climb),
    cruise: cruiseRows(poh.cruise.Trainer_climb_prop_std.rows),
    cruiseRef: 'POH 5-5 Figure 11 (Trainer)',
    climb: climbRows(poh.rate_of_climb.Trainer_climb_prop_std),
    climbRef: 'POH 5-3 Figure 9 (Trainer)',
    climbNote,
    climbRate: climbRate(poh.rate_of_climb.Trainer_climb_prop_std, 'POH 5-3 Figure 9 (Trainer)'),
    notes: cruiseNotes(poh.cruise.Trainer_climb_prop_std.notes_verbatim),
  },
  {
    id: 'cruise',
    label: 'Cruise propeller, 71/57 (TR-2 tables)',
    takeoff: takeoffTable(TO_VARIANTS.cruise),
    cruise: cruiseRows(poh.cruise.TR2_cruise_prop_std.rows),
    cruiseRef: 'POH 5-4 Figure 10 (TR-2)',
    climb: climbRows(poh.rate_of_climb.TR2_cruise_prop_std),
    climbRef: 'POH 5-3 Figure 9 (TR-2)',
    climbNote,
    climbRate: climbRate(poh.rate_of_climb.TR2_cruise_prop_std, 'POH 5-3 Figure 9 (TR-2)'),
    notes: cruiseNotes(poh.cruise.TR2_cruise_prop_std.notes_verbatim),
  },
];

const env = poh.weight_and_balance.cg_envelope;
const stationsJson = poh.weight_and_balance.stations;
const seatArm = stationsJson[0].arm_in;
const baggage = stationsJson[1];

const crosswind = poh.airspeeds.demonstrated_crosswind;

const CROSSWIND_FLAG: Flag = {
  level: 'info',
  text: 'The POH gives no demonstrated crosswind. The app uses 18 mph from the TCDS.',
};

const flags: Flag[] = [
  CROSSWIND_FLAG,
  {
    level: 'info',
    text: 'The TCDS sets no minimum weight. The POH chart stops at 1100 lb and the app closes the envelope there.',
  },
];

const perf: TypePerf = {
  variants,
  defaultVariantId: 'climb',
  landing: {
    weightLb: poh.landing.conditions.weight_lb,
    paFt: poh.landing.rows.map((r) => r.pressure_altitude_ft),
    totalFt: poh.landing.rows.map((r) => r.total_distance_ft),
    groundRunFt: poh.landing.rows.map((r) => r.ground_run_ft),
    ref: 'POH 5-6 Figure 12',
  },
  corrections: {
    takeoffTemp: {
      // Note 2: "varies from 8% at sea level to 14% at 6000 feet for each 20 deg F above standard".
      pctByPaFt: [
        [0, 8],
        [6000, 14],
      ],
      perDegF: 20,
      ref: 'POH 5-2 Figure 8, note 2',
      text: poh.takeoff.notes_verbatim[1],
    },
    landingTemp: null,
    grassDry: null,
    landingHeadwind: {
      pct: 10,
      perKt: 5,
      maxCreditKt: 20,
      ref: 'POH 5-6 Figure 12, note 1',
      text: poh.landing.notes_verbatim[0],
    },
  },
  tailwindRefSpeed: {
    kt: mphToKt(60),
    text: 'POH 2-4 and 3-3 give rotation at 60 to 65 mph and no lift-off speed. The app uses 60 mph because it is the worst case with a tailwind.',
    flag: { level: 'info', text: 'The POH gives rotation at 60 to 65 mph and no lift-off speed. The tailwind factor uses 60 mph.' },
  },
  demonstratedCrosswind: {
    kt: mphToKt(crosswind.value_mph),
    text: 'TCDS',
    flag: CROSSWIND_FLAG,
  },
  cruiseSpeedUnit: 'mph',
};

export const AA1B: ReadyType = {
  status: 'ready',
  id: 'aa1b',
  name: 'Grumman AA-1B Trainer / TR-2',
  shortName: 'AA-1B',
  mgwLb: poh.limitations.max_weight_lb.value,
  mgwSource: [{ text: 'POH 4-1: 1560 lb', url: POH.url }],
  basicWeightIncludes: 'unusable fuel (2 US gal) and full oil.',
  stations: [
    { id: 'seat1', label: 'pilot', kind: 'seat', armIn: seatArm, source: [{ text: 'POH 4-5 Figure 7: both seats at 92.5 in' }] },
    { id: 'seat2', label: 'passenger', kind: 'seat', armIn: seatArm, source: [{ text: 'POH 4-5 Figure 7: both seats at 92.5 in' }] },
    {
      id: 'baggage',
      label: 'baggage',
      kind: 'baggage',
      armIn: baggage.arm_in,
      maxLb: baggage.max_lb ?? undefined,
      source: [{ text: 'POH 1-2 and 4-5 Figure 7: 120.0 in, max 100 lb (90 lb with the child seat fitted)' }],
    },
  ],
  fuel: {
    armIn: poh.fuel.arm_in.value,
    usableUsg: poh.fuel.capacity_total_usg.usable,
    totalUsg: poh.fuel.capacity_total_usg.total,
    lbPerUsg: poh.fuel.fuel_weight_lb_per_usg.value,
    source: [{ text: 'POH 1-3, 4-4 Figure 6 and 4-5 Figure 7: 24 US gal total, 22 usable, 84.5 in, 6 lb/US gal' }],
  },
  envelope: {
    vertices: env.vertices_weight_lb_arm_in.map((v) => [v[0], v[1]] as [number, number]),
    source: [{ text: 'POH 4-3 Figure 5 (chart only)' }, TCDS],
    notes: env.notes,
  },
  perf,
  sources: [POH, TCDS],
  flags,
};
