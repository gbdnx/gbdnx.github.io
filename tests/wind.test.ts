import { describe, expect, it } from 'vitest';
import { windComponents, normAngle, cosSinExtremes, designSpeedKt, DEFAULT_WIND_METHOD, windInputOf, windModeOf, type WindMethod, type WindFields } from '../src/lib/wind';

describe('wind components', () => {
  it('straight down the runway', () => {
    const w = windComponents({ dirDeg: 240, speedKt: 10 }, 240);
    expect(w.headwindKt).toBeCloseTo(10, 10);
    expect(w.tailwindKt).toBe(0);
    expect(w.crosswindKt).toBeCloseTo(0, 10);
    expect(w.nominal!.from).toBe('none');
  });
  it('30 degrees off: head 8.66, cross 5 from the right', () => {
    const w = windComponents({ dirDeg: 270, speedKt: 10 }, 240);
    expect(w.headwindKt).toBeCloseTo(8.660, 3);
    expect(w.crosswindKt).toBeCloseTo(5, 10);
    expect(w.nominal!.from).toBe('right');
    const l = windComponents({ dirDeg: 210, speedKt: 10 }, 240);
    expect(l.nominal!.from).toBe('left');
  });
  it('wraps across north', () => {
    const w = windComponents({ dirDeg: 350, speedKt: 10 }, 10);
    expect(w.headwindKt).toBeCloseTo(9.397, 3);
    expect(w.crosswindKt).toBeCloseTo(3.420, 3);
    expect(w.nominal!.from).toBe('left');
  });
  it('tailwind', () => {
    const w = windComponents({ dirDeg: 60, speedKt: 10 }, 240);
    expect(w.headwindKt).toBe(0);
    expect(w.tailwindKt).toBeCloseTo(10, 10);
  });
  it('direct crosswind gives neither head nor tail', () => {
    const w = windComponents({ dirDeg: 330, speedKt: 12 }, 240);
    expect(w.headwindKt).toBeCloseTo(0, 10);
    expect(w.tailwindKt).toBeCloseTo(0, 10);
    expect(w.crosswindKt).toBeCloseTo(12, 10);
  });
  it('headwind credit uses the mean wind, crosswind and tailwind use the gust', () => {
    const w = windComponents({ dirDeg: 270, speedKt: 10, gustKt: 20 }, 240);
    expect(w.headwindKt).toBeCloseTo(8.660, 3);
    expect(w.crosswindKt).toBeCloseTo(10, 10);
    const t = windComponents({ dirDeg: 60, speedKt: 10, gustKt: 20 }, 240);
    expect(t.tailwindKt).toBeCloseTo(20, 10);
  });
  it('a gust lower than the mean is ignored', () => {
    const w = windComponents({ dirDeg: 330, speedKt: 10, gustKt: 5 }, 240);
    expect(w.crosswindKt).toBeCloseTo(10, 10);
  });
  it('variable wind is treated as from any direction', () => {
    const w = windComponents({ dirDeg: null, speedKt: 5 }, 240);
    expect(w.headwindKt).toBe(0);
    expect(w.tailwindKt).toBeCloseTo(5, 10);
    expect(w.crosswindKt).toBeCloseTo(5, 10);
  });
  it('unknown runway heading is treated as any direction', () => {
    const w = windComponents({ dirDeg: 240, speedKt: 8 }, null);
    expect(w.tailwindKt).toBeCloseTo(8, 10);
    expect(w.crosswindKt).toBeCloseTo(8, 10);
  });
  it('calm', () => {
    const w = windComponents({ dirDeg: 0, speedKt: 0 }, 240);
    expect(w).toMatchObject({ headwindKt: 0, tailwindKt: 0, crosswindKt: 0 });
  });
  it('heading band: worst heading for each component', () => {
    // runway 250 +/-6, wind 340/10 is exactly across: the band can make it a 1.05 kt tailwind
    const w = windComponents({ dirDeg: 340, speedKt: 10 }, 250, 6);
    expect(w.headwindKt).toBe(0);
    expect(w.tailwindKt).toBeCloseTo(10 * Math.sin((6 * Math.PI) / 180), 6);
    expect(w.crosswindKt).toBeCloseTo(10, 10);
    // straight down the runway: head credit at 6 deg off, crosswind 10 sin 6
    const s = windComponents({ dirDeg: 250, speedKt: 10 }, 250, 6);
    expect(s.headwindKt).toBeCloseTo(10 * Math.cos((6 * Math.PI) / 180), 6);
    expect(s.crosswindKt).toBeCloseTo(10 * Math.sin((6 * Math.PI) / 180), 6);
  });
  it('helpers', () => {
    expect(normAngle(370)).toBe(10);
    expect(normAngle(-190)).toBe(170);
    expect(normAngle(180)).toBe(180);
    expect(cosSinExtremes(-10, 10).minCos).toBeCloseTo(Math.cos((10 * Math.PI) / 180), 10);
    expect(cosSinExtremes(170, 190).minCos).toBe(-1);
    expect(cosSinExtremes(80, 100).maxAbsSin).toBe(1);
    expect(cosSinExtremes(-180, 180)).toMatchObject({ minCos: -1, maxAbsSin: 1 });
    expect(cosSinExtremes(-50, 30)).toMatchObject({ maxAbsSinAt: -50, minCosAt: -50 });
  });
});

