import { describe, expect, it } from 'vitest';
import { C150E, F150F, F150H } from '../src/data/types/c150';
import { computeWb, maxFuel } from '../src/lib/wb';
import { takeoffDistance, landingDistance, type PerfInput, type PerfResult, type FactorId } from '../src/lib/performance';
import { cruiseAltitudes, climbAllowanceUsg, cruiseRowsAt } from '../src/lib/endurance';
import { mphToKt } from '../src/lib/units';
import type { Aircraft } from '../src/lib/model';

const ac = (typeId: string, extra: Partial<Aircraft> = {}): Aircraft => ({
  id: 'x', registration: 'G-TEST', typeId, basicWeightLb: 1049, basicArmIn: null, basicMomentLbIn: 33951.5, source: [], flags: [], notes: [], ...extra,
});

const base = (o: Partial<PerfInput> = {}): PerfInput => ({
  elevationFt: 0, qnhHpa: 1013.25, oatC: 15, wind: { dirDeg: 0, speedKt: 0 },
  runway: { headingDeg: 240, headingUncertaintyDeg: 0, surface: 'paved', slopePct: 0, slopeSignKnown: true },
  wet: false, soft: false, grassOver20cm: false, weightLb: 1600, ...o,
});
type Ok = Extract<PerfResult, { status: 'ok' }>;
const ok = (r: PerfResult): Ok => { if (r.status !== 'ok') throw new Error(JSON.stringify(r)); return r; };
const f = (r: Ok, id: FactorId) => r.lines.find((l) => l.id === id)!;
const grass = (o: Partial<PerfInput> = {}) => base({ runway: { ...base().runway, surface: 'grass' }, ...o });

describe('C150 weight and balance (TCDS 3A19 / A13EU)', () => {
  it('limits and envelope', () => {
    for (const t of [C150E, F150F, F150H]) {
      expect(t.mgwLb).toBe(1600);
      expect(t.fuel).toMatchObject({ armIn: 42, usableUsg: 22.5, lbPerUsg: 6 });
      expect(t.envelope.vertices).toEqual([[1100, 31.5], [1280, 31.5], [1600, 32.9], [1600, 37.5], [1100, 37.5]]);
      expect(t.stations.slice(0, 2).map((s) => s.armIn)).toEqual([39, 39]);
    }
    expect(C150E.stations[2]).toMatchObject({ id: 'baggage', armIn: 65, maxLb: 120 });
    expect(C150E.perf).toBeNull();
  });
  it('F150F/H baggage arms are unpublished: needed only when baggage is loaded', () => {
    expect(computeWb(F150H, ac('f150h'), { stations: { seat1: 170, bag1: 20 }, fuelUsg: 10 })).toEqual({
      status: 'incomplete', reason: 'station-arm-unknown', stationIds: ['bag1'],
    });
    expect(maxFuel(F150H, ac('f150h'), { seat1: 170, bag1: 20 })).toEqual({ ok: false, reason: 'station-arm-unknown' });
    expect(computeWb(F150H, ac('f150h'), { stations: { seat1: 170 }, fuelUsg: 10 }).status).toBe('ok');
  });
  it('the 1969 sample loading problem, with the area 1 arm the sample implies', () => {
    // 1038 lb empty (34.1) + oil 11 (-0.1) + fuel 135 (5.7) + 340 (13.3) + area 1 76 lb (4.9) = 1600, 57.9
    const r = computeWb(F150H, ac('f150h', { stationArms: { bag1: 4900 / 76 } }), { stations: { seat1: 170, seat2: 170, bag1: 76 }, fuelUsg: 22.5 });
    if (r.status !== 'ok') throw new Error();
    expect(r.loaded.weightLb).toBe(1600);
    expect(Math.abs(r.loaded.momentLbIn - 57900)).toBeLessThan(150);
    expect(r.allOk).toBe(true);
  });
  it('areas 1 and 2 together are limited to 120 lb', () => {
    const a = ac('f150h', { stationArms: { bag1: 64, bag2: 84 } });
    const r = computeWb(F150H, a, { stations: { seat1: 150, bag1: 100, bag2: 30 }, fuelUsg: 5 });
    if (r.status !== 'ok') throw new Error();
    expect(r.stationLimits.find((s) => s.id === 'bagTotal')).toMatchObject({ weightLb: 130, ok: false });
    expect(r.allOk).toBe(false);
    expect(maxFuel(F150H, a, { seat1: 150, bag1: 100, bag2: 30 })).toEqual({ ok: false, reason: 'station-limit' });
  });
});

