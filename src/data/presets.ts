// All preset aircraft and airfields, in one module so the set can be replaced wholesale.
// Every value comes from a named source (see research/aircraft.json, research/airfields.json and
// research/data-notes.md for the full trail). Nothing here is invented: unknown values are null and
// the UI asks for them.

import type { Aircraft, Airfield, Flag, Obstacle, Runway, SourceNote, Surface } from '../lib/model';
import { LITRES_PER_USG } from '../lib/units';

const ginfo = (id: number): SourceNote => ({
  text: 'UK CAA register (G-INFO), extract 25 Nov 2026: registration, type, serial, maximum take-off mass',
  url: `https://ginfoapi.caa.co.uk/api/aircraft/details/${id}`,
});

// Cessna R172E (T-41C) flight handbook D563-13, p3-5 sample loading problem: licensed empty weight
// 1443 lb, moment/1000 54.1; oil 19 lb, moment/1000 -0.4. Same airframe arms as TCDS A18EU (seats 36
// and 70, baggage 95, fuel 47.8 against 48). The T-41C has a fixed-pitch propeller, the FR172E a
// constant-speed one.
const R172E_HANDBOOK: SourceNote = {
  text: 'Cessna R172E (Air Force Model T-41C) Flight Handbook, D563-13, p3-5 sample loading problem',
  url: 'https://data.ntsb.gov/Docket/Document/docBLOB?ID=40205132&FileExtension=.PDF&FileName=Cessna+Model+R172E+Flight+Handbook-Master.PDF',
};
const PROP_DCM: Flag = {
  level: 'unverified',
  text: 'G-INFO gives a McCauley 1A101/DCM6948 propeller. The app defaults to its cruise table. Check which table each aircraft\'s manual has.',
};

export const PRESET_AIRCRAFT: Aircraft[] = [
  {
    id: 'g-bdnx',
    registration: 'G-BDNX',
    typeId: 'aa1b',
    basicWeightLb: 1097.8,
    basicArmIn: 73.54,
    basicMomentLbIn: 80730,
    variantId: 'climb',
    // 23 L/h planning burn: the POH's O-235-C2C fuel flows understate the O-235-L2C's burn.
    planningBurnUsgPerHr: 23 / LITRES_PER_USG,
    preset: true,
    source: [
      {
        text:
          'Weight and CG schedule, Planeweighs report PWL 8490: weighed 13 Jul 2004 at Fowlmere; schedule reissued 27 Oct 2009 with the datum corrected to 50.00 in forward of the firewall front face (weight unchanged). Basic weight 1097.8 lb at 73.54 in, moment 80,730 lb.in, including unusable fuel (2 US gal at 84.5 in) and full oil (6 qt, 10.8 lb at 39.0 in).',
      },
      ginfo(3734),
    ],
    flags: [
      {
        level: 'info',
        text: 'G-INFO gives a McCauley 1A105/SCM7154 propeller (71/54). The POH has tables for the 71/53 climb and 71/57 cruise propellers. The app defaults to the climb-propeller tables.',
      },
      {
        level: 'info',
        text: 'G-INFO lists a Lycoming O-235-L2C engine. There\'s no flight manual supplement for it. The app uses the POH tables for the 108 hp O-235-C2C.',
      },
      { level: 'info', text: 'The weight control sheet has no entries after the 2004 weighing.' },
    ],
    notes: ['Grumman AA-1B, serial AA1B-0590, built 1975. G-INFO MTOM 708 kg.'],
    fieldSources: {
      basic: 'Weight and CG schedule PWL 8490, reissued 27 Oct 2009: 1097.8 lb at 73.54 in, moment 80,730 lb.in.',
      variant: 'G-INFO gives a McCauley 1A105/SCM7154 propeller (71/54). The POH has tables for the 71/53 climb and 71/57 cruise propellers.',
      planningBurn: 'Planning figure for the O-235-L2C engine. The POH fuel flows are for the 108 hp O-235-C2C.',
    },
  },
  {
    id: 'g-atrm',
    registration: 'G-ATRM',
    typeId: 'f150f',
    variantId: 'dcm6948',
    basicWeightLb: 1049,
    basicArmIn: 32.37,
    basicMomentLbIn: null,
    preset: true,
    source: [ginfo(1135)],
    flags: [{ level: 'placeholder', text: 'Basic weight comes from the example aircraft in the 1969 Cessna 150 manual (1038 lb empty plus 11 lb oil). Enter G-ATRM\'s own weight schedule under Change aircraft.' }, PROP_DCM],
    notes: ['Reims Cessna F150F, serial 0053, built 1966. G-INFO MTOM 726 kg.'],
    fieldSources: { variant: PROP_DCM.text },
  },
  {
    id: 'g-awuj',
    registration: 'G-AWUJ',
    typeId: 'f150h',
    variantId: 'dcm6948',
    basicWeightLb: 1049,
    basicArmIn: 32.37,
    basicMomentLbIn: null,
    preset: true,
    source: [ginfo(1716)],
    flags: [{ level: 'placeholder', text: 'Basic weight comes from the example aircraft in the 1969 Cessna 150 manual (1038 lb empty plus 11 lb oil). Enter G-AWUJ\'s own weight schedule under Change aircraft.' }, PROP_DCM],
    notes: ['Reims Cessna F150H, serial 0332, built 1968. G-INFO MTOM 726 kg.'],
    fieldSources: { variant: PROP_DCM.text },
  },
  {
    id: 'g-aszu',
    registration: 'G-ASZU',
    typeId: 'c150e',
    basicWeightLb: 1049,
    basicArmIn: 32.37,
    basicMomentLbIn: null,
    preset: true,
    source: [ginfo(956)],
    flags: [{ level: 'placeholder', text: 'Basic weight comes from the example aircraft in the 1969 Cessna 150 manual (1038 lb empty plus 11 lb oil). Enter G-ASZU\'s own weight schedule under Change aircraft.' }],
    notes: ['Cessna 150E, serial 150-61152, built 1965. G-INFO MTOM 726 kg.'],
  },
  {
    id: 'g-awcn',
    registration: 'G-AWCN',
    typeId: 'fr172e',
    basicWeightLb: 1462,
    basicArmIn: null,
    basicMomentLbIn: 53700,
    preset: true,
    source: [ginfo(1549), R172E_HANDBOOK],
    flags: [{ level: 'placeholder', text: 'Basic weight comes from the example aircraft in the Cessna R172E (T-41C) flight handbook (1443 lb empty plus 19 lb oil). That aircraft has a fixed-pitch propeller. Enter G-AWCN\'s own weight schedule under Change aircraft.' }],
    notes: ['Reims Cessna FR172E Rocket, serial 0020, built 1968. G-INFO MTOM 1134 kg.'],
  },
];

