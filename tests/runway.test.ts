import { describe, expect, it } from 'vitest';
import { defaultRunway, effectiveRunway } from '../src/lib/runway';
import { PRESET_AIRFIELDS } from '../src/data/presets';
import type { Airfield, Runway } from '../src/lib/model';

const af = (id: string) => PRESET_AIRFIELDS.find((a) => a.id === id)!;
const rw = (a: Airfield, id: string) => a.runways.find((r) => r.id === id)!;

describe('runway parameters', () => {
  const eshott = af('eshott');

  it('the airfield\'s figures', () => {
    expect(effectiveRunway(eshott, rw(eshott, '07G'))).toMatchObject({
      elevationFt: 197,
      headingDeg: 70,
      headingUncertaintyDeg: 6,
      surface: 'grass',
      slopePct: null,
      toraM: 400,
      ldaM: 400,
    });
  });

  it('untrusted declared distances count as unknown', () => {
    const r: Runway = { ...rw(eshott, '07G'), ddTrusted: false };
    expect(effectiveRunway(eshott, r)).toMatchObject({ toraM: null, ldaM: null });
  });

  it('a slope of unknown direction stays unknown', () => {
    const c = af('carlisle');
    expect(effectiveRunway(c, rw(c, '06')).slopeSignKnown).toBe(false);
  });
});

describe('default runway', () => {
  const eshott = af('eshott');
  const ids = (r: Runway | null) => r?.id;

  it('no wind: the last used, else the first', () => {
    expect(ids(defaultRunway(eshott.runways, null, '25G'))).toBe('25G');
    expect(ids(defaultRunway(eshott.runways, null, null))).toBe('01');
    expect(ids(defaultRunway(eshott.runways, null, 'gone'))).toBe('01');
    expect(defaultRunway([], null, null)).toBeNull();
  });

  it('known wind: the most headwind', () => {
    expect(ids(defaultRunway(eshott.runways, { dirDeg: 250, speedKt: 12 }, '01'))).toBe('25');
    expect(ids(defaultRunway(eshott.runways, { dirDeg: 190, speedKt: 8 }, null))).toBe('19');
    expect(ids(defaultRunway(eshott.runways, { dirDeg: 80, speedKt: 15, gustKt: 25 }, '19'))).toBe('07');
  });

  it('among equal headwinds the last used wins (paved and grass on one heading)', () => {
    const pair = [rw(eshott, '25'), { ...rw(eshott, '25'), id: '25G', designator: '25G', surface: 'grass' as const }];
    expect(ids(defaultRunway(pair, { dirDeg: 250, speedKt: 12 }, '25G'))).toBe('25G');
    expect(ids(defaultRunway(pair, { dirDeg: 250, speedKt: 12 }, '25'))).toBe('25');
  });

  it('calm or variable wind favours no runway: the last used', () => {
    expect(ids(defaultRunway(eshott.runways, { dirDeg: 0, speedKt: 0 }, '07G'))).toBe('07G');
    expect(ids(defaultRunway(eshott.runways, { dirDeg: null, speedKt: 6 }, '19G'))).toBe('19G');
  });

  it('a tailwind counts against a runway', () => {
    const lee = af('leeds-east');
    expect(ids(defaultRunway(lee.runways, { dirDeg: 60, speedKt: 5 }, '24'))).toBe('06');
  });

  it('runways without a heading are passed over', () => {
    const a = af('kirkbride');
    const noHdg = a.runways.map((r) => ({ ...r, headingDeg: null }));
    expect(ids(defaultRunway(noHdg, { dirDeg: 280, speedKt: 10 }, '28'))).toBe('28');
    const mixed = [{ ...a.runways[0], headingDeg: null }, a.runways[1]];
    expect(ids(defaultRunway(mixed, { dirDeg: 100, speedKt: 10 }, null))).toBe('28');
  });
});
