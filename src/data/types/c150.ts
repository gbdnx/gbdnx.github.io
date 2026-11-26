// Cessna 150E, Reims F150F and Reims F150H. Built from research/c150-poh.json: weight and balance
// limits from FAA TCDS 3A19 and A13EU; performance only where the notes say a table belongs to the
// model. Nothing is borrowed from a neighbouring model unless the research file says so, and then it
// carries a note saying so.

import data from '../../../research/c150-poh.json';
import type { ClimbRow, CruiseRow, Flag, PerfVariant, ReadyType, SourceNote, Station, TakeoffTable, TypePerf, Utility } from '../../lib/model';
import { mphToKt } from '../../lib/units';

const T3A19: SourceNote = { text: 'FAA TCDS 3A19, Revision 50 (2017), Cessna 150 series', url: data.sources['TCDS-3A19-R50'].url };
const TA13EU: SourceNote = { text: 'FAA TCDS A13EU, Revision 16 (2019), Reims F150 series', url: data.sources['TCDS-A13EU-R16'].url };
const NTSB_150H: SourceNote = {
  text: '1968 Cessna 150 owner\'s manual Figure 5-3 (take-off, climb, landing), page image in NTSB docket ERA21LA271',
  url: data.sources['NTSB-ERA21LA271'].url,
};
const OM1969: SourceNote = { text: '1969 Cessna 150 owner\'s manual (cruise table, propeller 1A101/DCM6948)', url: data.sources['OM-1969'].url };
const OCR1966: SourceNote = { text: '1966 Cessna 150 owner\'s manual D326-13 (OCR text only)', url: data.sources['ML-D326-13'].url };

const wb = data.weight_and_balance;
const seatArm = wb.stations.find((s) => s.item.startsWith('Pilot and passenger'))!.arm_in!;
const fuelArm = data.fuel.arm_in.value;
const usable = data.fuel.standard.usable_usg;
const lbPerUsg = data.fuel.fuel_weight_lb_per_usg.value;
const baggageE = wb.stations.find((s) => s.item.startsWith('Baggage (150E'))!;

const seats: Station[] = [
  { id: 'seat1', label: 'pilot', kind: 'seat', armIn: seatArm, source: [{ text: 'TCDS 3A19 p3-4, A13EU p2-3: seats at +39' }] },
  { id: 'seat2', label: 'passenger', kind: 'seat', armIn: seatArm, source: [{ text: 'TCDS 3A19 p3-4, A13EU p2-3: seats at +39' }] },
];

const fuel = {
  armIn: fuelArm,
  usableUsg: usable,
  totalUsg: data.fuel.standard.total_usg,
  lbPerUsg,
  source: [{ text: 'TCDS 3A19 p3, A13EU p2-3: standard tanks 26 US gal, 22.5 usable, +42 in. 6 lb/US gal from the manual\'s loading data.' }],
};

const envelope = {
  vertices: wb.cg_envelope.vertices_weight_lb_arm_in.map((v) => [v[0], v[1]] as [number, number]),
  source: [T3A19, TA13EU],
  notes: wb.cg_envelope.notes,
};

// Utility category only: the envelope above is the utility envelope and 1600 lb the utility maximum.
// Placard (approved_manoeuvres): spins with a slow deceleration entry, none with flaps extended.
const utility = (source: SourceNote): Utility => ({
  envelope: null,
  maxWeightLb: null,
  emptyStationIds: [],
  spins: { status: 'approved', flapsUp: true, source: [source] },
});
const spinFlag = (ref: string): Flag => ({
  level: 'info',
  text: `Spins are approved with a slow deceleration entry. Intentional spins with flaps extended are prohibited (placard, ${ref}).`,
});
// approved_manoeuvres.note: the AD was seen only as an index line, so the app names it and nothing more.
const adFlag: Flag = { level: 'unverified', text: 'Check the aircraft\'s AD status for spins (AD 2009-10-09).' };

const basicIncludes =
  'unusable fuel (21 lb at +40) and full oil (6 qt, 11 lb at -13.5).';

const commonFlags: Flag[] = [
  { level: 'unverified', text: 'Demonstrated crosswind: none in the TCDS or the manuals we have.' },
  { level: 'info', text: 'Standard tanks only (22.5 US gal usable).' },
  { level: 'info', text: 'The TCDS sets no minimum weight. The 1969 manual\'s chart stops at 1100 lb and the app closes the envelope there.' },
];