// ---------------------------------------------------------------- airfields

const AWC: SourceNote = { text: 'METAR station position: aviationweather.gov', url: 'https://aviationweather.gov/' };

/**
 * Heading band for headings taken from a designator: +/-5 deg for the designator's rounding to 10 deg,
 * plus about 1 deg of magnetic variation (METAR winds are true, designators are magnetic).
 */
const DESIGNATOR_BAND = 6;

function designatorRunway(
  id: string,
  surface: Runway['surface'],
  extra: Partial<Runway> & Pick<Runway, 'source'>,
): Runway {
  const num = parseInt(id, 10);
  return {
    id,
    designator: id,
    headingDeg: num * 10,
    headingUncertaintyDeg: DESIGNATOR_BAND,
    headingNote: `Heading ${String(num * 10).padStart(3, '0')} from the designator (magnetic).`,
    surface,
    slopePct: null,
    slopeSignKnown: true,
    toraM: null,
    ldaM: null,
    ddTrusted: false,
    flags: [],
    ...extra,
  };
}

function aipRunway(
  id: string,
  trueDeg: number,
  surface: Runway['surface'],
  toraM: number | null,
  ldaM: number | null,
  source: SourceNote[],
  extra: Partial<Runway> = {},
): Runway {
  return {
    id,
    designator: id,
    headingDeg: trueDeg,
    headingUncertaintyDeg: 0,
    headingNote: `True bearing ${trueDeg.toFixed(2)}°.`,
    surface,
    slopePct: null,
    slopeSignKnown: true,
    toraM,
    ldaM,
    ddTrusted: toraM !== null && ldaM !== null,
    source,
    flags: [],
    ...extra,
  };
}

