// Every string a user reads, in one place for review. Data source notes live with the data
// (src/data); everything else is here.

import type { FactorLine, Missing } from './performance';
import type { MaxFuel } from './wb';
import type { MetarFetch } from './metar';

export const S = {
  appTitle: 'G-BDNX weight, balance and performance',
  photoAlt: 'G-BDNX in flight',
  disclaimer:
    'This app doesn\'t replace the aircraft\'s flight manual or weight schedule. The commander is responsible for the flight.',

  // header and settings
  settings: 'Settings',
  weightUnit: 'Weights',
  fuelUnit: 'Fuel',
  distanceUnit: 'Runway distances',
  theme: 'Theme',
  themeSystem: 'System',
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
    lph: 'L/h',
    rpm: 'rpm',
    fpm: 'fpm',
  },

  // tabs
  tabsLabel: 'Sections',
  tabWb: 'Weight and balance',
  tabPerf: 'Take-off and landing',
  tabFuel: 'Fuel',
  tabManage: 'Aircraft and airfields',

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

  // pending / incomplete
  typePending: (name: string) => `No flight manual data for the ${name} yet.`,
  basicUnknown: 'Enter the basic weight and arm in the aircraft figures.',
  noPerfForType: 'No performance data for this type yet.',
  noLandingTable: 'No landing table for this type.',
  stationArmUnknown: (names: string[]) =>
    names.length === 1
      ? `No arm for ${names[0]}. Enter it in the aircraft figures or leave that load empty.`
      : `No arm for ${S.list(names)}. Enter them in the aircraft figures or leave those loads empty.`,
  armNeeded: 'no arm entered',
  basicMismatch: 'Basic weight × arm doesn\'t match the moment. Check all three in the aircraft figures.',
  badInput: 'Check the wind, heading and weight entries.',
  crosswindNotPublished: 'No demonstrated figure published.',
  list: (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`),
  enterAllowance: 'Enter the taxi, take-off and climb allowance.',
  allowanceNoTable: 'No climb table figure for this altitude.',
  varFrom: 'Varying from',
  varTo: 'Varying to',
  varHint: 'as in 120V220',

  // verdict
  verdict: 'Verdict',
  vWeight: 'Weight',
  vCg: 'Centre of gravity',
  vMaxFuel: 'Max fuel',
  vTakeoff: 'Take-off',
  vLanding: 'Landing',
  vCrosswind: 'Crosswind',
  vEndurance: 'Endurance',
  vUtility: 'Utility category',
  vClimbOut: 'Climb-out obstacle',
  vApproach: 'Approach obstacle',
  ok: 'OK',
  over: 'Over',
  outOfLimits: 'Out of limits',
  belowChart: 'Below the charted envelope: check the flight manual.',
  go: 'GO',
  noGo: 'NO-GO',
  notAssessed: 'Not assessed',
  caution: 'Caution',
  weightOf: (w: string, max: string) => `${w} of ${max}`,
  requiredOf: (req: string, avail: string, label: string) => `${req} needed · ${label} ${avail}`,
  margin: (m: string) => `margin ${m}`,
  shortBy: (m: string) => `short by ${m}`,
  factorsOff: 'Some factors are unticked.',
  ddUnknown: 'Enter the declared distances.',
  enterWeather: (missing: string) => `Enter ${missing}.`,
  outsidePoh: 'Outside the published data',
  enduranceTo: (reserve: string, dry: string) => `${reserve} to reserve · ${dry} to dry`,
  belowReserveShort: 'Below reserve',
  enterLoad: 'Enter the load.',
  noCruiseRow: 'Pick a cruise setting.',
  needWb: 'Needs a valid weight and balance.',
  utilityStation: { rear: 'rear seat', baggage: 'baggage compartment' } as Record<string, string>,
  mustBeEmpty: (names: string[]) => {
    const l = S.list(names);
    return `${l.charAt(0).toUpperCase()}${l.slice(1)} must be empty.`;
  },
  utilityOver: (w: string) => `Over ${w}.`,
  utilityCgOut: 'CG outside the utility envelope.',

  missingNames: { elevation: 'airfield elevation', qnh: 'QNH', oat: 'temperature', wind: 'wind' } as Record<Missing, string>,

  maxFuelReason: (r: Extract<MaxFuel, { ok: false }>['reason']): string =>
    ({
      'basic-weight-unknown': 'Basic weight unknown.',
      'basic-mismatch': 'Basic weight, arm and moment do not agree.',
      'station-arm-unknown': 'A loaded station has no arm.',
      'zero-fuel-out-of-limits': 'Out of limits with no fuel.',
      'zero-fuel-below-chart': 'Below the charted envelope with no fuel.',
      'station-limit': 'A station is over its limit.',
      'negative-input': 'Check the load entries.',
    })[r],
  // Full tanks is the normal case and gets no reason.
  limitedBy: { capacity: '', mgw: 'maximum weight', cg: 'CG' } as const,
  maxFuelLine: (v: string, by: string) => (by ? `${v} · limited by ${by}` : v),

  // weight and balance detail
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
    `Loaded ${lw} at ${la}, zero usable fuel ${zw} at ${za}.`,
  axisArm: 'CG, inches aft of datum',
  axisWeight: 'Weight, lb',
  legendLoaded: 'Loaded',
  legendZeroFuel: 'Zero usable fuel',
  legendNormal: 'Normal',
  legendUtility: 'Utility',
  basicIncludes: (s: string) => `Basic weight must include ${s}`,

  // performance detail
  weather: 'Weather',
  qnh: 'QNH',
  oat: 'Temperature',
  windDir: 'Wind from',
  windDirHint: 'degrees true',
  windSpeed: 'Wind speed',
  gust: 'Gust',
  windMode: 'Wind direction',
  windModes: { steady: 'Steady', varying: 'Varying', vrb: 'No steady direction (VRB)' } as const,
  gustMethod: 'Crosswind and tailwind speed',
  gustMethods: { gust: 'Full gust', half: 'Halfway between mean and gust', mean: 'Mean wind only' } as const,
  sectorMethod: 'Sector for crosswind and tailwind',
  sectorMethods: { mean: 'Mean wind across the sector', gust: 'Your chosen speed across the sector (most cautious)', ignore: 'Ignore the sector' } as const,
  windSpeedUsed: {
    gust: (kt: string) => `${kt} gust`,
    half: (kt: string) => `${kt} between mean and gust`,
    mean: (kt: string) => `${kt} mean wind`,
  } as const,
  windWorking: (speed: string, angle: string | null, sector: boolean) =>
    angle === null ? `Any direction: ${speed}` : `${sector ? 'Varying sector: ' : ''}${speed} at ${angle} to the runway`,
  metarCaveat: (st: string, name: string, af: string, nm: string | null) =>
    nm ? `${st} ${name} is ${nm} from ${af}.` : `${st} ${name} is not at ${af}.`,
  metarObserved: (st: string, time: string, age: string) => `${st} ${time}Z · ${age} ago`,
  metarAgeMin: (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`),
  metarOld: 'Over an hour old',
  metarRefresh: 'Refresh weather',
  metarLoading: 'Fetching weather',
  metarError: (r: Extract<MetarFetch, { ok: false }>['reason']): string =>
    ({
      'bad-station': 'This airfield\'s weather station code isn\'t recognised. Enter the weather by hand.',
      offline: 'Couldn\'t get the weather. Enter it by hand.',
      http: 'Couldn\'t get the weather. Enter it by hand.',
      'no-report': 'No current report for this station. Enter the weather by hand.',
      parse: 'Couldn\'t get the weather. Enter it by hand.',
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
  slopeHint: 'positive uphill in the runway direction',
  slopeUnknownNote: 'Not published: using 0%.',
  slopeDirUnknown: 'Direction unknown: using the worse direction.',
  elevation: 'Elevation',
  pressureAlt: 'Pressure altitude',
  densityAlt: 'Density altitude',
  isaDev: 'ISA deviation',
  tora: 'TORA',
  lda: 'LDA',
  ddEnter: 'Enter the TORA and LDA in the airfield figures.',
  headingBand: (deg: number) => `±${deg}°`,
  changeRunway: 'Change runway figures',
  runwayByWind: 'most headwind',
  heading: 'Runway heading',
  headwind: 'Headwind',
  tailwind: 'Tailwind',
  crosswind: 'Crosswind',
  fromLeft: 'from the left',
  fromRight: 'from the right',
  demonstrated: (kt: string, src: string) => `demonstrated ${kt} (${src})`,
  crosswindAboveLower: (kt: string, src: string) => `above ${kt} (${src})`,

  takeoff: 'Take-off',
  landing: 'Landing',
  pohFigure: 'POH figure',
  pohFigureTo: (pa: string, w: string) => `Total to 50 ft at ${pa} pressure altitude, ${w}, standard temperature, calm, dry paved`,
  pohFigureLdg: (pa: string, w: string) => `Total from 50 ft at ${pa} pressure altitude, ${w}, standard temperature, calm, dry paved`,
  paRaised: 'Pressure altitude below the table: using the lowest column.',
  tableWeightNote: (w: string) => `The POH tables are for ${w} only. Lighter weights get no credit.`,
  factored: 'Factored distance',
  factorOn: 'Apply',
  colFactor: 'Factor',
  marginLabel: 'Margin',
  refused: {
    'pa-above-table': (pa: string, lim: string) => `Pressure altitude ${pa} is above the table's ${lim}.`,
    'weight-above-table': (lim: string) => `Weight is above the table's ${lim}.`,
    'long-grass': 'The CAA gives no factor for grass longer than 20 cm.',
    'bad-table': 'Couldn\'t read the table.',
  },

  factorLabel(l: FactorLine, phase: 'takeoff' | 'landing', fmt: { kt: (n: number) => string; pct: (n: number) => string; c: (n: number) => string; f: (n: number) => string }): { name: string; detail: string } {
    const p = l.params;
    switch (l.id) {
      case 'headwind':
        if (p.noCredit) return { name: 'Headwind', detail: 'None in the manual.' };
        if (!((p.kt as number) > 0)) return { name: 'Headwind', detail: '' };
        if (phase === 'takeoff')
          return {
            name: 'Headwind',
            detail: `${fmt.kt(p.kt as number)} mean wind${p.capped ? ` · credit capped at ${fmt.kt(p.maxKt as number)}` : ''}`,
          };
        return {
          name: 'Headwind',
          detail: `${fmt.kt(p.kt as number)} mean wind: less ${p.pct}% per whole ${p.perKt} kt${p.capped ? ` · credit capped at ${fmt.kt(p.maxKt as number)}` : ''}`,
        };
      case 'tailwind':
        return {
          name: 'Tailwind',
          detail:
            (p.kt as number) > 0
              ? `${fmt.kt(p.kt as number)}: ×${p.full} per ${fmt.kt(p.perKt as number)} (10% of lift-off speed)`
              : '',
        };
      case 'temperature': {
        const dev = p.isaDevC as number;
        const devText = `ISA ${dev >= 0 ? '+' : ''}${fmt.c(dev)}`;
        if (dev <= 0) return { name: 'Temperature', detail: `${devText}: no credit below ISA` };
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
        return { name: 'Surface', detail: p.surface === 'grass' ? `${s} up to 20 cm` : p.wet ? s : '' };
      }
      case 'soft':
        return { name: 'Soft ground or snow', detail: p.soft ? '+25%. Add more if the ground is very soft.' : '' };
      case 'slope': {
        const s = p.slopePct as number;
        const known = p.known as boolean;
        if (!known) return { name: 'Slope', detail: '' };
        if (!p.signKnown) return { name: 'Slope', detail: `${fmt.pct(Math.abs(s))} up or down: using the worse direction` };
        const dir = s > 0 ? 'uphill' : s < 0 ? 'downhill' : 'level';
        const hurts = (p.penalisedPct as number) > 0;
        return {
          name: 'Slope',
          detail: `${fmt.pct(Math.abs(s))} ${dir}${hurts ? `: ×1.1 per 2%` : s !== 0 ? ': no credit taken' : ''}`,
        };
      }
      case 'safety':
        return { name: 'Safety factor', detail: '' };
    }
  },

  // obstacles
  obsHeight: 'Height above the runway',
  obsDistEnd: 'Distance past the runway end',
  obsDistThreshold: 'Distance before the threshold',
  obsNote: 'What it is',
  obsNotePlaceholder: 'trees',
  obsNeedHeight: 'Enter a height or clear the distance.',
  obsNeedDistance: 'Enter a distance or clear the height.',
  obsTitle: (title: string, note: string) => (note ? `${title}: ${note}` : title),
  obsLabel: 'Obstacle',
  obsPastEnd: (h: string, d: string) => `${h} high, ${d} past the runway end`,
  obsBeforeThreshold: (h: string, d: string) => `${h} high, ${d} before the threshold`,
  obsNoClimb: 'No climb table for this type.',
  obsNot50: 'Reaches 50 ft only after the obstacle.',
  obsAboveTable: (lim: string) => `The climb table stops at ${lim}.`,
  obsSummaryClimb: (height: string, obstacle: string, clearance: string) => `About ${height} at the ${obstacle} obstacle · ${clearance}`,
  obsClearance: (c: number, fmt: (n: number) => string) => (c >= 0 ? `clearance ${fmt(c)}` : `${fmt(-c)} too low`),
  obsClimbFrom50: '50 ft point to the obstacle',
  obsRoc: 'Rate of climb',
  obsRocValue: (roc: string, ias: string) => `${roc} at ${ias} IAS`,
  obsHotDay: 'Temperature',
  obsHotDayValue: (fpm: string) => `−${fpm}`,
  obsGroundSpeed: 'Ground speed',
  obsGroundSpeedValue: (gs: string, tas: string, tail: string | null) => (tail ? `${gs}: TAS ${tas} plus ${tail} tailwind` : gs),
  obsGradient: 'Climb gradient',
  obsHeightAt: 'Height at the obstacle',
  obsClearanceLabel: 'Clearance',
  obsMethodClimb: (byDensity: boolean, ref: string) =>
    `The aircraft reaches 50 ft at the factored take-off distance. It then climbs at the rate in ${ref} for the ${byDensity ? 'density altitude' : 'pressure altitude and temperature'} and gets no headwind credit. Clearance under 50 ft is a caution.`,
  obsNoGroundRun: 'No ground-run figure for this type.',
  obsPath: 'Approach path',
  obsPathValue: (air: string, gradient: string) => `50 ft over ${air} (${gradient})`,
  obsPathAt: 'Path height at the obstacle',
  obsAbovePath: 'Above the path',
  obsBelowPath: 'Below the path',
  obsMoves: '50 ft point',
  obsMovesValue: (d: string) => `${d} down the runway`,
  effectiveLda: 'Effective LDA',
  obsSummaryBelow: (m: string) => `${m} below the approach path`,
  obsSummaryAbove: (a: string, eff: string) => `${a} above the approach path · effective LDA ${eff}`,
  // obstacle side views
  profHeights: (n: string) => `Heights stretched ×${n}`,
  profAxisHeight: 'Height, ft',
  profAxisFromStart: (unit: string) => `From the start of the take-off run, ${unit}`,
  profAxisFromThreshold: (unit: string) => `From the threshold, ${unit}`,
  profClear: (ft: string) => `${ft} clear`,
  profTooLow: (ft: string) => `${ft} too low`,
  profOverPath: (ft: string) => `${ft} above the threshold path`,
  profLegendPath: 'New path',
  profLegendBook: 'Threshold path',
  profSpare: (d: string) => `${d} spare`,
  profShort: (d: string) => `${d} short`,
  profClimbAria: (p: { fifty: string; tora: string; obstacle: string; at: string; height: string | null; gap: string | null; low: boolean }) =>
    `Side view of the climb-out. The aircraft reaches 50 ft at ${p.fifty} from the start of the take-off run. The TORA is ${p.tora}. ` +
    `The obstacle is ${p.obstacle} high and ${p.at} from the start. ` +
    (p.height === null
      ? 'The aircraft reaches 50 ft only after the obstacle.'
      : p.low
        ? `The aircraft reaches the obstacle at ${p.height} and is ${p.gap} too low.`
        : `The aircraft passes the obstacle at ${p.height} and clears it by ${p.gap}.`),
  profApproachAria: (p: { obstacle: string; at: string; path: string; moved: string | null; lda: string | null; factored: string; gap: string | null; short: boolean }) =>
    `Side view of the approach. The obstacle is ${p.obstacle} high and ${p.at} before the threshold. The path is ${p.path} high there. ` +
    (p.moved !== null ? `The 50 ft point moves ${p.moved} down the runway. ` : '') +
    `The factored distance from the 50 ft point is ${p.factored}` +
    (p.lda !== null ? ` and the ${p.moved !== null ? 'effective LDA' : 'LDA'} is ${p.lda}. ${p.short ? `That's ${p.gap} short.` : `That's ${p.gap} spare.`}` : '.'),
  obsMethodApproach: (ref: string) =>
    `The path crosses the threshold at 50 ft. From there to touchdown is the unfactored landing distance less the ground run (${ref}). An obstacle above the path moves the 50 ft point down the runway and shortens the LDA.`,

  // fuel
  fuelDetail: 'Fuel and endurance',
  cruiseAlt: 'Cruise altitude',
  cruisePower: 'Power setting',
  cruiseRow: (rpm: number, pct: number, ff: string) => `${rpm} rpm, ${pct}% power, ${ff}`,
  reserve: 'Reserve',
  allowance: 'Taxi, take-off and climb allowance',
  allowanceHint: (v: string, ref: string) => `Climb table: ${v} (${ref})`,
  fuelFlow: 'Fuel flow',
  planningBurn: 'Planning fuel burn',
  planningBurnHint: 'Leave blank to use the POH figures.',
  flowFromPlanning: 'Using your planning burn. It\'s higher than the POH figure.',
  flowFromPoh: 'Using the POH figure. It\'s higher than your planning burn.',
  cruiseFuel: 'Fuel for cruise',
  toDry: 'Endurance to dry tanks',
  toReserve: 'Endurance to reserve',
  cruiseTableUsed: (ref: string) => `Cruise table: ${ref}`,

  stationArm: (label: string) => `Arm for ${label}`,

  // setup wizard
  setupSteps: 'Setup steps',
  stepDone: 'done',
  stepChooseAircraft: 'Choose aircraft',
  stepCheckAircraft: 'Check aircraft',
  stepChooseAirfield: 'Choose airfield',
  stepCheckAirfield: 'Check airfield',
  chooseAircraftTitle: 'Choose an aircraft',
  checkAircraftTitle: 'Check the aircraft figures',
  chooseAirfieldTitle: 'Choose an airfield',
  checkAirfieldTitle: 'Check the airfield figures',
  checkAircraftIntro: 'Change any figure that doesn\'t match the aircraft\'s documents.',
  checkAirfieldIntro: 'Change any figure that doesn\'t match the airfield\'s current data.',
  customAircraft: 'Custom aircraft',
  customAirfield: 'Custom airfield',
  confirmAircraft: 'Confirm aircraft',
  confirmAirfield: 'Confirm airfield',
  back: 'Back',
  cancel: 'Cancel',
  backToPreset: 'Back to preset values',
  presetValue: (v: string) => `preset ${v}`,
  fixToConfirm: 'Fix the figures in red first.',
  change: 'Change',
  changeAircraft: 'Change aircraft',
  changeAirfield: 'Change airfield',
  secAircraft: 'Aircraft',
  secSchedule: 'Weight schedule',
  secLimits: 'Maximum weight and arms',
  secFuel: 'Fuel',
  secAirfield: 'Airfield',
  secWeatherStation: 'Weather station',
  secRunways: 'Runways',
  sourcesFor: 'Sources',
  mgw: 'Maximum weight',
  tankCapacity: 'Tank capacity',
  usableFuel: 'Usable fuel',
  fuelArm: 'Fuel arm',
  tankTooSmall: 'Can\'t be less than the usable fuel.',
  basicArmNeeded: 'Enter the arm or the moment.',
  noBasicWeight: 'no basic weight',
  summaryAircraft: (reg: string, type: string, basic: string, mgw: string) => `${reg} · ${type} · ${basic} · MGW ${mgw}`,
  basicAt: (w: string, arm: string) => `${w} at ${arm}`,
  summaryAirfield: (parts: string[]) => parts.join(' · '),
  runwayCount: (n: number) => (n === 1 ? '1 runway' : `${n} runways`),
  newRunway: 'New runway',
  duplicateDesignator: 'Another runway has this designator.',

  // manage
  yourAircraft: 'Your aircraft',
  yourAirfields: 'Your airfields',
  replacesPreset: 'replaces the preset',
  duplicate: 'Duplicate',
  delete: 'Delete',
  deleteConfirm: (n: string) => `Delete ${n}?`,
  registration: 'Registration',
  type: 'Type',
  basicWeight: 'Basic weight',
  basicArm: 'Basic arm',
  basicMoment: 'Basic moment',
  basicMomentHint: 'Leave blank if the schedule gives none.',
  momentMismatch: 'Weight × arm doesn\'t match the moment. Check all three against the schedule or clear the moment.',
  sourceNote: 'Source',
  sourceNoteHint: 'Weight schedule, date weighed',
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
  exportHint: 'Another pilot can import this file.',
  importDone: (aircraft: number, airfields: number, skipped: number) => {
    const parts = [aircraft ? `${aircraft} aircraft` : '', airfields ? (airfields === 1 ? '1 airfield' : `${airfields} airfields`) : ''].filter(Boolean);
    const skip = skipped === 1 ? ' Skipped 1 invalid entry.' : skipped ? ` Skipped ${skipped} invalid entries.` : '';
    return `${parts.length ? `Imported ${S.list(parts)}.` : 'Nothing imported.'}${skip}`;
  },
  importUsing: (names: string) => `Now using ${names}.`,
  importBad: { 'not-json': 'That file didn\'t come from this app.', 'wrong-kind': 'That file didn\'t come from this app.' } as const,
  copyOf: (n: string) => `${n} (copy)`,

  // sources
  sources: 'Sources',

  // about
  about: 'How it works',
  aboutBody: [
    'Weight and balance: the schedule\'s basic weight, each load at its arm and the usable fuel. The CG must stay inside the envelope from the loaded point down to zero usable fuel.',
    'Max fuel: the most usable fuel that keeps the weight and CG within limits all the way down to zero usable fuel.',
    'Take-off and landing: the POH figure for the pressure altitude. The POH\'s own corrections apply where it has them and CAA SafetySense factors where it doesn\'t. Then ×1.33 for take-off and ×1.43 for landing. Nothing is extrapolated.',
    'Wind: headwind credit uses the mean wind from the least favourable direction in a varying sector. By default crosswind and tailwind use whichever is worse: your chosen speed from the mean direction or the mean wind from anywhere in the sector. The app treats a VRB wind as straight across and straight behind. It also checks every heading in the runway\'s ± band.',
    'Setup: choose an aircraft and an airfield, check the figures and confirm. The app keeps them until you change them.',
    'Runway: when the wind is known the app starts on the runway with the most headwind.',
    'Obstacles: enter them in the airfield figures. After take-off the aircraft climbs from 50 ft at the POH rate with no headwind credit. Clearance under 50 ft at the obstacle is a caution. The approach path crosses the threshold at 50 ft. From there to touchdown is the POH landing distance less the ground run. An obstacle above the path moves the 50 ft point down the runway and shortens the LDA.',
    'Endurance: how long the fuel lasts after taxi, take-off and climb. The app uses the higher of the POH cruise fuel flow and your planning burn.',
    'Utility category: whether the loading stays within the utility limits all the way down to zero usable fuel. Shown only for aircraft with separate utility limits.',
    'Data stays in this browser.',
  ],
  aboutSources: 'Documents',
  aboutSourceList: [
    { text: 'Gulfstream American Owner\'s Manual, Model AA-1B Trainer and Tr2, AA1B-137-3 reissue (Jan 1979)', url: 'https://yankee-aviation.com/docs/AA1B%20POH%20w:DMA%20AUX%20Fuel.pdf' },
    { text: 'FAA Type Certificate Data Sheet A11EA (AA-1 series)', url: 'https://library.grumman-parts.com/wp-content/uploads/2014/04/A11EA.pdf' },
    { text: 'FAA Type Certificate Data Sheet 3A19 (Cessna 150 series)', url: 'https://resources.univair.com/docs/tcds-for-cessna' },
    { text: 'FAA Type Certificate Data Sheet A13EU (Reims F150 series)', url: 'https://cessna150152club.org/wp-content/uploads/2023/01/Reims-150.pdf' },
    { text: 'Cessna R172E (Air Force Model T-41C) Flight Handbook', url: 'https://data.ntsb.gov/Docket/Document/docBLOB?ID=40205132&FileExtension=.PDF&FileName=Cessna+Model+R172E+Flight+Handbook-Master.PDF' },
    { text: 'FAA Type Certificate Data Sheet A18EU (Reims FR172 series)', url: 'https://drs.faa.gov/browse/excelExternalWindow/DRSDOCID189199282620250117143432.0001' },
    { text: 'CAA SafetySense 09, Weight, Balance and Performance', url: 'https://www.caa.co.uk/media/wcebqozv/ssl09-caa-safety-sense-weight-balance-and-performance.pdf' },
    { text: 'CAA SafetySense 12, Strip Flying', url: 'https://www.caa.co.uk/media/lpwhsrfn/safetysense12-strip-flying.pdf' },
    { text: 'UK AIP (NATS)', url: 'https://nats-uk.ead-it.com/cms-nats/opencms/en/Publications/AIP/' },
    { text: 'UK CAA aircraft register (G-INFO)', url: 'https://www.caa.co.uk/aircraft-register/g-info/search-g-info/' },
    { text: 'Pooleys Flight Guide plate for Eshott, revised 16 May 2024', url: 'https://www.pooleys.com/media/12764/eshott_cropped.pdf' },
    { text: 'Eshott Airfield pilot information', url: 'https://eshottairfield.com/pilot-info' },
    { text: 'Environment Agency LIDAR Composite 1 m, survey flown 10 Dec 2018 (Eshott obstacles, Open Government Licence v3.0)', url: 'https://environment.data.gov.uk/spatialdata/lidar-composite-digital-surface-model-first-return-dsm-1m/wcs' },
    { text: 'OpenStreetMap (Eshott tarmac runway headings, Nov 2026)', url: 'https://www.openstreetmap.org/' },
    { text: 'Weather: METARs from metar.vatsim.net', url: 'https://metar.vatsim.net/' },
  ],
  photo: 'Photo',
  photoCredit: {
    text: 'G-BDNX at Kemble in July 2005 by Adrian Pingstone (public domain, Wikimedia Commons)',
    url: 'https://commons.wikimedia.org/wiki/File:Grumman.aa-1b.trainer.g-bdnx.arp.jpg',
  },

  saveFailed: 'Couldn\'t save. Changes will be lost when you close this page.',
} as const;
