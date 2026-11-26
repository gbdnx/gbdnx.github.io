import { describe, expect, it } from 'vitest';
import { endurance, cruiseAltitudes, cruiseRowsAt, climbAllowanceUsg } from '../src/lib/endurance';
import { AA1B } from '../src/data/types/aa1b';

const climb = AA1B.perf!.variants.find((v) => v.id === 'climb')!;
const cruise = AA1B.perf!.variants.find((v) => v.id === 'cruise')!;

describe('endurance', () => {
  it('Trainer table, 2500 ft 2400 rpm: 5.3 gph', () => {
    const row = cruiseRowsAt(climb, 2500).find((r) => r.rpm === 2400)!;
    expect(row.fuelFlowUsgPerHr).toBe(5.3);
    const e = endurance({ fuelUsg: 22, row, allowanceUsg: 1.6, reserveMin: 45 });
    expect(e.toDryMin).toBeCloseTo((20.4 / 5.3) * 60, 9);
    expect(e.toReserveMin).toBeCloseTo((20.4 / 5.3) * 60 - 45, 9);
    expect(e.reserveUsg).toBeCloseTo(5.3 * 0.75, 9);
  });
  it('fuel below the allowance gives zero, and below reserve goes negative', () => {
    const row = cruiseRowsAt(climb, 2500)[0];
    const e = endurance({ fuelUsg: 1, row, allowanceUsg: 1.6, reserveMin: 45 });
    expect(e.toDryMin).toBe(0);
    expect(e.toReserveMin).toBe(-45);
  });
  it('lists table rows only', () => {
    expect(cruiseAltitudes(climb)).toEqual([2500, 4500, 6500, 8500, 10500]);
    expect(cruiseRowsAt(climb, 8500).map((r) => r.rpm)).toEqual([2600, 2500, 2400, 2300]);
    // rows above 75% power are not offered: the table's leaned fuel flow does not apply there
    expect(cruiseRowsAt(cruise, 2500).map((r) => r.rpm)).toEqual([2400, 2300, 2200, 2100]);
    expect(cruiseRowsAt(climb, 2500).map((r) => r.rpm)).toEqual([2500, 2400, 2300, 2200, 2100]);
  });
  it('climb allowance from the climb table, no extrapolation', () => {
    expect(climbAllowanceUsg(climb.climb, 2500)).toBe(1.6);
    expect(climbAllowanceUsg(climb.climb, 6500)).toBe(2.6);
    expect(climbAllowanceUsg(cruise.climb, 6500)).toBe(2.7);
    expect(climbAllowanceUsg(climb.climb, 3500)).toBeCloseTo(1.85, 10);
    expect(climbAllowanceUsg(climb.climb, 11000)).toBeNull();
  });
});