const ESHOTT_POOLEYS: SourceNote = {
  text: 'Pooleys Flight Guide plate for Eshott, revised 16 May 2024 (runway lengths)',
  url: 'https://www.pooleys.com/media/12764/eshott_cropped.pdf',
};
const ESHOTT_OSM: SourceNote = {
  text: 'Tarmac runway headings from OpenStreetMap (Nov 2026). OpenStreetMap labels the cross runway 08/26, but the operator and Pooleys call it 07/25.',
  url: 'https://www.openstreetmap.org/',
};
/** Tracing error in the OpenStreetMap runway outline, degrees. */
const OSM_BAND = 1;
const ESHOTT_DD: SourceNote = { text: 'Unlicensed: no declared distances published. The app uses the full length for TORA and LDA.' };
const ESHOTT_OP: SourceNote = {
  text: 'Eshott Airfield pilot information (elevation, circuit, boundary fence, runway lengths except grass 07/25)',
  url: 'https://eshottairfield.com/pilot-info',
};
const ESHOTT_ORDERS: SourceNote = {
  text: 'Older flying order book, undated, mentions 2018 (obstacles)',
  url: 'https://purple-aviation-8na2.squarespace.com/flying-orders',
};

const EGCM_AIP: SourceNote = {
  text: 'UK AIP AD 2.EGCM, AIRAC 26 Nov 2026',
  url: 'https://www.aurora.nats.co.uk/htmlAIP/Publications/2026-11-26-AIRAC/html/eAIP/EG-AD-2.EGCM-en-GB.html',
};
const EGNV_AIP: SourceNote = {
  text: 'UK AIP AD 2.EGNV, AIRAC 26 Nov 2026',
  url: 'https://www.aurora.nats.co.uk/htmlAIP/Publications/2026-11-26-AIRAC/html/eAIP/EG-AD-2.EGNV-en-GB.html',
};
const EGCJ_AIP: SourceNote = {
  text: 'UK AIP AD 2.EGCJ, AIRAC 26 Nov 2026 (matches the Sherburn Aero Club table)',
  url: 'https://www.aurora.nats.co.uk/htmlAIP/Publications/2026-11-26-AIRAC/html/eAIP/EG-AD-2.EGCJ-en-GB.html',
};
const EGNC_OP: SourceNote = { text: 'Carlisle Lake District Airport airfield information (runways, slope)', url: 'https://carlisleairport.co.uk/airfield-information/' };
const EGNC_AIP_2023: SourceNote = {
  text: 'Superseded UK AIP AD 2.EGNC, AIRAC 28 Dec 2023, the last to carry Carlisle',
  url: 'https://www.aurora.nats.co.uk/htmlAIP/Publications/2023-12-28-AIRAC/html/eAIP/EG-AD-2.EGNC-en-GB.html',
};
const KIRK_OP: SourceNote = { text: 'Kirkbride Airfield information page (runway, elevation)', url: 'https://kirkbrideairfield.weebly.com/airfield-info.html' };

const SHERBURN_0624: Flag = {
  level: 'unverified',
  text: 'Published 06/24 distances do not add up against the displaced thresholds (06: TORA 723, LDA 676; 24: TORA 696, LDA 703). The lower TORA (696 m) and lower LDA (676 m) are used for both directions until the club confirms.',
};

const SHERBURN_0119: Flag = {
  level: 'unverified',
  text: 'The AIP gives a 28 m displaced threshold at each end of 01/19, but publishes LDA 553 m for 01 (equal to its TORA) and 525 m for 19. The lower 525 m is used for both until the club confirms.',
};