// Baggage for the F150F and F150H: two areas, 120 lb together, no published arm.
const baggageFH: Station[] = [
  {
    id: 'bag1',
    label: 'baggage area 1',
    kind: 'baggage',
    armIn: null,
    maxLb: 120,
    source: [{ text: 'Not published: take it from the weight schedule.' }],
  },
  {
    id: 'bag2',
    label: 'baggage area 2',
    kind: 'baggage',
    armIn: null,
    maxLb: 40,
    source: [{ text: 'Not published: take it from the weight schedule.' }],
  },
];
const baggageFHLimit = [{ id: 'bagTotal', label: 'baggage areas 1 and 2 together', stationIds: ['bag1', 'bag2'], maxLb: wb.baggage_combined_max_lb.value }];
const baggageFlag: Flag = {
  level: 'placeholder',
  text: 'Baggage arms aren\'t published. Enter them from the weight schedule.',
};

// ---------------------------------------------------------------- performance (F150F, F150H)

const toTbl = data.takeoff.tables[0];
function takeoffTable(): TakeoffTable {
  const paFt = [...new Set(toTbl.rows.map((r) => r.pressure_altitude_ft))].sort((a, b) => a - b);
  const headwindKt = [...new Set(toTbl.rows.map((r) => r.headwind_kt))].sort((a, b) => a - b);
  const totalFt = headwindKt.map((hw) =>
    paFt.map((pa) => {
      const r = toTbl.rows.find((x) => x.headwind_kt === hw && x.pressure_altitude_ft === pa);
      if (!r) throw new Error(`C150 take-off table gap at ${hw} kt / ${pa} ft`);
      return r.total_to_clear_50ft_ft;
    }),
  );
  return { weightLb: data.takeoff.conditions.weight_lb, paFt, headwindKt, totalFt, ref: 'Owner\'s manual Figure 5-3, take-off distance' };
}

const cruiseTbl = data.cruise.tables.find((t) => t.propeller_basis === 'McCauley 1A101/DCM6948')!;
const cruiseRows: CruiseRow[] = cruiseTbl.rows.map((r) => ({
  altitudeFt: r.altitude_ft,
  rpm: r.rpm,
  percentPower: r.percent_bhp,
  tas: r.tas_mph,
  fuelFlowUsgPerHr: r.fuel_flow_usgph,
}));

const climbOf = (rows: (number | null)[][]): ClimbRow[] =>
  rows.filter((r) => r[4] !== null).map((r) => ({ altitudeFt: r[0] as number, fuelFromSlUsg: r[4] as number }));

const climbNote = data.rate_of_climb.notes_verbatim[1];

function variant(climb: ClimbRow[], climbRef: string): PerfVariant {
  return {
    id: 'dcm6948',
    label: 'Propeller McCauley 1A101/DCM6948',
    takeoff: takeoffTable(),
    cruise: cruiseRows,
    cruiseRef: 'Owner\'s manual Figure 5-4 (1969 page image)',
    climb,
    climbRef,
    climbNote,
    notes: cruiseTbl.notes_verbatim,
  };
}

const ldgTbl = data.landing.tables[0];
const toNotes = toTbl.notes_verbatim;
const ldNotes = ldgTbl.notes_verbatim;

function perf(landing: boolean, climb: ClimbRow[], climbRef: string): TypePerf {
  return {
    variants: [variant(climb, climbRef)],
    defaultVariantId: 'dcm6948',
    landing: landing
      ? {
          weightLb: data.landing.conditions.weight_lb,
          paFt: ldgTbl.rows.map((r) => r.pressure_altitude_ft),
          totalFt: ldgTbl.rows.map((r) => r.total_to_clear_50ft_ft),
          ref: 'Owner\'s manual Figure 5-3, landing distance',
        }
      : null,
    corrections: {
      // "Increase the distances 10% for each 35 F increase in temperature above standard"
      takeoffTemp: { pctByPaFt: [[0, 10], [7500, 10]], perDegF: 35, ref: 'Figure 5-3 take-off note 1', text: toNotes[0] },
      // "Increase the distance by 10% for each 60 F temperature increase above standard"
      landingTemp: landing ? { pctByPaFt: [[0, 10], [7500, 10]], perDegF: 60, ref: 'Figure 5-3 landing note 2', text: ldNotes[1] } : null,
      // "Decrease the distances shown by 10% for each 4 knots of headwind"
      landingHeadwind: landing ? { pct: 10, perKt: 4, maxCreditKt: 20, ref: 'Figure 5-3 landing note 1', text: ldNotes[0] } : null,
      // Dry grass: take-off +7% of total, landing +20% of total
      grassDry: { takeoff: 1.07, landing: landing ? 1.2 : null, ref: 'Figure 5-3 take-off note 2, landing note 3', text: `${toNotes[1]} ${landing ? ldNotes[2] : ''}`.trim() },
    },
    tailwindRefSpeed: {
      kt: mphToKt(50),
      text: 'The check list lifts the nose wheel at 50 MPH and gives no lift-off speed. 50 MPH, the lowest figure, is used: it gives the largest tailwind factor.',
      flag: { level: 'unverified', text: 'The manual gives no lift-off speed. The tailwind factor assumes 50 mph.' },
    },
    demonstratedCrosswind: null,
    cruiseSpeedUnit: 'mph',
  };
}