const sinD = (d: number) => Math.sin((d * Math.PI) / 180);
const cosD = (d: number) => Math.cos((d * Math.PI) / 180);
const M = (gust: WindMethod['gust'], sector: WindMethod['sector']): WindMethod => ({ gust, sector });

describe('crosswind and tailwind method', () => {
  it('the default is the full gust and the mean wind across the sector', () => {
    expect(DEFAULT_WIND_METHOD).toEqual({ gust: 'gust', sector: 'mean' });
  });
  it('speed: full gust, mean plus half the gust increment, mean only; no gust is the mean', () => {
    expect(designSpeedKt(11, 23, 'gust')).toBe(23);
    expect(designSpeedKt(11, 23, 'half')).toBe(17);
    expect(designSpeedKt(11, 23, 'mean')).toBe(11);
    expect(designSpeedKt(11, 11, 'gust')).toBe(11);
    expect(designSpeedKt(11, 0, 'half')).toBe(11);
  });

  // EGNT 18011G23KT 140V220 on Eshott 19, true 188.7 +/-1 (OpenStreetMap).
  const egnt = { dirDeg: 180, speedKt: 11, gustKt: 23, varying: { from: 140, to: 220 } };
  const hdg = 188.7;
  const band = 1;
  // Relative to the runway: mean direction -8.7, so +/-1 gives -9.7..-7.7; sector -48.7..31.3, so -49.7..32.3.
  const meanWorst = 8.7 + band;
  const sectorWorst = 188.7 - 140 + band;

  it('EGNT example, default: max(gust at the mean direction, mean wind across the sector)', () => {
    const w = windComponents(egnt, hdg, band, M('gust', 'mean'));
    const expected = Math.max(23 * sinD(meanWorst), 11 * sinD(sectorWorst));
    expect(expected).toBeCloseTo(11 * sinD(sectorWorst), 10); // the sector wins
    expect(w.crosswindKt).toBeCloseTo(expected, 9);
    expect(w.crossBasis).toMatchObject({ speed: 'mean', speedKt: 11, sector: true, side: 'left' });
    expect(w.crossBasis!.angleDeg).toBeCloseTo(sectorWorst, 9);
    expect(w.tailwindKt).toBe(0);
    expect(w.tailBasis).toBeNull();
  });
  it('EGNT example, most cautious: the gust at the worst direction in the sector (the old behaviour)', () => {
    const w = windComponents(egnt, hdg, band, M('gust', 'gust'));
    expect(w.crosswindKt).toBeCloseTo(23 * sinD(sectorWorst), 9);
    expect(w.crossBasis).toMatchObject({ speed: 'gust', speedKt: 23, sector: true });
  });
  it('EGNT example, sector ignored: the gust at the mean direction', () => {
    const w = windComponents(egnt, hdg, band, M('gust', 'ignore'));
    expect(w.crosswindKt).toBeCloseTo(23 * sinD(meanWorst), 9);
    expect(w.crossBasis).toMatchObject({ speed: 'gust', speedKt: 23, sector: false, side: 'left' });
    expect(w.crossBasis!.angleDeg).toBeCloseTo(meanWorst, 9);
  });
  it('EGNT example with half the gust and with the mean only', () => {
    const h = windComponents(egnt, hdg, band, M('half', 'mean'));
    expect(h.crosswindKt).toBeCloseTo(Math.max(17 * sinD(meanWorst), 11 * sinD(sectorWorst)), 9);
    expect(windComponents(egnt, hdg, band, M('half', 'gust')).crosswindKt).toBeCloseTo(17 * sinD(sectorWorst), 9);
    expect(windComponents(egnt, hdg, band, M('half', 'ignore')).crosswindKt).toBeCloseTo(17 * sinD(meanWorst), 9);
    expect(windComponents(egnt, hdg, band, M('mean', 'ignore')).crosswindKt).toBeCloseTo(11 * sinD(meanWorst), 9);
  });
  it('the gust wins at the mean direction when the sector is narrow', () => {
    const w = windComponents({ dirDeg: 220, speedKt: 10, gustKt: 25, varying: { from: 200, to: 240 } }, 190, 0, M('gust', 'mean'));
    expect(w.crosswindKt).toBeCloseTo(Math.max(25 * sinD(30), 10 * sinD(50)), 9);
    expect(w.crossBasis).toMatchObject({ speed: 'gust', speedKt: 25, angleDeg: 30, sector: false, side: 'right' });
  });
  it('headwind credit is the mean wind at the least headwind across the sector, whatever the method', () => {
    for (const gust of ['gust', 'half', 'mean'] as const) {
      for (const sector of ['mean', 'gust', 'ignore'] as const) {
        expect(windComponents(egnt, hdg, band, M(gust, sector)).headwindKt).toBeCloseTo(11 * cosD(sectorWorst), 9);
      }
    }
  });
  it('tailwind follows the same rule', () => {
    // Runway 250, wind 170/06G16 varying 120V220: the sector reaches 130 deg off the runway.
    const w = { dirDeg: 170, speedKt: 6, gustKt: 16, varying: { from: 120, to: 220 } };
    expect(windComponents(w, 250, 0, M('gust', 'mean')).tailwindKt).toBeCloseTo(6 * -cosD(130), 9);
    expect(windComponents(w, 250, 0, M('gust', 'mean')).tailBasis).toMatchObject({ speed: 'mean', angleDeg: 130, sector: true });
    expect(windComponents(w, 250, 0, M('gust', 'gust')).tailwindKt).toBeCloseTo(16 * -cosD(130), 9);
    expect(windComponents(w, 250, 0, M('half', 'gust')).tailwindKt).toBeCloseTo(11 * -cosD(130), 9);
    // The mean direction is 80 deg off: no tailwind when the sector is ignored.
    const ig = windComponents(w, 250, 0, M('gust', 'ignore'));
    expect(ig.tailwindKt).toBe(0);
    expect(ig.tailBasis).toBeNull();
    // Straight down the tail: the speed itself.
    expect(windComponents({ dirDeg: 70, speedKt: 6, gustKt: 16 }, 250, 0, M('half', 'mean')).tailwindKt).toBeCloseTo(11, 9);
  });
  it('a sector that wraps through 360', () => {
    // Runway 01 (8.7 true), wind 010/12G20 varying 330V050: -38.7..41.3 off the runway.
    const w = { dirDeg: 10, speedKt: 12, gustKt: 20, varying: { from: 330, to: 50 } };
    const d = windComponents(w, 8.7, 0, M('gust', 'mean'));
    expect(d.crosswindKt).toBeCloseTo(Math.max(20 * sinD(1.3), 12 * sinD(41.3)), 9);
    expect(d.crossBasis).toMatchObject({ sector: true, side: 'right' });
    expect(d.crossBasis!.angleDeg).toBeCloseTo(41.3, 9);
    expect(windComponents(w, 8.7, 0, M('gust', 'gust')).crosswindKt).toBeCloseTo(20 * sinD(41.3), 9);
    expect(d.headwindKt).toBeCloseTo(12 * cosD(41.3), 9);
  });
  it('VRB: crosswind and tailwind are the chosen speed, no headwind credit', () => {
    for (const [gust, kt] of [['gust', 20], ['half', 15], ['mean', 10]] as const) {
      const w = windComponents({ dirDeg: null, speedKt: 10, gustKt: 20 }, 190, 1, M(gust, 'mean'));
      expect(w).toMatchObject({ headwindKt: 0, tailwindKt: kt, crosswindKt: kt });
      expect(w.crossBasis).toMatchObject({ speed: gust, speedKt: kt, angleDeg: null, side: 'none' });
    }
  });
  it('calm, whatever the method', () => {
    const w = windComponents({ dirDeg: 0, speedKt: 0, gustKt: null }, 190, 6, M('half', 'gust'));
    expect(w).toMatchObject({ headwindKt: 0, tailwindKt: 0, crosswindKt: 0, crossBasis: null, tailBasis: null });
  });
  it('no gust: every gust setting gives the mean, reported as the mean', () => {
    for (const gust of ['gust', 'half', 'mean'] as const) {
      const w = windComponents({ dirDeg: 220, speedKt: 10 }, 190, 0, M(gust, 'mean'));
      expect(w.crosswindKt).toBeCloseTo(10 * sinD(30), 9);
      expect(w.crossBasis).toMatchObject({ speed: 'mean', speedKt: 10, angleDeg: 30 });
    }
  });
});