// ---------------------------------------------------------------- Eshott runways
// Lengths in metres, one line per runway direction: the Pooleys plate (revised 16 May 2024) and the operator's
// pilot information page agree on 610 m tarmac 01/19, 550 m grass 01/19 and 500 m tarmac 07/25. Grass 07/25
// (400 m) is on the Pooleys plate only.
// Eshott is unlicensed and publishes no declared distances, so TORA and LDA are the full length.
// Null makes the app ask the pilot. Slope isn't published.
// Tarmac headings are TRUE bearings from the OpenStreetMap runway trace (Overpass, Nov 2026), +/-1 deg for
// tracing error. The grass strips aren't in OpenStreetMap: their headings come from the designators.
// ---------------------------------------------------------------- Eshott obstacles
// research/eshott-obstacles.md has the measurements and the derivation. Each physical runway end has one
// obstacle, which is the climb-out obstacle for the opposite direction and the approach obstacle for its own.
// Height above the runway end: the higher of the EA LIDAR height (flown 10 Dec 2018, leaf-off) plus 10 ft for
// tree growth and the older flying orders' figure. Distance: the nearer of the LIDAR distance and a Google Maps
// measurement. Beyond the 25 (and 25G) end the LIDAR has only 4-5 ft bales; farm machinery of unknown height
// is parked there, so there is no default and the runway carries a note instead.
const EA_LIDAR: SourceNote = {
  text: 'Environment Agency LIDAR Composite 1 m first-return DSM and DTM, survey flown 10 Dec 2018. Contains Environment Agency information © Environment Agency and/or database right (Open Government Licence v3.0).',
  url: 'https://environment.data.gov.uk/spatialdata/lidar-composite-digital-surface-model-first-return-dsm-1m/wcs',
};
const ESHOTT_END_OBSTACLE: Record<'01' | '19' | '07' | '01G' | '19G' | '07G', Obstacle> = {
  '01': {
    heightFt: 35,
    distanceM: 89.8,
    note: 'trees',
    source: 'Older flying orders: 35 ft at about 90 m. EA LIDAR (Dec 2018): 22 ft at 90 m, 32 ft with 10 ft for growth. Google Maps: about 90 m.',
  },
  '19': {
    heightFt: 37,
    distanceM: 414.3,
    note: 'trees',
    source: 'EA LIDAR (Dec 2018): nothing over 1 m until 27 ft trees at 414 m, 37 ft with 10 ft for growth.',
  },
  '07': {
    heightFt: 25,
    distanceM: 55,
    note: 'trees',
    source: 'Older flying orders: 20 to 25 ft at about 55 m. EA LIDAR (Dec 2018): wood edge on the centreline at 61 m, 15 ft, 25 ft with 10 ft for growth. Google Maps: trees at about 100 m.',
  },
  '01G': {
    heightFt: 39,
    distanceM: 162.9,
    note: 'trees',
    source: 'EA LIDAR (Dec 2018): 29 ft at 163 m, 39 ft with 10 ft for growth.',
  },
  '19G': {
    heightFt: 40,
    distanceM: 395,
    note: 'trees',
    source: 'EA LIDAR (Dec 2018): 30 ft trees at 395 m, 40 ft with 10 ft for growth.',
  },
  '07G': {
    heightFt: 25,
    distanceM: 65.6,
    note: 'trees',
    source: 'EA LIDAR (Dec 2018): 15 ft at 66 m, 25 ft with 10 ft for growth.',
  },
};
const MACHINERY_CLIMB: Flag = { level: 'info', text: 'Farm machinery may be parked past the far end. Enter its height as the climb-out obstacle.' };
const MACHINERY_APPROACH: Flag = { level: 'info', text: 'Farm machinery may be parked before the threshold. Enter its height as the approach obstacle.' };

/** Per direction: the far end's obstacle under the climb-out, this end's under the approach. */
const ESHOTT_OBSTACLES: Record<string, Pick<Runway, 'departureObstacle' | 'approachObstacle' | 'flags'>> = {
  '01': { departureObstacle: ESHOTT_END_OBSTACLE['19'], approachObstacle: ESHOTT_END_OBSTACLE['01'], flags: [] },
  '19': { departureObstacle: ESHOTT_END_OBSTACLE['01'], approachObstacle: ESHOTT_END_OBSTACLE['19'], flags: [] },
  '07': { approachObstacle: ESHOTT_END_OBSTACLE['07'], flags: [MACHINERY_CLIMB] },
  '25': { departureObstacle: ESHOTT_END_OBSTACLE['07'], flags: [MACHINERY_APPROACH] },
  '01G': { departureObstacle: ESHOTT_END_OBSTACLE['19G'], approachObstacle: ESHOTT_END_OBSTACLE['01G'], flags: [] },
  '19G': { departureObstacle: ESHOTT_END_OBSTACLE['01G'], approachObstacle: ESHOTT_END_OBSTACLE['19G'], flags: [] },
  '07G': { approachObstacle: ESHOTT_END_OBSTACLE['07G'], flags: [MACHINERY_CLIMB] },
  '25G': { departureObstacle: ESHOTT_END_OBSTACLE['07G'], flags: [MACHINERY_APPROACH] },
};

