import { describe, expect, it } from 'vitest';
import { computeWb, maxFuel, basicPoint, type WbResult } from '../src/lib/wb';
import { AA1B } from '../src/data/types/aa1b';
import { kgToLb } from '../src/lib/units';
import { BDNX, POH_SAMPLE, SYNTH, SYNTH_AC } from './helpers';

const ok = (r: ReturnType<typeof computeWb>): WbResult => {
  if (r.status !== 'ok') throw new Error('incomplete');
  return r;
};

describe('G-BDNX weight schedule', () => {
  it('uses the schedule moment 80,730 lb.in for 1097.8 lb (arm 73.54)', () => {
    const b = basicPoint(BDNX)!;
    expect(b.weightLb).toBe(1097.8);
    expect(b.momentLbIn).toBe(80730);
    expect(b.armIn).toBeCloseTo(73.54, 2);
  });
  it('never adds oil: basic + occupants + usable fuel only', () => {
    const r = ok(computeWb(AA1B, BDNX, { stations: { seat1: 180, seat2: 0, baggage: 0 }, fuelUsg: 22 }));
    expect(r.lines.map((l) => l.id)).toEqual(['basic', 'seat1', 'seat2', 'baggage', 'fuel']);
    expect(r.loaded.weightLb).toBeCloseTo(1097.8 + 180 + 132, 9);
    expect(r.loaded.momentLbIn).toBeCloseTo(80730 + 180 * 92.5 + 132 * 84.5, 6);
  });
  it('typical solo flight with full usable fuel is within limits', () => {
    const pilot = kgToLb(85);
    const r = ok(computeWb(AA1B, BDNX, { stations: { seat1: pilot }, fuelUsg: 22 }));
    expect(r.loaded.weightLb).toBeCloseTo(1417.19, 2);
    expect(r.loaded.armIn).toBeCloseTo(77.07, 2);
    expect(r.allOk).toBe(true);
    expect(r.zeroFuel.armIn).toBeCloseTo((80730 + pilot * 92.5) / (1097.8 + pilot), 9);
  });
  it('useful load is 462.2 lb', () => {
    const r = ok(computeWb(AA1B, BDNX, { stations: { seat1: 330.2 }, fuelUsg: 22 }));
    expect(r.mgw.marginLb).toBeCloseTo(0, 9);
    expect(r.mgw.ok).toBe(true);
    const over = ok(computeWb(AA1B, BDNX, { stations: { seat1: 330.3 }, fuelUsg: 22 }));
    expect(over.mgw.ok).toBe(false);
    expect(over.allOk).toBe(false);
  });
  it('a very light pilot puts the zero-fuel CG forward of the envelope', () => {
    const r = ok(computeWb(AA1B, BDNX, { stations: { seat1: 80 }, fuelUsg: 22 }));
    expect(r.cgZeroFuel).toBe(false);
    expect(r.allOk).toBe(false);
  });
  it('baggage over 100 lb fails its own limit', () => {
    const r = ok(computeWb(AA1B, BDNX, { stations: { seat1: 170, baggage: 101 }, fuelUsg: 5 }));
    expect(r.stationLimits.find((s) => s.id === 'baggage')!.ok).toBe(false);
    expect(r.allOk).toBe(false);
  });
  it('fuel above usable capacity fails', () => {
    const r = ok(computeWb(AA1B, BDNX, { stations: { seat1: 170 }, fuelUsg: 22.1 }));
    expect(r.fuel.ok).toBe(false);
    expect(r.allOk).toBe(false);
  });
  it('negative input fails', () => {
    const r = ok(computeWb(AA1B, BDNX, { stations: { seat1: 170, seat2: -10 }, fuelUsg: 5 }));
    expect(r.negativeInput).toBe(true);
    expect(r.allOk).toBe(false);
  });
  it('unknown basic weight is incomplete, never a number', () => {
    const r = computeWb(AA1B, { ...BDNX, basicWeightLb: null }, { stations: {}, fuelUsg: 0 });
    expect(r.status).toBe('incomplete');
  });
  it('a moment that disagrees with weight x arm is refused, not silently preferred', () => {
    const r = computeWb(AA1B, { ...BDNX, basicWeightLb: 1120 }, { stations: { seat1: 170 }, fuelUsg: 10 });
    expect(r).toEqual({ status: 'incomplete', reason: 'basic-mismatch' });
    expect(maxFuel(AA1B, { ...BDNX, basicWeightLb: 1120 }, { seat1: 170 })).toEqual({ ok: false, reason: 'basic-mismatch' });
  });
  it('without a schedule moment, weight x arm is used', () => {
    const b = basicPoint({ ...BDNX, basicMomentLbIn: null })!;
    expect(b.momentLbIn).toBeCloseTo(1097.8 * 73.54, 9);
  });
});

