import { describe, expect, it } from 'vitest';
import {
  cToF, fToC, deltaCToDeltaF, ftToM, mToFt, kgToLb, lbToKg, ktToMph, mphToKt, litresToUsg, usgToLitres,
  lbTo, toLb, usgTo, toUsg, mTo, toM, speedToKt, parseNumber, floorTo, ceilTo, round, KT_PER_MPH,
} from '../src/lib/units';

describe('unit conversions', () => {
  it('weight: 1 lb is exactly 0.45359237 kg', () => {
    expect(lbToKg(1)).toBe(0.45359237);
    expect(lbToKg(1560)).toBeCloseTo(707.604, 3);
    expect(kgToLb(708)).toBeCloseTo(1560.873, 3);
    expect(kgToLb(lbToKg(1097.8))).toBeCloseTo(1097.8, 10);
    expect(lbTo(100, 'lb')).toBe(100);
    expect(lbTo(100, 'kg')).toBeCloseTo(45.359237, 9);
    expect(toLb(45.359237, 'kg')).toBeCloseTo(100, 9);
    expect(toLb(7, 'lb')).toBe(7);
  });
  it('fuel: 1 US gal is exactly 3.785411784 L', () => {
    expect(usgToLitres(1)).toBe(3.785411784);
    expect(usgToLitres(22)).toBeCloseTo(83.279, 3);
    expect(litresToUsg(usgToLitres(13.7))).toBeCloseTo(13.7, 10);
    expect(usgTo(22, 'usg')).toBe(22);
    expect(usgTo(22, 'l')).toBeCloseTo(83.279, 3);
    expect(toUsg(83.27905925, 'l')).toBeCloseTo(22, 6);
  });
  it('distance: 1 ft is exactly 0.3048 m', () => {
    expect(ftToM(1)).toBe(0.3048);
    expect(ftToM(1550)).toBeCloseTo(472.44, 2);
    expect(mToFt(610)).toBeCloseTo(2001.31, 2);
    expect(mTo(100, 'ft')).toBeCloseTo(328.084, 3);
    expect(toM(328.084, 'ft')).toBeCloseTo(100, 3);
    expect(mTo(100, 'm')).toBe(100);
  });
  it('speed: mph to knots via 1609.344 m and 1852 m', () => {
    expect(KT_PER_MPH).toBeCloseTo(0.868976, 6);
    expect(mphToKt(18)).toBeCloseTo(15.64, 2);
    expect(mphToKt(13)).toBeCloseTo(11.30, 2);
    expect(mphToKt(60)).toBeCloseTo(52.14, 2);
    expect(ktToMph(mphToKt(75))).toBeCloseTo(75, 10);
    expect(speedToKt(10, 'kt')).toBe(10);
    expect(speedToKt(10, 'mph')).toBeCloseTo(8.68976, 5);
  });
  it('temperature: absolute and difference', () => {
    expect(cToF(15)).toBe(59);
    expect(cToF(-40)).toBe(-40);
    expect(fToC(59)).toBe(15);
    expect(fToC(37)).toBeCloseTo(2.778, 3);
    expect(deltaCToDeltaF(10)).toBe(18);
    expect(deltaCToDeltaF(-5)).toBe(-9);
  });
  it('parses typed numbers safely', () => {
    expect(parseNumber('85')).toBe(85);
    expect(parseNumber(' 85.5 ')).toBe(85.5);
    expect(parseNumber('85,5')).toBe(85.5);
    expect(parseNumber('-2')).toBe(-2);
    expect(parseNumber('.5')).toBe(0.5);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('1e5')).toBeNull();
    expect(parseNumber('12abc')).toBeNull();
    expect(parseNumber('1,200')).toBeNull(); // thousands or decimal? refuse
    expect(parseNumber('1,25')).toBe(1.25);
    expect(parseNumber('1200')).toBe(1200);
    expect(parseNumber(null)).toBeNull();
    expect(parseNumber(NaN)).toBeNull();
    expect(parseNumber(3)).toBe(3);
  });
  it('rounds in the safe direction', () => {
    expect(floorTo(3.5599, 1)).toBe(3.5);
    expect(floorTo(3.6, 1)).toBe(3.6);
    expect(ceilTo(2061.01, 0)).toBe(2062);
    expect(ceilTo(2061, 0)).toBe(2061);
    expect(round(2.345, 2)).toBe(2.35);
  });
});
