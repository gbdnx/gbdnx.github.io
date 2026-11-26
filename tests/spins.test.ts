import { describe, expect, it } from 'vitest';
import { AA1B } from '../src/data/types/aa1b';
import { C150E, F150F, F150H } from '../src/data/types/c150';
import { FR172E } from '../src/data/types/fr172e';
import { computeWb, spinCheck, type WbResult } from '../src/lib/wb';
import type { Aircraft, ReadyType } from '../src/lib/model';
import { S } from '../src/lib/strings';
import { BDNX, SYNTH, SYNTH_AC } from './helpers';

const ac = (typeId: string, extra: Partial<Aircraft> = {}): Aircraft => ({
  id: 'x', registration: 'G-TEST', typeId, basicWeightLb: 1500, basicArmIn: null, basicMomentLbIn: null, source: [], flags: [], notes: [], ...extra,
});
const wbOf = (t: ReadyType, a: Aircraft, stations: Record<string, number>, fuelUsg: number): WbResult => {
  const r = computeWb(t, a, { stations, fuelUsg });
  if (r.status !== 'ok') throw new Error(r.reason);
  return r;
};
const spin = (t: ReadyType, a: Aircraft, stations: Record<string, number>, fuelUsg: number) => spinCheck(t, wbOf(t, a, stations, fuelUsg));

describe('spin data', () => {
  it('C150s: utility only, their own envelope and 1600 lb, flaps up', () => {
    for (const t of [C150E, F150F, F150H]) {
      expect(t.utility).toMatchObject({ envelope: null, maxWeightLb: null, emptyStationIds: [], spins: { status: 'approved', flapsUp: true } });
    }
  });
  it('FR172E: utility envelope and 2200 lb from TCDS A18EU, rear seat and baggage empty', () => {
    const u = FR172E.utility!;
    expect(u.envelope!.vertices).toEqual([[1950, 35], [2200, 37.5], [2200, 40.5], [1950, 40.5]]);
    expect(u.maxWeightLb).toBe(2200);
    expect(u.emptyStationIds).toEqual(['rear', 'baggage']);
    expect(u.spins).toMatchObject({ status: 'approved', flapsUp: false });
    expect(FR172E.flags.map((f) => f.text)).not.toContain('Normal category envelope only.');
  });
  it('AA-1B: spins prohibited (POH 4-1)', () => {
    expect(AA1B.utility!.spins).toMatchObject({ status: 'prohibited', ref: 'POH 4-1' });
  });
});