const cruiseFlag: Flag = {
  level: 'unverified',
  text: 'Cruise table: from the 1969 manual. The 1968 manual\'s OCR shows the same values where legible.',
};

export const C150E: ReadyType = {
  status: 'ready',
  id: 'c150e',
  name: 'Cessna 150E',
  shortName: 'C150E',
  mgwLb: data.limitations.max_weight_lb.value,
  mgwSource: [T3A19],
  basicWeightIncludes: basicIncludes,
  stations: [
    ...seats,
    {
      id: 'baggage',
      label: 'baggage',
      kind: 'baggage',
      armIn: baggageE.arm_in,
      maxLb: baggageE.max_lb,
      source: [{ text: 'TCDS 3A19 p3: maximum baggage 120 lb at +65 (150D, 150E)' }],
    },
  ],
  fuel,
  envelope,
  perf: null,
  utility: utility(T3A19),
  sources: [T3A19],
  flags: [
    { level: 'placeholder', text: 'No performance data: we don\'t have the 1965 Cessna 150E owner\'s manual.' },
    spinFlag('TCDS 3A19 Note 2(3)'),
    adFlag,
    ...commonFlags,
  ],
};

export const F150F: ReadyType = {
  status: 'ready',
  id: 'f150f',
  name: 'Reims F150F',
  shortName: 'F150F',
  mgwLb: data.limitations.max_weight_lb.value,
  mgwSource: [TA13EU],
  basicWeightIncludes: basicIncludes,
  stations: [...seats, ...baggageFH],
  combinedLimits: baggageFHLimit,
  fuel,
  envelope,
  perf: perf(false, climbOf(data.rate_of_climb['150F'].rows), 'Owner\'s manual Figure 5-3, climb (1966 OCR, partial)'),
  // TCDS A13EU's placard covers the F150G to F150K only. The US 150F placard (TCDS 3A19) is the same airframe's.
  utility: utility(T3A19),
  sources: [TA13EU, OCR1966, NTSB_150H, OM1969],
  flags: [
    baggageFlag,
    {
      level: 'unverified',
      text: 'Take-off table: every cell in the 1966 manual\'s OCR text matches the 1968 table. The app uses the 1968 table. Nobody has checked it against a 1966 page image.',
    },
    { level: 'placeholder', text: 'No landing table found for the F150F.' },
    { level: 'unverified', text: 'Climb table (1966 OCR) gives fuel used at 5000 ft only. Enter the climb allowance for other altitudes.' },
    cruiseFlag,
    {
      level: 'unverified',
      text: 'Spins are approved with a slow deceleration entry. Intentional spins with flaps extended are prohibited (US 150F placard, TCDS 3A19 Note 2(3)). TCDS A13EU gives no placard for the F150F.',
    },
    adFlag,
    ...commonFlags,
  ],
};

export const F150H: ReadyType = {
  status: 'ready',
  id: 'f150h',
  name: 'Reims F150H',
  shortName: 'F150H',
  mgwLb: data.limitations.max_weight_lb.value,
  mgwSource: [TA13EU],
  basicWeightIncludes: basicIncludes,
  stations: [...seats, ...baggageFH],
  combinedLimits: baggageFHLimit,
  fuel,
  envelope,
  perf: perf(true, climbOf(data.rate_of_climb['150H'].rows), 'Owner\'s manual Figure 5-3, climb'),
  utility: utility(TA13EU),
  sources: [TA13EU, NTSB_150H, OM1969],
  flags: [baggageFlag, cruiseFlag, spinFlag('TCDS A13EU Note 2(2)'), adFlag, ...commonFlags],
};
