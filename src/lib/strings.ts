// Every string a user reads, in one place for review. Data source notes live with the data
// (src/data); everything else is here.

import type { FactorLine, Missing } from './performance';
import type { MaxFuel } from './wb';
import type { MetarFetch } from './metar';

export const S = {
  appTitle: 'G-BDNX weight, balance and performance',
  appShort: 'G-BDNX W&B',
  disclaimer:
    'This app does not replace the aircraft\'s flight manual or weight schedule. The commander is responsible for the flight.',

  // header and settings
  settings: 'Settings',
  units: 'Units',
  weightUnit: 'Weights',
  fuelUnit: 'Fuel',
  distanceUnit: 'Runway distances',
  theme: 'Theme',
  themeSystem: 'Follow system',
  themeDark: 'Dark',
  themeLight: 'Light',

  unit: {
    kg: 'kg',
    lb: 'lb',
    usg: 'US gal',
    l: 'L',
    m: 'm',
    ft: 'ft',
    in: 'in',
    kt: 'kt',
    mph: 'mph',
    hpa: 'hPa',
    degC: '°C',
    deg: '°',
    pct: '%',
    min: 'min',
    lbin: 'lb.in',
    gph: 'US gal/h',
    rpm: 'rpm',
  },

  // pickers
  aircraft: 'Aircraft',
  airfield: 'Airfield',
  runway: 'Runway',
  noRunways: 'No runways recorded for this airfield.',
  variant: 'Performance tables',

  // load
  load: 'Load',
  fuelLoad: 'Usable fuel',
  fillMax: 'Set to max',
  stationMax: (v: string) => `max ${v}`,
  usableOf: (v: string) => `usable capacity ${v}`,

  // pending / incomplete
  typePending: (name: string) => `${name}: flight manual data is not in the app yet. Weight and balance and performance are off.`,
  basicUnknown: 'Basic weight and arm are not entered for this aircraft. Add them from its weight schedule under Aircraft and airfields.',
  noPerfForType: 'No performance data for this type yet.',
  noLandingTable: 'No landing table for this type. Landing is not assessed.',
  stationArmUnknown: (names: string) => `No arm for ${names}. Enter it from the weight schedule under Aircraft and airfields, or leave that station empty.`,
  armNeeded: 'arm not published: enter it under Aircraft and airfields',
  basicMismatch: 'Basic weight × arm does not match the moment. Correct the aircraft under Aircraft and airfields.',
  badInput: 'A wind, heading or weight value is not a number. Check the entries.',
  crosswindNotPublished: 'No demonstrated crosswind is published for this type.',
  enterAllowance: 'Enter the taxi, take-off and climb allowance: the climb table has no figure for this altitude.',
  allowanceNoTable: 'The climb table has no figure for this altitude. Enter one.',
  varFrom: 'Varying from',
  varTo: 'Varying to',
  varHint: 'as in 120V220; leave blank if steady',

  // verdict
  verdict: 'Verdict',
  vWeight: 'Weight',
  vCg: 'Centre of gravity',
  vMaxFuel: 'Max fuel',
  vTakeoff: 'Take-off',
  vLanding: 'Landing',
  vCrosswind: 'Crosswind',
  vEndurance: 'Endurance',
  ok: 'OK',
  over: 'Over',
  outOfLimits: 'Out of limits',
  belowChart: 'Below charted envelope, check the flight manual',
  go: 'GO',
  noGo: 'NO-GO',
  notAssessed: 'Not assessed',
  caution: 'Caution',
  weightOf: (w: string, max: string) => `${w} of ${max}`,
  requiredOf: (req: string, avail: string, label: string) => `${req} needed, ${label} ${avail}`,
  margin: (m: string) => `margin ${m}`,
  shortBy: (m: string) => `short by ${m}`,
  factorsOff: 'Some factors are switched off.',
  ddUnknown: 'Declared distance unknown. Enter it below.',
  enterWeather: (missing: string) => `Enter ${missing}.`,
  outsidePoh: 'Outside POH data',
  enduranceTo: (reserve: string, dry: string) => `${reserve} to reserve, ${dry} to dry`,
  belowReserve: 'Fuel is below the reserve',
  belowReserveShort: 'Below reserve',
  enterLoad: 'Enter the pilot, passenger, baggage and fuel.',
  noCruiseRow: 'Pick a cruise setting.',
  needWb: 'Needs a valid weight and balance.',

  missingNames: { elevation: 'airfield elevation', qnh: 'QNH', oat: 'temperature', wind: 'wind' } as Record<Missing, string>,

  maxFuelReason: (r: Extract<MaxFuel, { ok: false }>['reason']): string =>
    ({
      'basic-weight-unknown': 'Basic weight unknown',
      'basic-mismatch': 'Basic weight, arm and moment do not agree',
      'station-arm-unknown': 'A loaded station has no arm',
      'zero-fuel-out-of-limits': 'None: out of limits even with no fuel',
      'zero-fuel-below-chart': 'None: below the charted envelope with no fuel',
      'station-limit': 'None: a station is over its limit',
      'negative-input': 'None: check the load entries',
    })[r],
  limitedBy: { capacity: 'tank capacity', mgw: 'maximum weight', cg: 'CG limit' } as const,
  maxFuelLine: (v: string, by: string) => `${v}, limited by ${by}`,

  // weight and balance detail
  wbDetail: 'Weight and balance',
  colItem: 'Item',
  colWeight: 'Weight',
  colArm: 'Arm',
  colMoment: 'Moment',
  basic: 'Basic weight',
  fuelLine: 'Usable fuel',
  zeroFuel: 'Zero usable fuel',
  loaded: 'Loaded',
  envelopeTitle: 'CG envelope',
  envelopeDesc: (lw: string, la: string, zw: string, za: string) =>
    `Loaded point ${lw} at ${la}; zero usable fuel point ${zw} at ${za}.`,
  axisArm: 'CG, inches aft of datum',
  axisWeight: 'Weight, lb',
  legendLoaded: 'Loaded',
  legendZeroFuel: 'Zero usable fuel',
  basicIncludes: (s: string) => `Basic weight includes ${s}`,
  noOil: 'Oil is not added: it is part of the basic weight.',

  // performance detail
  perfDetail: 'Take-off and landing',
  weather: 'Weather',
  qnh: 'QNH',
  oat: 'Temperature',
  windDir: 'Wind from',
  windDirHint: 'degrees true, as in the METAR',
  windSpeed: 'Wind speed',
  gust: 'Gust',
  windVariable: 'Variable direction',
  metarFrom: (st: string, name: string) => `Weather from ${st} (${name})`,
  metarCaveat: (st: string, name: string, af: string, nm: string | null) =>
    `${st} ${name} is ${nm ? `${nm} away. It is ` : ''}not ${af}'s own weather.`,
  metarObserved: (time: string, age: string) => `Observed ${time}Z, ${age} ago`,
  metarAgeMin: (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`),
  metarOld: 'More than an hour old.',
  metarRefresh: 'Refresh weather',
  metarLoading: 'Fetching weather',
  metarFilled: 'Fields you have typed in are not changed.',
  metarRaw: 'Report',
  metarError: (r: Extract<MetarFetch, { ok: false }>['reason']): string =>
    ({
      'no-relay': 'Weather fetch is not set up. Enter the weather by hand.',
      'bad-station': 'No valid weather station for this airfield. Enter the weather by hand.',
      offline: 'Could not fetch weather (offline?). Enter it by hand.',
      http: 'The weather service returned an error. Enter the weather by hand.',
      'no-report': 'No current report for this station. Enter the weather by hand.',
      parse: 'The weather report could not be read. Enter the weather by hand.',
    })[r],
  noStation: 'No weather station set for this airfield. Enter the weather by hand.',

  conditions: 'Runway conditions',
  surface: 'Surface',
  paved: 'Paved',
  grass: 'Grass',
  wet: 'Wet',
  soft: 'Soft ground or snow',
  grassLong: 'Grass longer than 20 cm',
  slope: 'Slope',
  slopeHint: 'percent, uphill positive in the direction of the runway',
  slopeUnknownNote: 'Not published. 0% is used unless you enter one.',
  slopeDirUnknown: 'Direction unknown: applied as a penalty both ways.',
  elevation: 'Elevation',
  pressureAlt: 'Pressure altitude',
  densityAlt: 'Density altitude (for information)',
  isaDev: 'Temperature against standard',
  tora: 'TORA',
  lda: 'LDA',
  declared: 'Declared distances',
  ddEnteredByYou: 'entered by you',
  ddEnter: 'Not published or not reliable for this runway. Enter the current figures from the airfield.',
  heading: 'Runway heading',
  headwind: 'Headwind',
  tailwind: 'Tailwind',
  crosswind: 'Crosswind',
  fromLeft: 'from the left',
  fromRight: 'from the right',
  windWorstCase: 'Worst case within the heading band or for a variable wind.',
  demonstrated: (kt: string, src: string) => `Demonstrated ${kt} (${src})`,
  crosswindAbove: 'Above the demonstrated crosswind.',
  crosswindAboveLower: (kt: string, src: string) => `Above ${kt}: ${src}.`,
  crosswindWithin: 'Within the demonstrated crosswind.',

  takeoff: 'Take-off',
  landing: 'Landing',
  pohFigure: 'POH figure',
  pohFigureTo: (pa: string, w: string) => `Total to 50 ft at ${pa} pressure altitude, ${w}, standard temperature, calm, dry paved`,
  pohFigureLdg: (pa: string, w: string) => `Total from 50 ft at ${pa} pressure altitude, ${w}, standard temperature, calm, dry paved`,
  paRaised: 'Pressure altitude below the lowest table column: the sea-level column is used.',
  tableWeightNote: (w: string) => `The POH gives figures for ${w} only. They are used at every weight, which overstates distances at lower weights.`,
  factored: 'Factored distance',
  factorOn: 'Apply',
  colFactor: 'Factor',
  colSource: 'Source',
  required: 'Required',
  available: 'Available',
  marginLabel: 'Margin',
  refused: {
    'pa-above-table': (pa: string, lim: string) => `Pressure altitude ${pa} is above the POH table (${lim}). Outside POH data: no figure.`,
    'weight-above-table': (lim: string) => `Weight is above the ${lim} in the POH table. Outside POH data: no figure.`,
    'long-grass': 'The CAA gives no factor for grass longer than 20 cm. Outside the data: no figure.',
    'bad-table': 'The table could not be read. No figure.',
  },

  factorLabel(l: FactorLine, phase: 'takeoff' | 'landing', fmt: { kt: (n: number) => string; pct: (n: number) => string; c: (n: number) => string; f: (n: number) => string }): { name: string; detail: string } {
    const p = l.params;
    switch (l.id) {
      case 'headwind':
        if (p.noCredit) return { name: 'Headwind', detail: 'No headwind credit (none in the manual)' };
        if (phase === 'takeoff')
          return {
            name: 'Headwind',
            detail: `${fmt.kt(p.kt as number)} from the table's headwind columns${p.capped ? `, credit limited to ${fmt.kt(p.maxKt as number)} (table limit)` : ''}. Mean wind only.`,
          };
        return {
          name: 'Headwind',
          detail: `${fmt.kt(p.kt as number)}: less ${p.pct}% for each whole ${p.perKt} kt${p.capped ? `, credit limited to ${fmt.kt(p.maxKt as number)}` : ''}. Mean wind only.`,
        };
      case 'tailwind':
        return {
          name: 'Tailwind',
          detail:
            (p.kt as number) > 0
              ? `${fmt.kt(p.kt as number)} (gust if any): ×${p.full} per ${fmt.kt(p.perKt as number)}, which is 10% of lift-off speed`
              : 'None',
        };
      case 'temperature': {
        const dev = p.isaDevC as number;
        const devText = `${dev >= 0 ? '+' : ''}${fmt.c(dev)} against standard`;
        if (dev <= 0) return { name: 'Temperature', detail: `${devText}: no credit for colder than standard` };
        if (l.source === 'POH')
          return {
            name: 'Temperature',
            detail: `${devText} (${fmt.f(p.isaDevF as number)}): +${(p.pctPerStep as number).toFixed(1)}% per ${p.stepF} °F at this altitude`,
          };
        return { name: 'Temperature', detail: `${devText}: ×${p.full} per ${p.perDegC} °C` };
      }
      case 'surface': {
        const s = p.surface === 'grass' ? (p.wet ? 'Wet grass' : 'Dry grass') : p.wet ? 'Wet paved' : 'Dry paved';
        if (p.noFactor) return { name: 'Surface', detail: `${s}: the CAA gives no take-off factor` };
        if (l.source === 'POH') return { name: 'Surface', detail: `${s}: the manual's correction` };
        return { name: 'Surface', detail: p.surface === 'grass' ? `${s}, up to 20 cm` : s };
      }
      case 'soft':
        return { name: 'Soft ground or snow', detail: p.soft ? '25% or more: use more if the ground is very soft' : 'Not selected' };
      case 'slope': {
        const s = p.slopePct as number;
        const known = p.known as boolean;
        if (!known) return { name: 'Slope', detail: 'Not published: 0% used' };
        if (!p.signKnown) return { name: 'Slope', detail: `${fmt.pct(Math.abs(s))}, direction unknown: penalty applied` };
        const dir = s > 0 ? 'uphill' : s < 0 ? 'downhill' : 'level';
        const hurts = (p.penalisedPct as number) > 0;
        return {
          name: 'Slope',
          detail: `${fmt.pct(Math.abs(s))} ${dir}${hurts ? `: ×1.1 per 2%` : s !== 0 ? ': no credit taken' : ''}`,
        };
      }
      case 'safety':
        return { name: 'Safety factor', detail: phase === 'takeoff' ? 'CAA general factor for unfactored data' : 'CAA general factor for unfactored data' };
    }
  },

  // fuel
  fuelDetail: 'Fuel and endurance',
  cruiseAlt: 'Cruise altitude',
  cruisePower: 'Power setting',
  cruiseRow: (rpm: number, pct: number, ff: string) => `${rpm} rpm, ${pct}% power, ${ff}`,
  reserve: 'Reserve',
  allowance: 'Taxi, take-off and climb allowance',
  allowanceHint: (v: string, ref: string) => `Climb table figure ${v} (${ref}). Leave blank to use it.`,
  fuelFlow: 'Fuel flow',
  cruiseFuel: 'Fuel for cruise',
  toDry: 'Endurance to dry tanks',
  toReserve: 'Endurance to reserve',
  cruiseTableUsed: (label: string, ref: string) => `Cruise table: ${label}, ${ref}`,
  cruiseNote: 'Rows from the table only, no interpolation. Fuel flow at standard temperature with the mixture leaned.',

  stationArm: (label: string) => `Arm for ${label}`,

  // aircraft settings
  aircraftSettings: 'Aircraft settings',
  variantUnverified: 'Which tables apply depends on the propeller fitted.',

  // manage
  manage: 'Aircraft and airfields',
  yourAircraft: 'Aircraft',
  yourAirfields: 'Airfields',
  preset: 'Preset',
  yours: 'Yours',
  replacesPreset: 'replaces the preset',
  edit: 'Edit',
  copy: 'Copy to edit',
  duplicate: 'Duplicate',
  delete: 'Delete',
  deleteConfirm: (n: string) => `Delete ${n}?`,
  add: 'Add',
  addAircraft: 'Add aircraft',
  addAirfield: 'Add airfield',
  save: 'Save',
  cancel: 'Cancel',
  registration: 'Registration',
  type: 'Type',
  basicWeight: 'Basic weight',
  basicArm: 'Basic arm',
  basicMoment: 'Basic moment',
  basicMomentHint: 'If the schedule gives one. Otherwise weight × arm is used.',
  momentMismatch: 'Weight × arm does not match this moment. Check all three against the schedule, or clear the moment.',
  sourceNote: 'Source',
  sourceNoteHint: 'For example: weight schedule, date weighed',
  name: 'Name',
  icao: 'ICAO code',
  metarStation: 'Weather station (ICAO)',
  metarStationName: 'Station name',
  metarOnSite: 'Station is at this airfield',
  stationDistance: 'Distance to station (nm)',
  runwayDesignator: 'Designator',
  runwayHeadingTrue: 'Heading (degrees true)',
  runwayHeadingBand: 'Heading uncertainty (±degrees)',
  addRunway: 'Add runway',
  removeRunway: 'Remove runway',
  exportData: 'Export to file',
  importData: 'Import from file',
  exportHint: 'Exports your own aircraft, airfields and entered runway distances, to share with the group.',
  importDone: (n: number, skipped: number) => `Imported ${n} item${n === 1 ? '' : 's'}${skipped ? `, ${skipped} skipped as invalid` : ''}.`,
  importBad: { 'not-json': 'That file is not JSON.', 'wrong-kind': 'That file is not an export from this app.' } as const,
  copyOf: (n: string) => `${n} (copy)`,
  required_: 'Required',
  invalid: 'Check this value',

  // sources and flags
  sources: 'Sources',
  showSources: 'Sources and notes',
  unverified: 'UNVERIFIED',
  placeholder: 'PLACEHOLDER',
  note: 'Note',

  // about
  about: 'How it works and sources',
  aboutBody: [
    'Weight and balance: basic weight from the aircraft\'s schedule, plus each station at its arm, plus usable fuel. The loaded point and the zero usable fuel point must both lie inside the CG envelope, and every point between them.',
    'Max fuel: the most usable fuel that keeps weight at or below the maximum and the CG inside the envelope from that load down to no fuel, rounded down to 0.1 US gal and capped at usable capacity.',
    'Take-off and landing: the POH table figure for the pressure altitude, then the POH\'s own corrections where it has them and the CAA SafetySense factors where it does not, then the CAA general safety factor (×1.33 take-off, ×1.43 landing). The result is compared with TORA and LDA. The app does not extrapolate beyond the POH tables.',
    'Wind: headwind credit uses the mean wind only. Tailwind and crosswind use the gust. Where a runway heading is taken from its designator, the worst heading within the stated band is used.',
    'Endurance: usable fuel less the taxi, take-off and climb allowance, divided by the fuel flow from the POH cruise table.',
    'Data stays in this browser. Export a file to share it.',
  ],
  aboutSources: 'Documents',
  aboutSourceList: [
    { text: 'Grumman American AA-1B Trainer and Tr2 Owner\'s Manual (1975; tables checked against the 1979 reissue)', url: 'https://yankee-aviation.com/docs/AA1B%20POH.pdf' },
    { text: 'FAA Type Certificate Data Sheet A11EA (AA-1 series)', url: 'https://library.grumman-parts.com/wp-content/uploads/2014/04/A11EA.pdf' },
    { text: 'FAA Type Certificate Data Sheet 3A19 (Cessna 150 series)', url: 'https://resources.univair.com/docs/tcds-for-cessna' },
    { text: 'FAA Type Certificate Data Sheet A13EU (Reims F150 series)', url: 'https://cessna150152club.org/wp-content/uploads/2023/01/Reims-150.pdf' },
    { text: 'FAA Type Certificate Data Sheet A18EU (Reims FR172 series)', url: 'https://drs.faa.gov/browse/excelExternalWindow/DRSDOCID189199282620250117143432.0001' },
    { text: 'CAA SafetySense 09, Weight, Balance and Performance', url: 'https://www.caa.co.uk/media/wcebqozv/ssl09-caa-safety-sense-weight-balance-and-performance.pdf' },
    { text: 'CAA SafetySense 12, Strip Flying', url: 'https://www.caa.co.uk/media/lpwhsrfn/safetysense12-strip-flying.pdf' },
    { text: 'UK AIP (NATS)', url: 'https://nats-uk.ead-it.com/cms-nats/opencms/en/Publications/AIP/' },
    { text: 'UK CAA aircraft register (G-INFO)', url: 'https://www.caa.co.uk/aircraft-register/g-info/search-g-info/' },
    { text: 'Weather: aviationweather.gov', url: 'https://aviationweather.gov/' },
  ],

  offlineReady: 'Ready to work offline.',
  saveFailed: 'Could not save to this browser. Changes will be lost when the page closes.',
} as const;
