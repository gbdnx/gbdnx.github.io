import { describe, expect, it, vi, afterEach } from 'vitest';
import { parseMetarRecord, fetchMetar, isValidIcao, ageMinutes } from '../src/lib/metar';

const rec = {
  icaoId: 'EGNT',
  obsTime: 1795712400,
  reportTime: '2026-11-26T17:00:00.000Z',
  temp: 3,
  dewp: -1,
  wdir: 170,
  wspd: 6,
  wgst: null,
  altim: 1017,
  rawOb: 'METAR EGNT 261650Z 17006KT 120V220 9999 FEW025 03/M01 Q1017',
  name: 'Newcastle Intl, SC, GB',
};

describe('METAR parsing', () => {
  it('reads aviationweather.gov JSON', () => {
    expect(parseMetarRecord(rec)).toEqual({
      station: 'EGNT',
      raw: rec.rawOb,
      observedMs: 1795712400000,
      tempC: 3,
      qnhHpa: 1017,
      windDirDeg: 170,
      windKt: 6,
      gustKt: null,
      varying: { from: 120, to: 220 },
    });
  });
  it('variable wind has no direction', () => {
    expect(parseMetarRecord({ ...rec, wdir: 'VRB', wspd: 3 })!.windDirDeg).toBeNull();
  });
  it('no variation group, no sector', () => {
    expect(parseMetarRecord({ ...rec, rawOb: 'METAR EGNT 261650Z 17006KT 9999 FEW025 03/M01 Q1017' })!.varying).toBeNull();
  });
  it('gusts', () => {
    expect(parseMetarRecord({ ...rec, wgst: 22 })!.gustKt).toBe(22);
  });
  it('falls back to reportTime, rejects junk', () => {
    expect(parseMetarRecord({ ...rec, obsTime: undefined })!.observedMs).toBe(Date.parse(rec.reportTime));
    expect(parseMetarRecord({ ...rec, obsTime: undefined, reportTime: undefined })).toBeNull();
    expect(parseMetarRecord(null)).toBeNull();
    expect(parseMetarRecord({})).toBeNull();
    expect(parseMetarRecord({ ...rec, temp: 'x' })!.tempC).toBeNull();
  });
  it('ICAO ids and age', () => {
    expect(isValidIcao('EGNT')).toBe(true);
    expect(isValidIcao('egnt')).toBe(false);
    expect(isValidIcao('EGN')).toBe(false);
    expect(isValidIcao('EGNT;')).toBe(false);
    expect(ageMinutes(0, 125_000)).toBe(2);
    expect(ageMinutes(10, 0)).toBe(0);
  });
});

describe('METAR fetch', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('no relay configured: manual entry', async () => {
    expect(await fetchMetar('EGNT', '')).toEqual({ ok: false, reason: 'no-relay' });
  });
  it('bad station id never reaches the network', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    expect(await fetchMetar('EG NT', 'https://relay.example')).toEqual({ ok: false, reason: 'bad-station' });
    expect(f).not.toHaveBeenCalled();
  });
  it('offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    expect(await fetchMetar('EGNT', 'https://relay.example')).toEqual({ ok: false, reason: 'offline' });
  });
  it('picks the newest report for the station', async () => {
    const older = { ...rec, obsTime: rec.obsTime - 1800, temp: 1 };
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [older, rec] });
    vi.stubGlobal('fetch', f);
    const r = await fetchMetar('egnt', 'https://relay.example/');
    expect(f.mock.calls[0][0]).toBe('https://relay.example/metar?ids=EGNT');
    expect(r.ok && r.metar.tempC).toBe(3);
  });
  it('empty response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [] }));
    expect(await fetchMetar('EGNT', 'https://relay.example')).toEqual({ ok: false, reason: 'no-report' });
  });
});
