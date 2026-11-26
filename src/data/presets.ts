// All preset aircraft and airfields, in one module so the set can be replaced wholesale.
// Every value comes from a named source (see research/aircraft.json, research/airfields.json and
// research/data-notes.md for the full trail). Nothing here is invented: unknown values are null and
// the UI asks for them.

import type { Aircraft, Airfield, Flag, Runway, SourceNote } from '../lib/model';

const ginfo = (id: number): SourceNote => ({
  text: 'UK CAA register (G-INFO), extract 25 Nov 2026: registration, type, serial, maximum take-off mass',
  url: `https://ginfoapi.caa.co.uk/api/aircraft/details/${id}`,
});

const CESSNA_PLACEHOLDER: Flag = {
  level: 'placeholder',
  text: 'Placeholder: enter your weighing figures. G-INFO publishes no empty weight or CG for this aircraft.',
};
const PROP_DCM: Flag = {
  level: 'unverified',
  text: 'Propeller McCauley 1A101/DCM6948 per G-INFO; the cruise table for that propeller is used. Check which table the aircraft\'s own manual carries.',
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
        level: 'unverified',
        text: 'Propeller: G-INFO lists a McCauley 1A105/SCM7154. The POH tables are for the 71/53 climb or 71/57 cruise propeller. Climb-propeller tables are used until the equipment list confirms which applies.',
      },
      {
        level: 'unverified',
        text: 'Engine: G-INFO lists a Lycoming O-235-L2C. The POH tables are for the O-235-C2C (108 hp). Check the aircraft\'s supplements.',
      },
      { level: 'info', text: 'Basic weight includes full oil, so no oil line is added.' },
      { level: 'info', text: 'The weight control sheet has no entries after the 2004 weighing.' },
    ],
    notes: ['Serial AA1B-0590, built 1975. Registered to the Eshott Grumman Group. G-INFO MTOM 708 kg.'],
  },
  {
    id: 'g-atrm',
    registration: 'G-ATRM',
    typeId: 'f150f',
    variantId: 'dcm6948',
    basicWeightLb: null,
    basicArmIn: null,
    basicMomentLbIn: null,
    preset: true,
    source: [ginfo(1135)],
    flags: [CESSNA_PLACEHOLDER, PROP_DCM],
    notes: ['Reims Cessna F150F, serial 0053, built 1966. G-INFO MTOM 726 kg.'],
  },
  {
    id: 'g-awuj',
    registration: 'G-AWUJ',
    typeId: 'f150h',
    variantId: 'dcm6948',
    basicWeightLb: null,
    basicArmIn: null,
    basicMomentLbIn: null,
    preset: true,
    source: [ginfo(1716)],
    flags: [CESSNA_PLACEHOLDER, PROP_DCM],
    notes: ['Reims Cessna F150H, serial 0332, built 1968. G-INFO MTOM 726 kg.'],
  },
  {
    id: 'g-aszu',
    registration: 'G-ASZU',
    typeId: 'c150e',
    basicWeightLb: null,
    basicArmIn: null,
    basicMomentLbIn: null,
    preset: true,
    source: [ginfo(956)],
    flags: [CESSNA_PLACEHOLDER],
    notes: ['Cessna 150E, serial 150-61152, built 1965. G-INFO MTOM 726 kg.'],
  },
  {
    id: 'g-awcn',
    registration: 'G-AWCN',
    typeId: 'fr172e',
    basicWeightLb: null,
    basicArmIn: null,
    basicMomentLbIn: null,
    preset: true,
    source: [ginfo(1549)],
    flags: [
      CESSNA_PLACEHOLDER,
      { level: 'unverified', text: 'Serial: one third-party site gives FR17200020; G-INFO gives 0020.' },
    ],
    notes: ['Reims Cessna FR172E Rocket, serial 0020, built 1968. G-INFO MTOM 1134 kg.'],
  },
];

// ---------------------------------------------------------------- airfields

const AWC: SourceNote = { text: 'METAR station position: aviationweather.gov', url: 'https://aviationweather.gov/' };

/** Heading band for headings taken from a designator: +/-5 deg rounding plus about 1 deg of magnetic variation. */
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
    headingNote: `Heading ${String(num * 10).padStart(3, '0')} taken from the designator (magnetic). Wind components use the worst heading within ${DESIGNATOR_BAND} degrees.`,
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
    headingNote: `True bearing ${trueDeg.toFixed(2)} as published.`,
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

const ESHOTT_OWNER: SourceNote = {
  text: 'Syndicate member, Nov 2026. Full length assumed as TORA and LDA in both directions: no declared distances are published.',
};
const ESHOTT_OP: SourceNote = { text: 'Eshott Airfield pilot information (elevation, circuit, boundary fence)', url: 'https://eshottairfield.com/pilot-info' };
const ESHOTT_ORDERS: SourceNote = {
  text: 'Older flying order book, undated, mentions 2018 (obstacles)',
  url: 'https://purple-aviation-8na2.squarespace.com/flying-orders',
};
const SLOPE_UNKNOWN: Flag = { level: 'info', text: 'Slope not published. 0% is used unless you enter one.' };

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

