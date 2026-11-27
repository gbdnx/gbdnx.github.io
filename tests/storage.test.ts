import { describe, expect, it } from 'vitest';
import { parseSaved, defaultSaved, makeExport, parseImport, mergeById, effectiveList, validateAircraft, validateAirfield, save, loadSaved, STORAGE_KEY } from '../src/lib/storage';
import { PRESET_AIRCRAFT, PRESET_AIRFIELDS } from '../src/data/presets';

describe('saved state', () => {
  it('defaults on nothing or junk', () => {
    expect(parseSaved(null)).toEqual(defaultSaved());
    expect(parseSaved('{oops')).toEqual(defaultSaved());
    expect(parseSaved('{"v":2}')).toEqual(defaultSaved());
    expect(parseSaved(JSON.stringify({ ...defaultSaved(), tab: 'nope' })).tab).toBe('wb');
  });
  it('round trip through a storage object', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const s = defaultSaved();
    s.units.weight = 'lb';
    s.theme = 'dark';
    s.tab = 'fuel';
    s.last.loads = { seat1: 180 };
    s.last.fuelUsg = 15;
    s.aircraft = [{ ...PRESET_AIRCRAFT[0], id: 'mine', preset: undefined, basedOn: 'g-bdnx' }];
    expect(save(s, st)).toBe(true);
    expect(mem.has(STORAGE_KEY)).toBe(true);
    const back = loadSaved(st);
    expect(back.units.weight).toBe('lb');
    expect(back.theme).toBe('dark');
    expect(back.tab).toBe('fuel');
    expect(back.last.loads).toEqual({ seat1: 180 });
    // Switched-off factors are never saved: a new session always starts with every factor on.
    expect('disabledTo' in back.last).toBe(false);
    expect(back.aircraft[0].basedOn).toBe('g-bdnx');
    expect(back.aircraft[0].basicMomentLbIn).toBe(80730);
    expect(back.aircraft[0].planningBurnUsgPerHr).toBe(PRESET_AIRCRAFT[0].planningBurnUsgPerHr);
  });
  it('planning burn entries: a cleared entry survives, junk and non-positive values are dropped', () => {
    const raw = JSON.stringify({ ...defaultSaved(), last: { ...defaultSaved().last, planningBurnUsgPerHr: { 'g-bdnx': null, a: 6.5, b: 0, c: -1, d: 'x' } } });
    expect(parseSaved(raw).last.planningBurnUsgPerHr).toEqual({ 'g-bdnx': null, a: 6.5 });
    expect(validateAircraft({ id: 'a', registration: 'G-AAAA', typeId: 'aa1b', planningBurnUsgPerHr: -2 })!.planningBurnUsgPerHr).toBeNull();
    expect(validateAircraft({ id: 'a', registration: 'G-AAAA', typeId: 'aa1b', planningBurnUsgPerHr: 6 })!.planningBurnUsgPerHr).toBe(6);
  });
  it('wind method: saved, defaulted for older saves, junk ignored', () => {
    expect(defaultSaved().windMethod).toEqual({ gust: 'gust', sector: 'mean' });
    const s = defaultSaved();
    s.windMethod = { gust: 'half', sector: 'ignore' };
    expect(parseSaved(JSON.stringify(s)).windMethod).toEqual({ gust: 'half', sector: 'ignore' });
    const { windMethod: _, ...old } = defaultSaved();
    expect(parseSaved(JSON.stringify(old)).windMethod).toEqual({ gust: 'gust', sector: 'mean' });
    expect(parseSaved(JSON.stringify({ ...old, windMethod: { gust: 'max', sector: 7 } })).windMethod).toEqual({ gust: 'gust', sector: 'mean' });
    expect(parseSaved(JSON.stringify({ ...old, windMethod: { sector: 'gust' } })).windMethod).toEqual({ gust: 'gust', sector: 'gust' });
  });
  it('a storage that throws does not break the app', () => {
    const bad = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); } };
    expect(loadSaved(bad)).toEqual(defaultSaved());
    expect(save(defaultSaved(), bad)).toBe(false);
  });
});

