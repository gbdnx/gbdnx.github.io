import { describe, expect, it } from 'vitest';
import { PRESET_AIRCRAFT, PRESET_AIRFIELDS } from '../src/data/presets';
import { AA1B } from '../src/data/types/aa1b';
import { F150H } from '../src/data/types/c150';
import {
  aircraftDraft,
  aircraftFromDraft,
  aircraftProblems,
  airfieldDraft,
  airfieldFromDraft,
  airfieldProblems,
  blankAircraftDraft,
  blankAirfieldDraft,
  confirmAircraft,
  confirmAirfield,
  effectiveType,
  hasProblems,
  migrateSaved,
  newRunwayDraft,
  setupAfterDelete,
  wizardSteps,
} from '../src/lib/setup';
import { defaultSaved, effectiveList, loadSaved, makeExport, parseImport, parseSaved, save } from '../src/lib/storage';
import { computeWb, maxFuel } from '../src/lib/wb';
import { kgToLb, lbToKg } from '../src/lib/units';
import type { Aircraft } from '../src/lib/model';

const BDNX = PRESET_AIRCRAFT.find((a) => a.id === 'g-bdnx')!;
const ESHOTT = PRESET_AIRFIELDS.find((a) => a.id === 'eshott')!;

function memStore() {
  const mem = new Map<string, string>();
  return { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
}

/** Save, reload and migrate, as the app does on the next visit. */
function reload(s: ReturnType<typeof defaultSaved>) {
  const st = memStore();
  save(s, st);
  return migrateSaved(loadSaved(st), PRESET_AIRCRAFT, PRESET_AIRFIELDS);
}

describe('aircraft figures', () => {
  it('the form starts from the preset and the type', () => {
    const d = aircraftDraft(BDNX, PRESET_AIRCRAFT);
    expect(d).toMatchObject({
      registration: 'G-BDNX',
      typeId: 'aa1b',
      basicWeightLb: 1097.8,
      basicArmIn: 73.54,
      basicMomentLbIn: 80730,
      mgwLb: 1560,
      stationArms: { seat1: 92.5, seat2: 92.5, baggage: 120 },
      fuelArmIn: 84.5,
      fuelUsableUsg: 22,
      fuelTotalUsg: 24,
      variantId: 'climb',
      note: '',
    });
    expect(d.planningBurnUsgPerHr).toBe(BDNX.planningBurnUsgPerHr);
  });

  it('confirming the preset unchanged stores nothing and uses the preset', () => {
    const ac = aircraftFromDraft(aircraftDraft(BDNX, PRESET_AIRCRAFT), BDNX, PRESET_AIRCRAFT);
    expect(confirmAircraft({ aircraft: [] }, ac, PRESET_AIRCRAFT)).toEqual({ aircraft: [], id: 'g-bdnx' });
  });

  it('a kg round trip of an untouched figure is not a change', () => {
    const d = aircraftDraft(BDNX, PRESET_AIRCRAFT);
    d.basicWeightLb = kgToLb(Math.round(lbToKg(1097.8) * 100) / 100);
    d.mgwLb = kgToLb(Math.round(lbToKg(1560) * 100) / 100);
    const ac = aircraftFromDraft(d, BDNX, PRESET_AIRCRAFT);
    expect(ac.basicWeightLb).toBe(1097.8);
    expect(ac.mgwLb).toBeUndefined();
    expect(confirmAircraft({ aircraft: [] }, ac, PRESET_AIRCRAFT).aircraft).toEqual([]);
  });

  it('a changed figure is stored under the preset\'s id and replaces it', () => {
    const d = aircraftDraft(BDNX, PRESET_AIRCRAFT);
    d.basicWeightLb = 1101;
    d.basicMomentLbIn = null;
    d.note = 'Reweighed 2026';
    const ac = aircraftFromDraft(d, BDNX, PRESET_AIRCRAFT);
    const r = confirmAircraft({ aircraft: [] }, ac, PRESET_AIRCRAFT);
    expect(r.id).toBe('g-bdnx');
    expect(r.aircraft).toHaveLength(1);
    expect(r.aircraft[0]).toMatchObject({ id: 'g-bdnx', basicWeightLb: 1101, preset: undefined });
    // The schedule note no longer describes these figures; linked sources stay.
    expect(r.aircraft[0].source[0].text).toBe('Reweighed 2026');
    expect(r.aircraft[0].source.some((x) => x.text.startsWith('Weight and CG schedule'))).toBe(false);
    expect(r.aircraft[0].source.some((x) => x.url)).toBe(true);
    const list = effectiveList(PRESET_AIRCRAFT, r.aircraft);
    expect(list.filter((a) => a.id === 'g-bdnx')).toHaveLength(1);
    expect(list.find((a) => a.id === 'g-bdnx')!.basicWeightLb).toBe(1101);
  });

  it('type figures are stored only where they differ from the type, and every calculation uses them', () => {
    const d = aircraftDraft(BDNX, PRESET_AIRCRAFT);
    d.stationArms.seat1 = 93;
    d.mgwLb = 1500;
    d.fuelUsableUsg = 20;
    const ac = aircraftFromDraft(d, BDNX, PRESET_AIRCRAFT);
    expect(ac.stationArms).toEqual({ seat1: 93 });
    expect(ac.mgwLb).toBe(1500);
    expect(ac.fuelUsableUsg).toBe(20);
    expect(ac.fuelArmIn).toBeUndefined();
    expect(ac.fuelTotalUsg).toBeUndefined();
    const t = effectiveType(AA1B, ac);
    expect(t.mgwLb).toBe(1500);
    expect(t.stations.find((s) => s.id === 'seat1')!.armIn).toBe(93);
    expect(t.stations.find((s) => s.id === 'seat2')!.armIn).toBe(92.5);
    expect(t.fuel.usableUsg).toBe(20);
    // The type itself never changes.
    expect(AA1B.mgwLb).toBe(1560);
    const wb = computeWb(t, ac, { stations: { seat1: 100 }, fuelUsg: 10 });
    expect(wb.status === 'ok' && wb.lines.find((l) => l.id === 'seat1')!.armIn).toBe(93);
    expect(wb.status === 'ok' && wb.mgw.limitLb).toBe(1500);
    const mf = maxFuel(t, ac, { seat1: 170 });
    expect(mf.ok).toBe(true);
    expect(mf.ok ? mf.usg : NaN).toBeLessThanOrEqual(20);
  });

  it('back to preset values restores every figure', () => {
    const d = aircraftDraft(BDNX, PRESET_AIRCRAFT);
    d.stationArms.baggage = 119;
    d.basicWeightLb = 1200;
    const changed = confirmAircraft({ aircraft: [] }, aircraftFromDraft(d, BDNX, PRESET_AIRCRAFT), PRESET_AIRCRAFT);
    const stored = changed.aircraft[0];
    // The form opened again on the stored aircraft, then "Back to preset values".
    expect(aircraftDraft(stored, PRESET_AIRCRAFT).basicWeightLb).toBe(1200);
    const reset = aircraftDraft(BDNX, PRESET_AIRCRAFT);
    const back = confirmAircraft(changed, aircraftFromDraft(reset, stored, PRESET_AIRCRAFT), PRESET_AIRCRAFT);
    expect(back).toEqual({ aircraft: [], id: 'g-bdnx' });
  });

  it('a custom aircraft starts blank with the type\'s figures and needs a registration', () => {
    const d = blankAircraftDraft('f150h');
    expect(d).toMatchObject({ registration: '', basicWeightLb: null, mgwLb: F150H.mgwLb, stationArms: { seat1: 39, seat2: 39, bag1: null, bag2: null } });
    expect(aircraftProblems(d).registration).toBe(true);
    d.registration = 'g-test';
    expect(hasProblems(aircraftProblems(d))).toBe(false);
    d.stationArms.bag1 = 64;
    const base: Aircraft = { id: 'ac-1', registration: '', typeId: 'f150h', basicWeightLb: null, basicArmIn: null, basicMomentLbIn: null, source: [], flags: [], notes: [] };
    const ac = aircraftFromDraft(d, base, PRESET_AIRCRAFT);
    expect(ac).toMatchObject({ id: 'ac-1', registration: 'G-TEST', stationArms: { bag1: 64 } });
    expect(confirmAircraft({ aircraft: [] }, ac, PRESET_AIRCRAFT)).toMatchObject({ id: 'ac-1', aircraft: [ac] });
  });

  it('problems: blank required figures, a moment that disagrees, a tank smaller than its usable fuel', () => {
    const d = aircraftDraft(BDNX, PRESET_AIRCRAFT);
    expect(hasProblems(aircraftProblems(d))).toBe(false);
    expect(aircraftProblems({ ...d, basicWeightLb: 1200 }).moment).toBe(true);
    expect(aircraftProblems({ ...d, basicArmIn: null, basicMomentLbIn: null }).basicArm).toBe(true);
    expect(aircraftProblems({ ...d, mgwLb: null }).mgw).toBe(true);
    expect(aircraftProblems({ ...d, stationArms: { ...d.stationArms, seat1: null } }).stationArms).toEqual(['seat1']);
    expect(aircraftProblems({ ...d, fuelTotalUsg: 20 }).fuelTotal).toBe(true);
    expect(aircraftProblems({ ...d, fuelTotalUsg: null }).fuelTotal).toBe(false);
    expect(aircraftProblems({ ...d, planningBurnUsgPerHr: 0 }).planningBurn).toBe(true);
  });
});

describe('airfield figures', () => {
  it('confirming the preset unchanged stores nothing', () => {
    const af = airfieldFromDraft(airfieldDraft(ESHOTT, PRESET_AIRFIELDS), ESHOTT, PRESET_AIRFIELDS);
    expect(confirmAirfield({ airfields: [] }, af, PRESET_AIRFIELDS)).toEqual({ airfields: [], id: 'eshott' });
  });

  it('a changed runway is stored with the pilot\'s distances trusted', () => {
    const d = airfieldDraft(ESHOTT, PRESET_AIRFIELDS);
    d.runways.find((r) => r.srcId === '07G')!.toraM = 380;
    d.runways.find((r) => r.srcId === '07G')!.slopePct = 1;
    const r = confirmAirfield({ airfields: [] }, airfieldFromDraft(d, ESHOTT, PRESET_AIRFIELDS), PRESET_AIRFIELDS);
    expect(r.id).toBe('eshott');
    const rw = r.airfields[0].runways.find((x) => x.id === '07G')!;
    expect(rw).toMatchObject({ toraM: 380, ldaM: 400, ddTrusted: true, slopePct: 1, headingDeg: 70, headingUncertaintyDeg: 6 });
    // The others are as they were.
    expect(r.airfields[0].runways.find((x) => x.id === '01')).toEqual(ESHOTT.runways.find((x) => x.id === '01'));
  });

  it('back to preset values restores the airfield', () => {
    const d = airfieldDraft(ESHOTT, PRESET_AIRFIELDS);
    d.elevationFt = 250;
    d.runways.pop();
    const stored = confirmAirfield({ airfields: [] }, airfieldFromDraft(d, ESHOTT, PRESET_AIRFIELDS), PRESET_AIRFIELDS);
    expect(stored.airfields[0].runways).toHaveLength(ESHOTT.runways.length - 1);
    const back = airfieldFromDraft(airfieldDraft(ESHOTT, PRESET_AIRFIELDS), stored.airfields[0], PRESET_AIRFIELDS);
    expect(confirmAirfield(stored, back, PRESET_AIRFIELDS)).toEqual({ airfields: [], id: 'eshott' });
  });

  it('custom airfield: one blank runway row, a name and distinct designators required', () => {
    const d = blankAirfieldDraft();
    expect(d.runways).toHaveLength(1);
    let p = airfieldProblems(d);
    expect(p.name).toBe(true);
    expect(p.runways[d.runways[0].key].designator).toBe(true);
    d.name = 'Farm strip';
    d.runways[0] = { ...d.runways[0], designator: '09', headingDeg: 90, surface: 'grass', toraM: 500, ldaM: 480 };
    d.runways.push({ ...newRunwayDraft(), designator: '09' });
    p = airfieldProblems(d);
    expect(p.runways[d.runways[1].key].duplicate).toBe(true);
    d.runways[1].designator = '27';
    d.station = 'egnt';
    expect(airfieldProblems(d)).toEqual({ name: false, icao: false, station: false, runways: {} });
    const af = airfieldFromDraft(d, { id: 'af-1', name: '', icao: null, elevationFt: null, metar: null, runways: [], source: [], flags: [], notes: [] }, PRESET_AIRFIELDS);
    expect(af.metar).toMatchObject({ icao: 'EGNT', name: 'EGNT' });
    expect(af.runways.map((r) => [r.id, r.ddTrusted])).toEqual([
      ['09', true],
      ['27', false],
    ]);
  });

  it('a bad weather station code is a problem', () => {
    const d = airfieldDraft(ESHOTT, PRESET_AIRFIELDS);
    d.station = 'EG1';
    expect(airfieldProblems(d).station).toBe(true);
  });
});

describe('persistence', () => {
  it('confirmed setup and changed figures survive a reload', () => {
    const s = defaultSaved();
    const d = aircraftDraft(BDNX, PRESET_AIRCRAFT);
    d.basicWeightLb = 1101;
    d.basicMomentLbIn = null;
    d.stationArms.baggage = 118;
    d.fuelTotalUsg = 25;
    const r = confirmAircraft(s, aircraftFromDraft(d, BDNX, PRESET_AIRCRAFT), PRESET_AIRCRAFT);
    s.aircraft = r.aircraft;
    s.setup.aircraftId = r.id;
    s.setup.airfieldId = 'eshott';
    const back = reload(s);
    expect(back.setup).toEqual({ aircraftId: 'g-bdnx', airfieldId: 'eshott' });
    expect(back.aircraft[0]).toMatchObject({ id: 'g-bdnx', basicWeightLb: 1101, stationArms: { baggage: 118 }, fuelTotalUsg: 25 });
  });

  it('nothing confirmed: a first visit', () => {
    expect(reload(defaultSaved()).setup).toEqual({ aircraftId: null, airfieldId: null });
  });

  it('export carries the setup; import reads it, and older files still import', () => {
    const s = defaultSaved();
    s.setup = { aircraftId: 'g-bdnx', airfieldId: 'eshott' };
    const r = parseImport(JSON.stringify(makeExport(s)));
    expect(r.ok && r.setup).toEqual({ aircraftId: 'g-bdnx', airfieldId: 'eshott' });
    const old = parseImport(JSON.stringify({ kind: 'gbdnx-user-data', v: 1, exportedAt: '2026-11-20T00:00:00Z', aircraft: [BDNX], airfields: [] }));
    expect(old.ok && old.setup).toBeNull();
    expect(old.ok && old.aircraft[0].registration).toBe('G-BDNX');
  });

  it('deleting the aircraft in use falls back to its preset, or to none', () => {
    const setup = { aircraftId: 'g-bdnx', airfieldId: 'eshott' };
    const ids = PRESET_AIRCRAFT.map((p) => p.id);
    expect(setupAfterDelete(setup, { id: 'g-bdnx' }, 'aircraft', ids).aircraftId).toBe('g-bdnx');
    expect(setupAfterDelete({ ...setup, aircraftId: 'ac-x' }, { id: 'ac-x', basedOn: 'g-bdnx' }, 'aircraft', ids).aircraftId).toBe('g-bdnx');
    expect(setupAfterDelete({ ...setup, aircraftId: 'ac-y' }, { id: 'ac-y' }, 'aircraft', ids).aircraftId).toBeNull();
    expect(setupAfterDelete(setup, { id: 'other' }, 'aircraft', ids)).toEqual(setup);
  });
});

describe('migration of data saved by earlier versions', () => {
  /** What the previous version wrote: no setup, picks in `last`, propeller and burn kept per id. */
  function oldData(extra: Record<string, unknown> = {}) {
    const d = defaultSaved() as unknown as Record<string, unknown>;
    delete d.setup;
    return JSON.stringify({ ...d, ...extra });
  }

  it('what was selected counts as confirmed; users\' own aircraft and airfields are kept', () => {
    const copy = { ...BDNX, id: 'ac-old', basedOn: 'g-bdnx', basicWeightLb: 1105, basicMomentLbIn: null, preset: undefined };
    const field = { ...ESHOTT, id: 'af-old', name: 'My strip', preset: undefined, basedOn: undefined };
    const raw = oldData({
      aircraft: [copy],
      airfields: [field],
      last: { ...defaultSaved().last, aircraftId: 'ac-old', airfieldId: 'af-old', runwayId: '19' },
    });
    const m = migrateSaved(parseSaved(raw), PRESET_AIRCRAFT, PRESET_AIRFIELDS);
    expect(m.setup).toEqual({ aircraftId: 'ac-old', airfieldId: 'af-old' });
    expect(m.aircraft.map((a) => [a.id, a.basicWeightLb])).toEqual([['ac-old', 1105]]);
    expect(m.airfields.map((a) => a.name)).toEqual(['My strip']);
    expect(m.last.runwayId).toBe('19');
  });

  it('nothing ever selected, or a selection that no longer exists: the setup asks', () => {
    expect(migrateSaved(parseSaved(oldData()), PRESET_AIRCRAFT, PRESET_AIRFIELDS).setup).toEqual({ aircraftId: null, airfieldId: null });
    const gone = oldData({ last: { ...defaultSaved().last, aircraftId: 'ac-deleted', airfieldId: 'eshott' } });
    expect(migrateSaved(parseSaved(gone), PRESET_AIRCRAFT, PRESET_AIRFIELDS).setup).toEqual({ aircraftId: null, airfieldId: 'eshott' });
  });

  it('a propeller choice and a fuel card burn move into the aircraft', () => {
    const raw = oldData({
      variants: { 'g-bdnx': 'cruise', 'g-awuj': 'dcm6948' },
      last: { ...defaultSaved().last, aircraftId: 'g-bdnx', planningBurnUsgPerHr: { 'g-bdnx': 6.5, 'g-atrm': null } },
    });
    const m = migrateSaved(parseSaved(raw), PRESET_AIRCRAFT, PRESET_AIRFIELDS);
    const by = (id: string) => m.aircraft.find((a) => a.id === id);
    expect(by('g-bdnx')).toMatchObject({ variantId: 'cruise', planningBurnUsgPerHr: 6.5, basicWeightLb: 1097.8 });
    // G-ATRM's cleared burn equals its preset's (none): nothing to store. Same for G-AWUJ's propeller.
    expect(by('g-atrm')).toBeUndefined();
    expect(by('g-awuj')).toBeUndefined();
    expect(m.variants).toEqual({});
    expect(m.last.planningBurnUsgPerHr).toEqual({});
    // A second load changes nothing.
    expect(migrateSaved(m, PRESET_AIRCRAFT, PRESET_AIRFIELDS)).toEqual(m);
  });

  it('a fuel card burn on the user\'s own copy goes into that copy', () => {
    const copy = { ...BDNX, id: 'ac-old', basedOn: 'g-bdnx', preset: undefined };
    const raw = oldData({ aircraft: [copy], last: { ...defaultSaved().last, planningBurnUsgPerHr: { 'ac-old': null } } });
    const m = migrateSaved(parseSaved(raw), PRESET_AIRCRAFT, PRESET_AIRFIELDS);
    expect(m.aircraft).toHaveLength(1);
    expect(m.aircraft[0]).toMatchObject({ id: 'ac-old', planningBurnUsgPerHr: null });
  });
});

describe('wizard step list', () => {
  const on = (s: ReturnType<typeof wizardSteps>) => s.map((x) => `${x.kind}:${x.step}${x.current ? '*' : ''}${x.enabled ? '' : ' off'}`);
  it('Change: opens on Choose with the confirmed item, so its Check step is open too', () => {
    expect(on(wizardSteps({ firstRun: false, kind: 'aircraft', step: 'choose', hasItem: true }))).toEqual(['aircraft:choose*', 'aircraft:form']);
  });
  it('nothing chosen yet: Check is off', () => {
    expect(on(wizardSteps({ firstRun: true, kind: 'aircraft', step: 'choose', hasItem: false }))).toEqual([
      'aircraft:choose*',
      'aircraft:form off',
      'airfield:choose off',
      'airfield:form off',
    ]);
  });
  it('on Check: Choose is done and open', () => {
    expect(on(wizardSteps({ firstRun: false, kind: 'airfield', step: 'form', hasItem: true }))).toEqual(['airfield:choose', 'airfield:form*']);
  });
  it('first run, on the airfield: both aircraft steps are open, the airfield Check only once chosen', () => {
    expect(on(wizardSteps({ firstRun: true, kind: 'airfield', step: 'choose', hasItem: false }))).toEqual([
      'aircraft:choose',
      'aircraft:form',
      'airfield:choose*',
      'airfield:form off',
    ]);
  });
  it('first run, back on the aircraft: the airfield steps stay off until the aircraft is confirmed', () => {
    expect(on(wizardSteps({ firstRun: true, kind: 'aircraft', step: 'form', hasItem: true }))).toEqual([
      'aircraft:choose',
      'aircraft:form*',
      'airfield:choose off',
      'airfield:form off',
    ]);
  });
});

describe('runway obstacles', () => {
  // Runway 07 has no climb-out obstacle in the preset (farm machinery of unknown height); 19 has both.
  const withObstacles = () => {
    const d = airfieldDraft(ESHOTT, PRESET_AIRFIELDS);
    const r07 = d.runways.find((r) => r.srcId === '07')!;
    r07.departure = { heightFt: 12, distanceM: 40, note: ' farm machinery ' };
    const r19 = d.runways.find((r) => r.srcId === '19')!;
    r19.departure = { heightFt: 40, distanceM: 85, note: 'trees' };
    return d;
  };

  it('the preset\'s obstacles fill the form; an entered or changed obstacle is stored under the preset\'s id', () => {
    const d0 = airfieldDraft(ESHOTT, PRESET_AIRFIELDS);
    expect(d0.runways.find((r) => r.srcId === '07')!.departure).toEqual({ heightFt: null, distanceM: null, note: '' });
    expect(d0.runways.find((r) => r.srcId === '19')!.departure).toEqual({ heightFt: 35, distanceM: 89.8, note: 'trees' });
    const r = confirmAirfield({ airfields: [] }, airfieldFromDraft(withObstacles(), ESHOTT, PRESET_AIRFIELDS), PRESET_AIRFIELDS);
    expect(r.id).toBe('eshott');
    const rw07 = r.airfields[0].runways.find((x) => x.id === '07')!;
    expect(rw07.departureObstacle).toEqual({ heightFt: 12, distanceM: 40, note: 'farm machinery' });
    expect(rw07.ddTrusted).toBe(true); // distances unchanged
    // A changed figure drops the preset's source; the untouched approach obstacle keeps it.
    const rw19 = r.airfields[0].runways.find((x) => x.id === '19')!;
    expect(rw19.departureObstacle).toEqual({ heightFt: 40, distanceM: 85, note: 'trees' });
    expect(rw19.approachObstacle).toEqual(ESHOTT.runways.find((x) => x.id === '19')!.approachObstacle);
    expect(rw19.approachObstacle!.source).toMatch(/LIDAR/);
  });

  it('a changed note keeps the source; back to the preset\'s figures stores nothing', () => {
    const d = airfieldDraft(ESHOTT, PRESET_AIRFIELDS);
    d.runways.find((r) => r.srcId === '19')!.departure.note = 'wood';
    const af = airfieldFromDraft(d, ESHOTT, PRESET_AIRFIELDS);
    expect(af.runways.find((x) => x.id === '19')!.departureObstacle!.source).toMatch(/flying orders/);
    const stored = confirmAirfield({ airfields: [] }, airfieldFromDraft(withObstacles(), ESHOTT, PRESET_AIRFIELDS), PRESET_AIRFIELDS);
    const back = airfieldFromDraft(airfieldDraft(ESHOTT, PRESET_AIRFIELDS), stored.airfields[0], PRESET_AIRFIELDS);
    expect(confirmAirfield(stored, back, PRESET_AIRFIELDS)).toEqual({ airfields: [], id: 'eshott' });
  });

  it('a height without a distance, or a distance without a height, is a problem', () => {
    const d = airfieldDraft(ESHOTT, PRESET_AIRFIELDS);
    const r = d.runways.find((x) => x.srcId === '07')!;
    r.departure.heightFt = 40;
    r.approach.heightFt = null;
    const p = airfieldProblems(d).runways[r.key];
    expect(p.departure).toEqual({ height: false, distance: true });
    expect(p.approach).toEqual({ height: true, distance: false });
  });

  it('a feet round trip of the distance is not a change', () => {
    const d = airfieldDraft(ESHOTT, PRESET_AIRFIELDS);
    d.runways.find((r) => r.srcId === '19')!.departure.distanceM = 294.6 * 0.3048; // 89.79 m
    const af = airfieldFromDraft(d, ESHOTT, PRESET_AIRFIELDS);
    expect(af.runways.find((x) => x.id === '19')!.departureObstacle).toEqual(ESHOTT.runways.find((x) => x.id === '19')!.departureObstacle);
  });

  it('obstacles survive a reload and an export; bad ones are dropped; files without them still import', () => {
    const s = defaultSaved();
    const r = confirmAirfield(s, airfieldFromDraft(withObstacles(), ESHOTT, PRESET_AIRFIELDS), PRESET_AIRFIELDS);
    s.airfields = r.airfields;
    s.setup.airfieldId = r.id;
    const back = reload(s);
    expect(back.airfields[0].runways.find((x) => x.id === '07')!.departureObstacle).toEqual({ heightFt: 12, distanceM: 40, note: 'farm machinery' });
    const imp = parseImport(JSON.stringify(makeExport(s)));
    expect(imp.ok && imp.airfields[0].runways.find((x) => x.id === '19')!.approachObstacle).toEqual(ESHOTT.runways.find((x) => x.id === '19')!.approachObstacle);

    const raw = JSON.parse(JSON.stringify(makeExport(s)));
    raw.airfields[0].runways[1].departureObstacle = { heightFt: -5, distanceM: 100 };
    raw.airfields[0].runways[1].approachObstacle = { heightFt: 30 };
    const bad = parseImport(JSON.stringify(raw));
    expect(bad.ok && bad.airfields[0].runways[1].departureObstacle).toBeUndefined();
    expect(bad.ok && bad.airfields[0].runways[1].approachObstacle).toBeUndefined();

    const noObs = { ...ESHOTT, runways: ESHOTT.runways.map(({ departureObstacle: _d, approachObstacle: _a, ...rest }) => rest) };
    const old = parseImport(JSON.stringify({ kind: 'gbdnx-user-data', v: 1, exportedAt: '2026-11-20T00:00:00Z', aircraft: [], airfields: [noObs] }));
    expect(old.ok && old.airfields[0].runways.length).toBe(ESHOTT.runways.length);
    expect(old.ok && old.airfields[0].runways.every((x) => x.departureObstacle === undefined)).toBe(true);
  });
});
