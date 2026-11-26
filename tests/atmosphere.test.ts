import { describe, expect, it } from 'vitest';
import { isaTempC, pressureAltitudeFt, densityAltitudeFt, isaDeviationC, paForPressure, pressureAtPa } from '../src/lib/atmosphere';
import { cToF } from '../src/lib/units';

describe('ISA', () => {
  it('temperature 15 C at sea level, lapse 1.98 C per 1000 ft', () => {
    expect(isaTempC(0)).toBeCloseTo(15, 10);
    expect(isaTempC(1000)).toBeCloseTo(13.0188, 4);
    expect(isaDeviationC(0, 25)).toBeCloseTo(10, 10);
  });
  it('matches the POH table standard temperatures (59, 52, 45, 37/38 F)', () => {
    expect(Math.round(cToF(isaTempC(0)))).toBe(59);
    expect(Math.round(cToF(isaTempC(2000)))).toBe(52);
    expect(Math.round(cToF(isaTempC(4000)))).toBe(45);
    expect(cToF(isaTempC(6000))).toBeGreaterThan(37);
    expect(cToF(isaTempC(6000))).toBeLessThan(38);
  });
  it('pressure and pressure altitude are inverses', () => {
    expect(pressureAtPa(0)).toBeCloseTo(1013.25, 10);
    for (const pa of [-1000, 0, 2000, 6000, 10000]) expect(paForPressure(pressureAtPa(pa))).toBeCloseTo(pa, 6);
    expect(pressureAtPa(5000)).toBeCloseTo(843.1, 0);
  });
});

describe('pressure altitude from elevation and QNH', () => {
  it('equals elevation at QNH 1013.25', () => {
    for (const e of [0, 26, 197, 2000, 5000]) expect(pressureAltitudeFt(e, 1013.25)).toBeCloseTo(e, 6);
  });
  it('about 27-28 ft per hPa near sea level', () => {
    const pa = pressureAltitudeFt(0, 1003.25);
    expect(pa).toBeGreaterThan(270);
    expect(pa).toBeLessThan(285);
    const hi = pressureAltitudeFt(0, 1033.25);
    expect(hi).toBeLessThan(-530);
    expect(hi).toBeGreaterThan(-560);
  });
  it('Eshott 197 ft, QNH 990 is about 830 ft', () => {
    const pa = pressureAltitudeFt(197, 990);
    expect(pa).toBeGreaterThan(820);
    expect(pa).toBeLessThan(840);
  });
});

describe('density altitude', () => {
  it('equals pressure altitude at ISA temperature', () => {
    expect(densityAltitudeFt(0, 15)).toBeCloseTo(0, 6);
    expect(densityAltitudeFt(4000, isaTempC(4000))).toBeCloseTo(4000, 4);
  });
  it('rises about 120 ft per C above ISA', () => {
    const da = densityAltitudeFt(0, 25);
    expect(da).toBeGreaterThan(1050);
    expect(da).toBeLessThan(1300);
    expect(densityAltitudeFt(0, 5)).toBeLessThan(0);
  });
});