describe('spin verdict', () => {
  it('a type without utility data gets no verdict', () => {
    expect(spinCheck({ ...SYNTH, utility: undefined }, wbOf(SYNTH, SYNTH_AC, { front: 170 }, 20))).toBeNull();
  });

  it('AA-1B: prohibited whatever the loading', () => {
    expect(spin(AA1B, BDNX, { seat1: 170 }, 22)).toEqual({ status: 'prohibited', ref: 'POH 4-1' });
    expect(spin(AA1B, BDNX, { seat1: 400 }, 22)).toEqual({ status: 'prohibited', ref: 'POH 4-1' });
  });

  describe('C150', () => {
    const c = (typeId: string) => ac(typeId, { basicWeightLb: 1049, basicArmIn: 32.37 });
    it('two up with full tanks inside the envelope: OK, flaps up', () => {
      for (const t of [C150E, F150F, F150H]) expect(spin(t, c(t.id), { seat1: 170, seat2: 170 }, 22.5)).toEqual({ status: 'ok', flapsUp: true });
    });
    it('1600 lb exactly is OK; over it fails on weight', () => {
      // 1049 + 416 + 135 = 1600
      expect(spin(F150H, c('f150h'), { seat1: 208, seat2: 208 }, 22.5)).toEqual({ status: 'ok', flapsUp: true });
      const r = spin(F150H, c('f150h'), { seat1: 210, seat2: 210 }, 22.5);
      expect(r).toMatchObject({ status: 'fail', overLb: 1600, occupied: [] });
    });
    it('CG aft of the envelope fails on CG', () => {
      const r = spin(C150E, ac('c150e', { basicWeightLb: 1049, basicArmIn: 35 }), { seat1: 170, baggage: 120 }, 5);
      expect(r).toMatchObject({ status: 'fail', cgOut: true, overLb: null });
    });
  });

  describe('FR172E boundaries', () => {
    // Front seats 460 lb at 36 in, fuel 40 US gal (240 lb) at 48 in: 1500 + 460 + 240 = 2200 lb.
    const front = { seat1: 230, seat2: 230 };
    const a = ac('fr172e', { basicArmIn: 38 });
    it('2200 lb with the CG inside: OK', () => {
      const r = spin(FR172E, a, front, 40);
      expect(r).toEqual({ status: 'ok', flapsUp: false });
    });
    it('over 2200 lb fails on weight, though the normal category is fine', () => {
      const w = wbOf(FR172E, a, { seat1: 231, seat2: 230 }, 40);
      expect(w.allOk).toBe(true);
      expect(spinCheck(FR172E, w)).toEqual({ status: 'fail', occupied: [], overLb: 2200, cgOut: false, otherLimits: false });
    });
    it('forward limit 37.5 in at 2200 lb: on the line is OK, ahead of it fails', () => {
      // Loaded moment 2200 x 37.5 = 82500 = basic + 16560 (seats) + 11520 (fuel).
      expect(spin(FR172E, ac('fr172e', { basicMomentLbIn: 54420 }), front, 40)).toEqual({ status: 'ok', flapsUp: false });
      expect(spin(FR172E, ac('fr172e', { basicMomentLbIn: 54410 }), front, 40)).toMatchObject({ status: 'fail', cgOut: true });
    });
    it('aft limit 40.5 in: on the line is OK, behind it fails though the normal envelope allows 47.3', () => {
      // 1500 + 460 + 144 (24 US gal) = 2104 lb; 2104 x 40.5 = 85212 = basic + 16560 + 6912.
      expect(spin(FR172E, ac('fr172e', { basicMomentLbIn: 61740 }), front, 24)).toEqual({ status: 'ok', flapsUp: false });
      const w = wbOf(FR172E, ac('fr172e', { basicMomentLbIn: 61750 }), front, 24);
      expect(w.allOk).toBe(true);
      expect(spinCheck(FR172E, w)).toEqual({ status: 'fail', occupied: [], overLb: null, cgOut: true, otherLimits: false });
    });
    it('zero-fuel CG ahead of the forward limit fails', () => {
      // Zero fuel 1960 lb needs 35.1 in; 1960 x 35.05 = 68698 = basic + 16560.
      const r = spin(FR172E, ac('fr172e', { basicMomentLbIn: 52138 }), front, 40);
      expect(r).toMatchObject({ status: 'fail', cgOut: true });
    });
    it('rear seat occupied fails', () => {
      expect(spin(FR172E, a, { seat1: 230, seat2: 200, rear: 30 }, 40)).toMatchObject({ status: 'fail', occupied: ['rear'], overLb: null });
    });
    it('baggage loaded fails', () => {
      expect(spin(FR172E, a, { seat1: 230, seat2: 200, baggage: 30 }, 40)).toMatchObject({ status: 'fail', occupied: ['baggage'], overLb: null });
    });
    it('a full four-seat loading names every failed limit', () => {
      const r = spin(FR172E, ac('fr172e', { basicWeightLb: 1450, basicArmIn: 38 }), { seat1: 180, seat2: 170, rear: 300, baggage: 50 }, 30);
      expect(r).toMatchObject({ status: 'fail', occupied: ['rear', 'baggage'], overLb: 2200 });
    });
    it('below 1950 lb the utility envelope is not charted: not assessed, never a pass', () => {
      expect(spin(FR172E, a, { seat1: 170 }, 20)).toEqual({ status: 'below-chart' });
    });
    it('below the chart but with the rear seat occupied: still a fail', () => {
      expect(spin(FR172E, a, { seat1: 170, rear: 20 }, 20)).toMatchObject({ status: 'fail', occupied: ['rear'] });
    });
  });
});

describe('spin strings', () => {
  it('reads as plain sentences', () => {
    expect(S.spinsOk(true)).toBe('Utility category. Flaps up.');
    expect(S.spinsOk(false)).toBe('Utility category.');
    expect(S.spinsEmpty([S.spinStation.rear])).toBe('Rear seat must be empty.');
    expect(S.spinsEmpty([S.spinStation.rear, S.spinStation.baggage])).toBe('Rear seat and baggage compartment must be empty.');
    expect(S.spinsOver('2200 lb')).toBe('Over 2200 lb.');
  });
});
