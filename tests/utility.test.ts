import { describe, expect, it } from 'vitest';
import { AA1B } from '../src/data/types/aa1b';
import { C150E, F150F, F150H } from '../src/data/types/c150';
import { FR172E } from '../src/data/types/fr172e';
import { computeWb, utilityCheck, type WbResult } from '../src/lib/wb';
import type { Aircraft, ReadyType } from '../src/lib/model';
import { S } from '../src/lib/strings';
import { BDNX } from './helpers';

const ac = (typeId: string, extra: Partial<Aircraft> = {}): Aircraft => ({
  id: 'x', registration: 'G-TEST', typeId, basicWeightLb: 1500, basicArmIn: null, basicMomentLbIn: null, source: [], flags: [], notes: [], ...extra,
});
const wbOf = (t: ReadyType, a: Aircraft, stations: Record<string, number>, fuelUsg: number): WbResult => {
  const r = computeWb(t, a, { stations, fuelUsg });
  if (r.status !== 'ok') throw new Error(r.reason);
  return r;
};
const util = (t: ReadyType, a: Aircraft, stations: Record<string, number>, fuelUsg: number) => utilityCheck(t, wbOf(t, a, stations, fuelUsg));

describe('utility data', () => {
  it('only the FR172E has separate utility limits', () => {
    for (const t of [AA1B, C150E, F150F, F150H]) expect(t.utility).toBeUndefined();
  });
  it('FR172E: utility envelope and 2200 lb from TCDS A18EU, rear seat and baggage empty', () => {
    const u = FR172E.utility!;
    expect(u.envelope.vertices).toEqual([[1950, 35], [2200, 37.5], [2200, 40.5], [1950, 40.5]]);
    expect(u.maxWeightLb).toBe(2200);
    expect(u.emptyStationIds).toEqual(['rear', 'baggage']);
  });
});

describe('utility verdict', () => {
  it('a type without utility data gets no verdict', () => {
    expect(utilityCheck(AA1B, wbOf(AA1B, BDNX, { seat1: 170 }, 22))).toBeNull();
  });

  describe('FR172E boundaries', () => {
    // Front seats 460 lb at 36 in, fuel 40 US gal (240 lb) at 48 in: 1500 + 460 + 240 = 2200 lb.
    const front = { seat1: 230, seat2: 230 };
    const a = ac('fr172e', { basicArmIn: 38 });
    it('2200 lb with the CG inside: OK', () => {
      const r = util(FR172E, a, front, 40);
      expect(r).toEqual({ status: 'ok' });
    });
    it('over 2200 lb fails on weight, though the normal category is fine', () => {
      const w = wbOf(FR172E, a, { seat1: 231, seat2: 230 }, 40);
      expect(w.allOk).toBe(true);
      expect(utilityCheck(FR172E, w)).toEqual({ status: 'fail', occupied: [], overLb: 2200, cgOut: false, otherLimits: false });
    });
    it('forward limit 37.5 in at 2200 lb: on the line is OK, ahead of it fails', () => {
      // Loaded moment 2200 x 37.5 = 82500 = basic + 16560 (seats) + 11520 (fuel).
      expect(util(FR172E, ac('fr172e', { basicMomentLbIn: 54420 }), front, 40)).toEqual({ status: 'ok' });
      expect(util(FR172E, ac('fr172e', { basicMomentLbIn: 54410 }), front, 40)).toMatchObject({ status: 'fail', cgOut: true });
    });
    it('aft limit 40.5 in: on the line is OK, behind it fails though the normal envelope allows 47.3', () => {
      // 1500 + 460 + 144 (24 US gal) = 2104 lb; 2104 x 40.5 = 85212 = basic + 16560 + 6912.
      expect(util(FR172E, ac('fr172e', { basicMomentLbIn: 61740 }), front, 24)).toEqual({ status: 'ok' });
      const w = wbOf(FR172E, ac('fr172e', { basicMomentLbIn: 61750 }), front, 24);
      expect(w.allOk).toBe(true);
      expect(utilityCheck(FR172E, w)).toEqual({ status: 'fail', occupied: [], overLb: null, cgOut: true, otherLimits: false });
    });
    it('zero-fuel CG ahead of the forward limit fails', () => {
      // Zero fuel 1960 lb needs 35.1 in; 1960 x 35.05 = 68698 = basic + 16560.
      const r = util(FR172E, ac('fr172e', { basicMomentLbIn: 52138 }), front, 40);
      expect(r).toMatchObject({ status: 'fail', cgOut: true });
    });
    it('rear seat occupied fails', () => {
      expect(util(FR172E, a, { seat1: 230, seat2: 200, rear: 30 }, 40)).toMatchObject({ status: 'fail', occupied: ['rear'], overLb: null });
    });
    it('baggage loaded fails', () => {
      expect(util(FR172E, a, { seat1: 230, seat2: 200, baggage: 30 }, 40)).toMatchObject({ status: 'fail', occupied: ['baggage'], overLb: null });
    });
    it('a full four-seat loading names every failed limit', () => {
      const r = util(FR172E, ac('fr172e', { basicWeightLb: 1450, basicArmIn: 38 }), { seat1: 180, seat2: 170, rear: 300, baggage: 50 }, 30);
      expect(r).toMatchObject({ status: 'fail', occupied: ['rear', 'baggage'], overLb: 2200 });
    });
    it('below 1950 lb the utility envelope is not charted: not assessed, never a pass', () => {
      expect(util(FR172E, a, { seat1: 170 }, 20)).toEqual({ status: 'below-chart' });
    });
    it('below the chart but with the rear seat occupied: still a fail', () => {
      expect(util(FR172E, a, { seat1: 170, rear: 20 }, 20)).toMatchObject({ status: 'fail', occupied: ['rear'] });
    });
  });
});

describe('utility strings', () => {
  it('reads as plain sentences', () => {
    expect(S.mustBeEmpty([S.utilityStation.rear])).toBe('Rear seat must be empty.');
    expect(S.mustBeEmpty([S.utilityStation.rear, S.utilityStation.baggage])).toBe('Rear seat and baggage compartment must be empty.');
    expect(S.utilityOver('2200 lb')).toBe('Over 2200 lb.');
  });
});
