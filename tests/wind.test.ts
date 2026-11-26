import { describe, expect, it } from 'vitest';
import { windComponents, normAngle, cosSinExtremes } from '../src/lib/wind';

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
    expect(cosSinExtremes(-180, 180)).toEqual({ minCos: -1, maxAbsSin: 1 });
  });
});