const ESHOTT_RUNWAYS: { id: string; designator: string; surface: Surface; toraM: number | null; ldaM: number | null; trueDeg?: number }[] = [
  { id: '01', designator: '01', surface: 'paved', toraM: 610, ldaM: 610, trueDeg: 8.7 },
  { id: '19', designator: '19', surface: 'paved', toraM: 610, ldaM: 610, trueDeg: 188.7 },
  { id: '07', designator: '07', surface: 'paved', toraM: 500, ldaM: 500, trueDeg: 70.8 },
  { id: '25', designator: '25', surface: 'paved', toraM: 500, ldaM: 500, trueDeg: 250.8 },
  { id: '01G', designator: '01G', surface: 'grass', toraM: 550, ldaM: 550 },
  { id: '19G', designator: '19G', surface: 'grass', toraM: 550, ldaM: 550 },
  { id: '07G', designator: '07G', surface: 'grass', toraM: 400, ldaM: 400 },
  { id: '25G', designator: '25G', surface: 'grass', toraM: 400, ldaM: 400 },
];

export const PRESET_AIRFIELDS: Airfield[] = [
  {
    id: 'eshott',
    name: 'Eshott',
    icao: null,
    elevationFt: 197,
    metar: { icao: 'EGNT', name: 'Newcastle', onSite: false, distanceNm: 15 },
    preset: true,
    runways: ESHOTT_RUNWAYS.map((r) =>
      designatorRunway(r.id, r.surface, {
        designator: r.designator,
        toraM: r.toraM,
        ldaM: r.ldaM,
        ddTrusted: r.toraM !== null && r.ldaM !== null,
        source: [ESHOTT_POOLEYS, ...(r.id.startsWith('07G') || r.id.startsWith('25G') ? [] : [ESHOTT_OP]), ESHOTT_DD, ...(r.trueDeg !== undefined ? [ESHOTT_OSM] : []), EA_LIDAR],
        ...ESHOTT_OBSTACLES[r.id],
        ...(r.trueDeg !== undefined
          ? {
              headingDeg: r.trueDeg,
              headingUncertaintyDeg: OSM_BAND,
              headingNote: `True bearing ${r.trueDeg.toFixed(1)}° from the runway as drawn on OpenStreetMap.`,
            }
          : {}),
      }),
    ),
    source: [ESHOTT_POOLEYS, ESHOTT_OP, ESHOTT_DD, ESHOTT_ORDERS, ESHOTT_OSM, EA_LIDAR, AWC],
    flags: [],
    notes: [
      'PPR 01670 787 881.',
      'Circuits: left-hand on 01 and 25, right-hand on 19 and 07.',
      'Be above 20 ft at the boundary fences (operator page).',
      'Obstacles: EA LIDAR height (Dec 2018) plus 10 ft for tree growth, or the older flying orders\' figure if higher. The grass runway ends are taken from aerial photos and could be up to 30 m out.',
    ],
  },
  {
    id: 'leeds-east',
    name: 'Leeds East',
    icao: 'EGCM',
    elevationFt: 29,
    metar: { icao: 'EGNM', name: 'Leeds Bradford', onSite: false, distanceNm: 17 },
    preset: true,
    runways: [
      aipRunway('06', 54.67, 'paved', 1799, 1692, [EGCM_AIP], {
        slopePct: -0.01,
        flags: [
          {
            level: 'unverified',
            text: 'The AIP gives LDA 1711 m for 06 but also a 134 m displaced threshold. The app uses 1692 m (the 1826 m runway minus 134 m) until the operator confirms.',
          },
        ],
      }),
      aipRunway('24', 234.68, 'paved', 1711, 1711, [EGCM_AIP], { slopePct: 0.01 }),
    ],
    source: [EGCM_AIP, AWC],
    flags: [],
    notes: ['PPR for all movements. The AIP\'s intersection departures are not in the app.'],
  },
  {
    id: 'kirkbride',
    name: 'Kirkbride',
    icao: null,
    elevationFt: 38,
    metar: { icao: 'EGOM', name: 'Spadeadam', onSite: false, distanceNm: 25 },
    preset: true,
    runways: [
      designatorRunway('10', 'paved', { source: [KIRK_OP] }),
      designatorRunway('28', 'paved', { source: [KIRK_OP] }),
    ],
    source: [KIRK_OP, AWC],
    flags: [
      { level: 'unverified', text: 'No declared distances published. The operator lists an unlicensed 1280 x 46 m asphalt runway.' },
      { level: 'unverified', text: 'Elevation: the operator gives 38 ft and one database 16 ft.' },
      { level: 'unverified', text: 'The app leaves out a grass 05/23 that only one third party mentions.' },
    ],
    notes: ['Treat as PPR.'],
  },
  {
    id: 'carlisle',
    name: 'Carlisle Lake District',
    icao: 'EGNC',
    elevationFt: 190,
    metar: { icao: 'EGOM', name: 'Spadeadam', onSite: false, distanceNm: 11 },
    preset: true,
    runways: [
      aipRunway('06', 59.75, 'paved', null, null, [EGNC_OP, EGNC_AIP_2023], {
        slopePct: 0.75,
        slopeSignKnown: false,
        flags: [
          { level: 'unverified', text: 'The only distances are from the superseded 2023 AIP: TORA 1690 m, LDA 1490 m.' },
        ],
      }),
      aipRunway('24', 239.77, 'paved', null, null, [EGNC_OP, EGNC_AIP_2023], {
        slopePct: 0.75,
        slopeSignKnown: false,
        flags: [
          { level: 'unverified', text: 'The only distances are from the superseded 2023 AIP: TORA 1690 m, LDA 1446 m.' },
        ],
      }),
      aipRunway('01', 1.23, 'paved', null, null, [EGNC_OP, EGNC_AIP_2023], {
        flags: [{ level: 'unverified', text: 'The only distances are from the superseded 2023 AIP: TORA 761 m, LDA 761 m.' }],
      }),
      aipRunway('19', 181.23, 'paved', null, null, [EGNC_OP, EGNC_AIP_2023], {
        flags: [{ level: 'unverified', text: 'The only distances are from the superseded 2023 AIP: TORA 883 m, LDA 762 m.' }],
      }),
    ],
    source: [EGNC_OP, EGNC_AIP_2023, AWC],
    flags: [
      {
        level: 'unverified',
        text: '06/24 slope: the operator gives 0.75% but sources disagree on its direction. The app penalises it both ways.',
      },
    ],
    notes: ['PPR. Hours 0900 to 1700 local.'],
  },
  {
    id: 'teesside',
    name: 'Teesside International',
    icao: 'EGNV',
    elevationFt: 120,
    metar: { icao: 'EGNV', name: 'Teesside', onSite: true },
    preset: true,
    runways: [
      aipRunway('05', 47.44, 'paved', 2291, 2291, [EGNV_AIP]),
      aipRunway('23', 227.46, 'paved', 2291, 2290, [EGNV_AIP]),
    ],
    source: [EGNV_AIP],
    flags: [
      {
        level: 'unverified',
        text: 'Slope: the AIP entry ("1: 7516") looks like a data-entry error (7516 ft is the runway length). Threshold elevations suggest about 0.02%.',
      },
    ],
    notes: ['PPR and handling for all visiting aircraft. Class D.'],
  },
  {
    id: 'sherburn',
    name: 'Sherburn-in-Elmet',
    icao: 'EGCJ',
    elevationFt: 26,
    metar: { icao: 'EGNM', name: 'Leeds Bradford', onSite: false, distanceNm: 17 },
    preset: true,
    runways: [
      aipRunway('01', 8.06, 'grass', 553, 525, [EGCJ_AIP], { flags: [SHERBURN_0119] }),
      aipRunway('19', 188.06, 'grass', 553, 525, [EGCJ_AIP], { flags: [SHERBURN_0119] }),
      aipRunway('06', 58.46, 'grass', 696, 676, [EGCJ_AIP], { flags: [SHERBURN_0624] }),
      aipRunway('24', 238.46, 'grass', 696, 676, [EGCJ_AIP], { flags: [SHERBURN_0624] }),
      aipRunway('10', 103.23, 'paved', 612, 612, [EGCJ_AIP]),
      aipRunway('28', 283.23, 'paved', 799, 612, [EGCJ_AIP]),
      aipRunway('10G', 103.25, 'grass', 622, 622, [EGCJ_AIP]),
      aipRunway('28G', 283.26, 'grass', 622, 622, [EGCJ_AIP]),
    ],
    source: [EGCJ_AIP, AWC],
    flags: [],
    notes: ['Power lines and pylons 258 m south of the 01 threshold and a mast 830 m from the 28 threshold.'],
  },
];
