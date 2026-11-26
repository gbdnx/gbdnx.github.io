import { describe, expect, it } from 'vitest';
import { num, hmm, dist, weight, fuel } from '../src/lib/format';

describe('display rounding is in the safe direction', () => {
  it('required distances round up, available round down', () => {
    expect(num(608.01, 0, 'up')).toBe('609');
    expect(num(621.99, 0, 'down')).toBe('621');
    expect(dist(608.01, 'm', 'up')).toBe('609 m');
    expect(dist(100, 'ft', 'near')).toBe('328 ft');
  });
  it('endurance is rounded down, a shortfall rounded away from zero', () => {
    expect(hmm(185.9)).toBe('3:05');
    expect(hmm(60)).toBe('1:00');
    expect(hmm(-45.3)).toBe('−0:46');
    expect(hmm(0)).toBe('0:00');
  });
  it('units', () => {
    expect(weight(1560, 'kg')).toBe('707.6 kg');
    expect(weight(1560, 'lb')).toBe('1,560.0 lb');
    expect(fuel(22, 'l', 'down')).toBe('83 L');
    expect(fuel(16.45, 'usg', 'down')).toBe('16.4 US gal');
  });
});