describe('wind fields', () => {
  const f = (x: Partial<WindFields>): WindFields => ({ windMode: 'steady', windDir: 180, windKt: 11, gustKt: 23, varFrom: 140, varTo: 220, ...x });
  it('the direction mode decides which fields count', () => {
    expect(windInputOf(f({ windMode: 'steady' }))).toEqual({ dirDeg: 180, speedKt: 11, gustKt: 23, varying: null });
    expect(windInputOf(f({ windMode: 'varying' }))).toEqual({ dirDeg: 180, speedKt: 11, gustKt: 23, varying: { from: 140, to: 220 } });
    expect(windInputOf(f({ windMode: 'vrb' }))).toEqual({ dirDeg: null, speedKt: 11, gustKt: 23 });
  });
  it('varying with a missing end counts as steady; no direction or speed: nothing', () => {
    expect(windInputOf(f({ windMode: 'varying', varTo: null }))!.varying).toBeNull();
    expect(windInputOf(f({ windDir: null }))).toBeNull();
    expect(windInputOf(f({ windKt: null }))).toBeNull();
    expect(windInputOf(f({ windMode: 'vrb', windDir: null }))).not.toBeNull();
  });
  it('speed 0 is calm whatever the mode', () => {
    for (const windMode of ['steady', 'varying', 'vrb'] as const) {
      expect(windInputOf(f({ windMode, windKt: 0, windDir: null }))).toMatchObject({ dirDeg: 0, speedKt: 0 });
    }
  });
  it('a METAR sets the mode to match the report', () => {
    expect(windModeOf(180, 11, null)).toBe('steady');
    expect(windModeOf(180, 11, { from: 140, to: 220 })).toBe('varying');
    expect(windModeOf(null, 4, null)).toBe('vrb');
    expect(windModeOf(null, 0, null)).toBe('steady');
  });
});