describe('validation', () => {
  it('rejects aircraft without the essentials or with a non-positive weight', () => {
    expect(validateAircraft({})).toBeNull();
    expect(validateAircraft({ id: 'a', registration: 'G-X', typeId: 'aa1b', basicWeightLb: -1 })).toBeNull();
    expect(validateAircraft({ id: 'a', registration: 'G-X', typeId: 'aa1b', basicWeightLb: 'heavy' })!.basicWeightLb).toBeNull();
  });
  it('keeps numeric station arms only', () => {
    const a = validateAircraft({ id: 'a', registration: 'G-X', typeId: 'f150h', stationArms: { bag1: 64, bag2: 'x' } });
    expect(a!.stationArms).toEqual({ bag1: 64 });
  });
  it('strips non-http links from sources', () => {
    const a = validateAircraft({ id: 'a', registration: 'G-X', typeId: 'aa1b', source: [{ text: 'x', url: 'javascript:alert(1)' }, { text: 'y', url: 'https://ok' }] });
    expect(a!.source).toEqual([{ text: 'y', url: 'https://ok' }]);
  });
  it('airfields: keeps valid runways, drops broken ones', () => {
    const af = validateAirfield({
      id: 'f',
      name: 'Field',
      elevationFt: 100,
      metar: { icao: 'egnt' },
      runways: [{ id: '09', designator: '09', surface: 'grass', toraM: 600, ldaM: -5, headingDeg: 400 }, { id: 'x' }],
    })!;
    expect(af.metar).toBeNull();
    expect(af.runways).toHaveLength(1);
    expect(af.runways[0]).toMatchObject({ toraM: 600, ldaM: null, headingDeg: null, ddTrusted: false });
  });
  it('presets survive their own validation unchanged in substance', () => {
    for (const p of PRESET_AIRFIELDS) {
      const v = validateAirfield(p)!;
      expect(v.runways.map((r) => [r.id, r.toraM, r.ldaM, r.ddTrusted, r.slopePct, r.slopeSignKnown])).toEqual(
        p.runways.map((r) => [r.id, r.toraM, r.ldaM, r.ddTrusted, r.slopePct, r.slopeSignKnown]),
      );
    }
  });
});

describe('export and import', () => {
  it('round trip', () => {
    const s = defaultSaved();
    s.aircraft = [{ ...PRESET_AIRCRAFT[0], id: 'mine', basedOn: 'g-bdnx', basicWeightLb: 1100 }];
    const r = parseImport(JSON.stringify(makeExport(s, new Date('2026-11-26T12:00:00Z'))));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.aircraft[0].basicWeightLb).toBe(1100);
      expect(r.skipped).toBe(0);
    }
  });
  it('older files with runway entries still import', () => {
    const r = parseImport(JSON.stringify({ kind: 'gbdnx-user-data', v: 1, aircraft: [], airfields: [], runwayEntries: { 'kirkbride/10': { toraM: 1200 } } }));
    expect(r).toEqual({ ok: true, aircraft: [], airfields: [], setup: null, skipped: 0 });
  });
  it('rejects other files', () => {
    expect(parseImport('not json')).toEqual({ ok: false, reason: 'not-json' });
    expect(parseImport('{"kind":"other","v":1}')).toEqual({ ok: false, reason: 'wrong-kind' });
  });
  it('counts skipped items', () => {
    const r = parseImport(JSON.stringify({ kind: 'gbdnx-user-data', v: 1, aircraft: [{ id: 'x' }], airfields: [] }));
    expect(r.ok && r.skipped).toBe(1);
  });
  it('merge replaces by id', () => {
    expect(mergeById([{ id: 'a', n: 1 }, { id: 'b', n: 1 }], [{ id: 'b', n: 2 }, { id: 'c', n: 2 }])).toEqual([
      { id: 'a', n: 1 },
      { id: 'b', n: 2 },
      { id: 'c', n: 2 },
    ]);
  });
  it('a user copy replaces its preset in the list; deleting it brings the preset back', () => {
    const copy = { ...PRESET_AIRCRAFT[0], id: 'mine', basedOn: 'g-bdnx', preset: undefined };
    const list = effectiveList(PRESET_AIRCRAFT, [copy]);
    expect(list.find((a) => a.id === 'g-bdnx')).toBeUndefined();
    expect(list.find((a) => a.id === 'mine')).toBeDefined();
    expect(effectiveList(PRESET_AIRCRAFT, []).find((a) => a.id === 'g-bdnx')).toBeDefined();
  });
});
