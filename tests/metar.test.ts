import { describe, expect, it, vi, afterEach } from 'vitest';
import { parseMetar, fetchMetar, isValidIcao, ageMinutes, metarUrl, observationMs } from '../src/lib/metar';

// 26 Nov 2026 20:40Z
const NOW = Date.UTC(2026, 10, 26, 20, 40);

describe('METAR parsing', () => {
  it('reads a plain METAR line', () => {
    expect(parseMetar('EGNT 262020Z 15007KT 100V200 CAVOK 03/M01 Q1016', NOW)).toEqual({
      station: 'EGNT',
      raw: 'EGNT 262020Z 15007KT 100V200 CAVOK 03/M01 Q1016',
      observedMs: Date.UTC(2026, 10, 26, 20, 20),
      tempC: 3,
      qnhHpa: 1016,
      windDirDeg: 150,
      windKt: 7,
      gustKt: null,
      varying: { from: 100, to: 200 },
    });
  });
  it('METAR prefix, AUTO, cloud with ///, no variation group', () => {
    const m = parseMetar('METAR EGOM 262020Z AUTO 14011KT 9999 FEW031/// OVC038/// 01/M01 Q1013', NOW)!;
    expect(m).toMatchObject({ station: 'EGOM', windDirDeg: 140, windKt: 11, gustKt: null, varying: null, tempC: 1, qnhHpa: 1013 });
  });
  it('gusts, US altimeter in inches, remarks ignored', () => {
    const m = parseMetar('KJFK 262030Z 06028G39KT 2 1/2SM RA BR BKN013 OVC023 07/06 A2995 RMK PK WND 06043/2002 P0009 T00720061', NOW)!;
    expect(m).toMatchObject({ windDirDeg: 60, windKt: 28, gustKt: 39, tempC: 7 });
    expect(m.qnhHpa).toBe(1014); // 29.95 inHg
  });
  it('variable wind has no direction; calm is direction 0, speed 0', () => {
    expect(parseMetar('EGNV 261950Z VRB03KT 9999 SCT020 M02/M04 Q1021', NOW)).toMatchObject({ windDirDeg: null, windKt: 3, tempC: -2, qnhHpa: 1021 });
    expect(parseMetar('EGNM 261950Z 00000KT CAVOK M05/M07 Q1030', NOW)).toMatchObject({ windDirDeg: 0, windKt: 0, gustKt: null, tempC: -5 });
  });
  it('wind in metres per second converts to knots', () => {
    expect(parseMetar('UUEE 262000Z 18005MPS 9999 BKN020 M03/M06 Q1012', NOW)).toMatchObject({ windDirDeg: 180, windKt: 10 });
  });
  it('a trend group never replaces the observed wind', () => {
    expect(parseMetar('EGNT 262020Z 25010KT 9999 FEW030 08/04 Q1008 BECMG 30025G35KT', NOW)).toMatchObject({ windDirDeg: 250, windKt: 10, gustKt: null });
  });
  it('missing groups stay empty', () => {
    expect(parseMetar('EGNT 262020Z /////KT 9999 //////// ///// Q////', NOW)).toMatchObject({ windKt: null, windDirDeg: null, tempC: null, qnhHpa: null });
    expect(parseMetar('EGNT 262020Z 15007KT CAVOK', NOW)).toMatchObject({ tempC: null, qnhHpa: null });
  });
  it('variation group across north', () => {
    expect(parseMetar('EGNT 262020Z 01008KT 320V060 9999 05/01 Q1002', NOW)!.varying).toEqual({ from: 320, to: 60 });
  });
  it('rejects junk and NIL reports', () => {
    expect(parseMetar('', NOW)).toBeNull();
    expect(parseMetar('hello world', NOW)).toBeNull();
    expect(parseMetar('EGNT 2620Z 15007KT', NOW)).toBeNull();
    expect(parseMetar('EGNT 262020Z NIL', NOW)).toBeNull();
  });
  it('a day after today belongs to last month', () => {
    // 30th, read on 26 Nov: 30 Oct.
    expect(observationMs(30, 12, 0, NOW)).toBe(Date.UTC(2026, 9, 30, 12, 0));
    // 31st, read on 1 Mar: 31 Jan (there is no 31 Feb).
    expect(observationMs(31, 12, 0, Date.UTC(2026, 2, 1, 6))).toBe(Date.UTC(2026, 0, 31, 12, 0));
    // A report a few minutes ahead of a slow clock stays today.
    expect(observationMs(26, 20, 50, NOW)).toBe(Date.UTC(2026, 10, 26, 20, 50));
    expect(observationMs(32, 0, 0, NOW)).toBeNull();
  });
  it('ICAO ids, URL and age', () => {
    expect(isValidIcao('EGNT')).toBe(true);
    expect(isValidIcao('egnt')).toBe(false);
    expect(isValidIcao('EGN')).toBe(false);
    expect(isValidIcao('EGNT;')).toBe(false);
    expect(metarUrl('EGNT')).toBe('https://metar.vatsim.net/EGNT');
    expect(ageMinutes(0, 125_000)).toBe(2);
    expect(ageMinutes(10, 0)).toBe(0);
  });
});

describe('METAR fetch', () => {
  afterEach(() => vi.unstubAllGlobals());
  const text = (body: string, status = 200) => ({ ok: status < 400, status, text: async () => body });
  it('bad station id never reaches the network', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    expect(await fetchMetar('EG NT')).toEqual({ ok: false, reason: 'bad-station' });
    expect(f).not.toHaveBeenCalled();
  });
  it('offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    expect(await fetchMetar('EGNT')).toEqual({ ok: false, reason: 'offline' });
  });
  it('fetches the station from the configured URL', async () => {
    const line = 'EGNT 262020Z 15007KT 100V200 CAVOK 03/M01 Q1016';
    const f = vi.fn().mockResolvedValue(text(`${line}\n`));
    vi.stubGlobal('fetch', f);
    const r = await fetchMetar('egnt');
    expect(f.mock.calls[0][0]).toBe('https://metar.vatsim.net/EGNT');
    expect(r.ok && r.metar.qnhHpa).toBe(1016);
  });
  it('empty response: no report', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(text('')));
    expect(await fetchMetar('EGNT')).toEqual({ ok: false, reason: 'no-report' });
  });
  it('HTTP error and unreadable text', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(text('', 500)));
    expect(await fetchMetar('EGNT')).toEqual({ ok: false, reason: 'http' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(text('<html>oops</html>')));
    expect(await fetchMetar('EGNT')).toEqual({ ok: false, reason: 'parse' });
  });
  it("another station's report is not used", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(text('EGNV 262020Z 15007KT CAVOK 03/M01 Q1016')));
    expect(await fetchMetar('EGNT')).toEqual({ ok: false, reason: 'parse' });
  });
});