describe('C150 take-off (Figure 5-3), F150F and F150H', () => {
  it('table cells', () => {
    const t = F150H.perf!.variants[0].takeoff;
    expect(t.paFt).toEqual([0, 2500, 5000, 7500]);
    expect(t.totalFt).toEqual([[1385, 1660, 1985, 2440], [1035, 1250, 1510, 1875], [730, 890, 1090, 1375]]);
    expect(F150F.perf!.variants[0].takeoff.totalFt).toEqual(t.totalFt);
  });
  it('POH temperature: 10% per 35 F above standard at any altitude', () => {
    const r = ok(takeoffDistance(F150H.perf!, F150H.perf!.variants[0], base({ oatC: 15 + 35 / 1.8 })));
    expect(f(r, 'temperature')).toMatchObject({ source: 'POH' });
    expect(f(r, 'temperature').factor).toBeCloseTo(1.1, 10);
  });
  it('POH dry grass +7%, CAA wet grass 1.3', () => {
    const p = F150H.perf!;
    expect(f(ok(takeoffDistance(p, p.variants[0], grass())), 'surface')).toMatchObject({ source: 'POH', factor: 1.07 });
    expect(f(ok(takeoffDistance(p, p.variants[0], grass({ wet: true }))), 'surface')).toMatchObject({ source: 'CAA', factor: 1.3 });
  });
  it('tailwind factor scaled on 50 mph', () => {
    const p = F150H.perf!;
    const r = ok(takeoffDistance(p, p.variants[0], base({ wind: { dirDeg: 60, speedKt: mphToKt(5) } })));
    expect(f(r, 'tailwind').factor).toBeCloseTo(1.2, 10);
  });
  it('refuses above 7500 ft and above 1600 lb', () => {
    const p = F150H.perf!;
    expect(takeoffDistance(p, p.variants[0], base({ elevationFt: 7600, oatC: 0 })).status).toBe('refused');
    expect(takeoffDistance(p, p.variants[0], base({ weightLb: 1601 })).status).toBe('refused');
  });
});

describe('C150 landing', () => {
  it('F150H table, POH temperature, headwind steps, grass', () => {
    const p = F150H.perf!;
    expect(p.landing!.totalFt).toEqual([1075, 1135, 1195, 1255]);
    const r = ok(landingDistance(p, base({ oatC: 15 + 60 / 1.8, wind: { dirDeg: 240, speedKt: 9 } })));
    expect(r.baseFt).toBe(1075);
    expect(f(r, 'temperature')).toMatchObject({ source: 'POH' });
    expect(f(r, 'temperature').factor).toBeCloseTo(1.1, 10);
    expect(f(r, 'headwind').factor).toBeCloseTo(0.8, 10); // two whole 4 kt steps
    expect(f(ok(landingDistance(p, base({ wind: { dirDeg: 240, speedKt: 40 } }))), 'headwind').factor).toBeCloseTo(0.5, 10);
    expect(f(ok(landingDistance(p, grass())), 'surface')).toMatchObject({ source: 'POH', factor: 1.2 });
    expect(f(ok(landingDistance(p, grass({ wet: true }))), 'surface')).toMatchObject({ source: 'CAA', factor: 1.35 });
  });
  it('F150F has no landing table: refused, nothing borrowed', () => {
    expect(F150F.perf!.landing).toBeNull();
    expect(landingDistance(F150F.perf!, base())).toEqual({ status: 'refused', reason: 'no-table' });
  });
  it('no demonstrated crosswind for any C150', () => {
    expect(F150F.perf!.demonstratedCrosswind).toBeNull();
    expect(F150H.perf!.demonstratedCrosswind).toBeNull();
  });
});

describe('C150 cruise and climb (1A101/DCM6948)', () => {
  it('rows above 75% are not offered; allowance from the climb table', () => {
    const v = F150H.perf!.variants[0];
    for (const a of cruiseAltitudes(v)) for (const r of cruiseRowsAt(v, a)) expect(r.percentPower).toBeLessThanOrEqual(75);
    expect(climbAllowanceUsg(v.climb, 5000)).toBe(1.6);
    expect(climbAllowanceUsg(v.climb, 2500)).toBeCloseTo(1.1, 10);
    // F150F's climb table has fuel at 5000 ft only
    const vf = F150F.perf!.variants[0];
    expect(climbAllowanceUsg(vf.climb, 5000)).toBe(1.6);
    expect(climbAllowanceUsg(vf.climb, 2500)).toBeNull();
  });
});