export const PRESET_AIRFIELDS: Airfield[] = [
  {
    id: 'eshott',
    name: 'Eshott',
    icao: null,
    elevationFt: 197,
    metar: { icao: 'EGNT', name: 'Newcastle', onSite: false, distanceNm: 15 },
    preset: true,
    runways: [
      designatorRunway('01', 'paved', { toraM: 610, ldaM: 610, ddTrusted: true, source: [ESHOTT_OWNER], flags: [SLOPE_UNKNOWN] }),
      designatorRunway('19', 'paved', { toraM: 610, ldaM: 610, ddTrusted: true, source: [ESHOTT_OWNER], flags: [SLOPE_UNKNOWN] }),
      designatorRunway('07', 'grass', { toraM: 550, ldaM: 550, ddTrusted: true, source: [ESHOTT_OWNER], flags: [SLOPE_UNKNOWN] }),
      designatorRunway('25', 'grass', { toraM: 550, ldaM: 550, ddTrusted: true, source: [ESHOTT_OWNER], flags: [SLOPE_UNKNOWN] }),
    ],
    source: [ESHOTT_OWNER, ESHOTT_OP, ESHOTT_ORDERS, AWC],
    flags: [
      {
        level: 'unverified',
        text: 'Runway names and lengths differ between published sources (operator site: 07/25 asphalt 500 m and 01/19 asphalt 610 m plus grass 550 m; older orders: 08/26). The figures here are from a syndicate member, Nov 2026.',
      },
    ],
    notes: [
      'Unlicensed. PPR 01670 787 881. Elevation 197 ft (operator page).',
      'Be above 20 ft at the boundary fences (operator page).',
      'Older orders list trees of 20 to 35 ft close to several thresholds, and a fence 25 m before one.',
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
            text: 'The AIP publishes LDA 1711 m for 06 but also says its threshold is displaced 134 m, which gives 1826 - 134 = 1692 m. The lower 1692 m is used until the operator confirms.',
          },
        ],
      }),
      aipRunway('24', 234.68, 'paved', 1711, 1711, [EGCM_AIP], { slopePct: 0.01 }),
    ],
    source: [EGCM_AIP, AWC],
    flags: [],
    notes: ['PPR for all movements. Intersection departures are published in the AIP and are not in the app.'],
  },
  {
    id: 'kirkbride',
    name: 'Kirkbride',
    icao: null,
    elevationFt: 38,
    metar: { icao: 'EGOM', name: 'Spadeadam', onSite: false, distanceNm: 25 },
    preset: true,
    runways: [
      designatorRunway('10', 'paved', { source: [KIRK_OP], flags: [SLOPE_UNKNOWN] }),
      designatorRunway('28', 'paved', { source: [KIRK_OP], flags: [SLOPE_UNKNOWN] }),
    ],
    source: [KIRK_OP, AWC],
    flags: [
      { level: 'unverified', text: 'No declared distances published. The operator gives the runway as 1280 x 46 m asphalt, unlicensed.' },
      { level: 'unverified', text: 'Elevation: 38 ft per the operator; one database gives 16 ft.' },
      { level: 'unverified', text: 'A grass 05/23 mentioned by one third party is not on the operator\'s page and is left out.' },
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
          { level: 'unverified', text: 'Only superseded 2023 AIP distances exist: TORA 1690, LDA 1490. Confirm current figures with the airport.' },
        ],
      }),
      aipRunway('24', 239.77, 'paved', null, null, [EGNC_OP, EGNC_AIP_2023], {
        slopePct: 0.75,
        slopeSignKnown: false,
        flags: [
          { level: 'unverified', text: 'Only superseded 2023 AIP distances exist: TORA 1690, LDA 1446. Confirm current figures with the airport.' },
        ],
      }),
      aipRunway('01', 1.23, 'paved', null, null, [EGNC_OP, EGNC_AIP_2023], {
        flags: [{ level: 'unverified', text: 'Only superseded 2023 AIP distances exist: TORA 761, LDA 761.' }, SLOPE_UNKNOWN],
      }),
      aipRunway('19', 181.23, 'paved', null, null, [EGNC_OP, EGNC_AIP_2023], {
        flags: [{ level: 'unverified', text: 'Only superseded 2023 AIP distances exist: TORA 883, LDA 762.' }, SLOPE_UNKNOWN],
      }),
    ],
    source: [EGNC_OP, EGNC_AIP_2023, AWC],
    flags: [
      {
        level: 'unverified',
        text: '06/24 slope: the operator gives 0.75%, but sources disagree on its direction. 0.75% is applied as a penalty for both take-off and landing.',
      },
    ],
    notes: ['PPR mandatory. Hours 0900-1700 local.'],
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
        text: 'Slope: the AIP slope entry ("1: 7516") cannot be read as a gradient. Threshold elevations suggest about 0.02%. 0% is used unless you enter one.',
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
      aipRunway('01', 8.06, 'grass', 553, 525, [EGCJ_AIP], { flags: [SHERBURN_0119, SLOPE_UNKNOWN] }),
      aipRunway('19', 188.06, 'grass', 553, 525, [EGCJ_AIP], { flags: [SHERBURN_0119, SLOPE_UNKNOWN] }),
      aipRunway('06', 58.46, 'grass', 696, 676, [EGCJ_AIP], { flags: [SHERBURN_0624, SLOPE_UNKNOWN] }),
      aipRunway('24', 238.46, 'grass', 696, 676, [EGCJ_AIP], { flags: [SHERBURN_0624, SLOPE_UNKNOWN] }),
      aipRunway('10', 103.23, 'paved', 612, 612, [EGCJ_AIP], { flags: [SLOPE_UNKNOWN] }),
      aipRunway('28', 283.23, 'paved', 799, 612, [EGCJ_AIP], { flags: [SLOPE_UNKNOWN] }),
      aipRunway('10G', 103.25, 'grass', 622, 622, [EGCJ_AIP], { flags: [SLOPE_UNKNOWN] }),
      aipRunway('28G', 283.26, 'grass', 622, 622, [EGCJ_AIP], { flags: [SLOPE_UNKNOWN] }),
    ],
    source: [EGCJ_AIP, AWC],
    flags: [],
    notes: ['PPR. Power lines and pylons 258 m south of the 01 threshold; mast 830 m from the 28 threshold.'],
  },
];
