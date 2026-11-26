// Grumman American AA-1B Trainer / TR-2. Built directly from research/aa1b-poh.json, which was
// transcribed cell by cell from the 1975 owner's manual and checked against the 1979 reissue. Tests
// check the figures that matter against the printed values.

import poh from '../../../research/aa1b-poh.json';
import type { ClimbRow, CruiseRow, Flag, PerfVariant, ReadyType, SourceNote, TakeoffTable, TypePerf } from '../../lib/model';
import { mphToKt } from '../../lib/units';

const POH: SourceNote = {
  text: 'Grumman American AA-1B Trainer and Tr2 Owner\'s Manual, AA1B-137-3 (May 1975); tables identical in the Jan 1979 reissue',
  url: poh.sources['POH-1975'].url,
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
  return { weightLb: poh.takeoff.conditions.weight_lb, paFt, headwindKt, totalFt, ref: poh.takeoff.ref };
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
    notes: cruiseNotes(poh.cruise.TR2_cruise_prop_std.notes_verbatim),
  },
];

const env = poh.weight_and_balance.cg_envelope;
const stationsJson = poh.weight_and_balance.stations;
const seatArm = stationsJson[0].arm_in;
const baggage = stationsJson[1];

const crosswind = poh.airspeeds.demonstrated_crosswind;

const CROSSWIND_FLAG: Flag = {
  level: 'unverified',
  text: 'Demonstrated crosswind: the TCDS gives 18 mph for the AA-1B but the POH gives none and mentions 13 mph elsewhere (the AA-1A figure). Check the placard or UK supplement.',
};

const flags: Flag[] = [
  CROSSWIND_FLAG,
  {
    level: 'info',
    text: 'No source gives the envelope below 1300 lb. The POH chart stops at 1100 lb (forward 75.0 in, aft 80.0 in) and the app closes it there.',
  },
];

const perf: TypePerf = {
  variants,
  defaultVariantId: 'climb',
  landing: {
    weightLb: poh.landing.conditions.weight_lb,
    paFt: poh.landing.rows.map((r) => r.pressure_altitude_ft),
    totalFt: poh.landing.rows.map((r) => r.total_distance_ft),
    ref: poh.landing.ref,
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
    text: 'POH 2-4 and 3-3 give rotation at 60 to 65 MPH and no lift-off speed. 60 MPH, the lowest figure, is used: it gives the largest tailwind factor.',
    flag: { level: 'unverified', text: 'The POH gives no lift-off speed. The tailwind factor assumes 60 mph.' },
  },
  demonstratedCrosswind: {
    kt: mphToKt(crosswind.value_mph),
    text: 'TCDS',
    flag: CROSSWIND_FLAG,
    lowerKt: mphToKt(13),
    lowerText: 'POH',
  },
  cruiseSpeedUnit: 'mph',
};

export const AA1B: ReadyType = {
  status: 'ready',
  id: 'aa1b',
  name: 'Grumman AA-1B Trainer / TR-2',
  mgwLb: poh.limitations.max_weight_lb.value,
  mgwSource: [POH, TCDS],
  basicWeightIncludes: 'unusable fuel (2 US gal) and full oil.',
  stations: [
    { id: 'seat1', label: 'pilot', kind: 'seat', armIn: seatArm, source: [{ text: 'POH 4-5; TCDS p5: both seats at 92.5 in' }] },
    { id: 'seat2', label: 'passenger', kind: 'seat', armIn: seatArm, source: [{ text: 'POH 4-5; TCDS p5: both seats at 92.5 in' }] },
    {
      id: 'baggage',
      label: 'baggage',
      kind: 'baggage',
      armIn: baggage.arm_in,
      maxLb: baggage.max_lb ?? undefined,
      source: [{ text: 'POH 1-2, 4-5; TCDS p5: 120.0 in, max 100 lb (90 lb with the optional child seat fitted)' }],
    },
  ],
  fuel: {
    armIn: poh.fuel.arm_in.value,
    usableUsg: poh.fuel.capacity_total_usg.usable,
    lbPerUsg: poh.fuel.fuel_weight_lb_per_usg.value,
    source: [{ text: 'POH 1-3, 4-4, 4-5; TCDS p5: 24 US gal total, 22 usable, 84.5 in, 6 lb/US gal' }],
  },
  envelope: {
    vertices: env.vertices_weight_lb_arm_in.map((v) => [v[0], v[1]] as [number, number]),
    source: [TCDS, { text: 'POH 4-3 Figure 5' }],
    notes: env.notes,
  },
  perf,
  sources: [POH, TCDS],
  flags,
};