describe('POH sample loading problem (POH 4-5 Figure 7)', () => {
  it('reproduces 1560 lb, moment 123.802 and CG 79.4', () => {
    const r = ok(computeWb(AA1B, POH_SAMPLE, { stations: { seat1: 170, seat2: 170, baggage: 36 }, fuelUsg: 22 }));
    expect(r.loaded.weightLb).toBe(1560);
    expect(r.loaded.momentLbIn).toBeCloseTo(123802, 6);
    expect(Math.round(r.loaded.armIn * 10) / 10).toBe(79.4);
    expect(r.allOk).toBe(true);
    // fuel line 132 lb, moment 11,154
    const fuel = r.lines.find((l) => l.id === 'fuel')!;
    expect(fuel.weightLb).toBe(132);
    expect(fuel.momentLbIn).toBe(11154);
  });
});

describe('max fuel', () => {
  it('capped by tank capacity when nothing else limits', () => {
    const m = maxFuel(AA1B, BDNX, { seat1: kgToLb(80) });
    expect(m).toEqual({ ok: true, usg: 22, limitedBy: 'capacity' });
  });
  it('limited by MGW: two 100 kg occupants', () => {
    const occ = kgToLb(100);
    const m = maxFuel(AA1B, BDNX, { seat1: occ, seat2: occ });
    // (1560 - 1097.8 - 440.92) / 6 = 3.546 USG -> 3.5 (rounded down)
    expect(m).toEqual({ ok: true, usg: 3.5, limitedBy: 'mgw' });
    const at = ok(computeWb(AA1B, BDNX, { stations: { seat1: occ, seat2: occ }, fuelUsg: 3.5 }));
    expect(at.allOk).toBe(true);
    const above = ok(computeWb(AA1B, BDNX, { stations: { seat1: occ, seat2: occ }, fuelUsg: 3.6 }));
    expect(above.mgw.ok).toBe(false);
  });
  it('the answer is always within every limit, at full and at zero fuel', () => {
    for (const p of [100, 140, 170, 200, 230]) {
      for (const q of [0, 120, 170, 220]) {
        for (const b of [0, 30, 60, 100]) {
          const st = { seat1: p, seat2: q, baggage: b };
          const m = maxFuel(AA1B, BDNX, st);
          if (!m.ok) {
            // A refusal must be justified by the zero-fuel point itself.
            const z = ok(computeWb(AA1B, BDNX, { stations: st, fuelUsg: 0 }));
            expect(z.allOk, JSON.stringify(st)).toBe(false);
            continue;
          }
          const r = ok(computeWb(AA1B, BDNX, { stations: st, fuelUsg: m.usg }));
          expect(r.allOk).toBe(true);
          if (m.limitedBy !== 'capacity') {
            const r2 = ok(computeWb(AA1B, BDNX, { stations: st, fuelUsg: m.usg + 0.1 }));
            expect(r2.allOk).toBe(false);
          }
        }
      }
    }
  });
  it('no answer when the zero-fuel point is out of limits', () => {
    expect(maxFuel(AA1B, BDNX, { seat1: 80 })).toEqual({ ok: false, reason: 'zero-fuel-out-of-limits' });
    expect(maxFuel(AA1B, BDNX, { seat1: 250, seat2: 250 })).toEqual({ ok: false, reason: 'zero-fuel-out-of-limits' });
  });
  it('no answer when a station is over its limit or input is negative', () => {
    expect(maxFuel(AA1B, BDNX, { seat1: 170, baggage: 120 })).toEqual({ ok: false, reason: 'station-limit' });
    expect(maxFuel(AA1B, BDNX, { seat1: 170, seat2: -1 })).toEqual({ ok: false, reason: 'negative-input' });
  });
  it('no answer without a basic weight', () => {
    expect(maxFuel(AA1B, { ...BDNX, basicWeightLb: null }, { seat1: 170 })).toEqual({ ok: false, reason: 'basic-weight-unknown' });
  });
});

describe('type-driven stations (synthetic four-seat type)', () => {
  it('uses the type\'s own stations and arms', () => {
    const r = ok(computeWb(SYNTH, SYNTH_AC, { stations: { front: 340, rear: 170, bag1: 50, bag2: 20 }, fuelUsg: 30 }));
    expect(r.lines.map((l) => l.id)).toEqual(['basic', 'front', 'rear', 'bag1', 'bag2', 'fuel']);
    expect(r.loaded.weightLb).toBe(1400 + 340 + 170 + 50 + 20 + 180);
    expect(r.loaded.momentLbIn).toBeCloseTo(1400 * 39 + 340 * 37 + 170 * 73 + 50 * 95 + 20 * 123 + 180 * 48, 6);
  });
  it('a CG-aft limit stops max fuel when fuel moves the CG aft', () => {
    // Fuel arm aft of the aft limit in a made-up case
    const t = { ...SYNTH, fuel: { ...SYNTH.fuel, armIn: 80 } };
    const st = { front: 340, rear: 170, bag1: 120, bag2: 50 };
    const m = maxFuel(t, SYNTH_AC, st);
    expect(m.ok).toBe(true);
    if (m.ok) {
      expect(m.limitedBy).toBe('cg');
      const r = ok(computeWb(t, SYNTH_AC, { stations: st, fuelUsg: m.usg }));
      expect(r.cgLoaded).toBe(true);
      const r2 = ok(computeWb(t, SYNTH_AC, { stations: st, fuelUsg: m.usg + 0.1 }));
      expect(r2.cgLoaded).toBe(false);
    }
  });
});
