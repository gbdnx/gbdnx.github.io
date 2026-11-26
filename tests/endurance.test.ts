import { describe, expect, it } from 'vitest';
import { endurance, cruiseAltitudes, cruiseRowsAt, climbAllowanceUsg, planningFuelFlow } from '../src/lib/endurance';
import { AA1B } from '../src/data/types/aa1b';
import { PRESET_AIRCRAFT } from '../src/data/presets';
import { LITRES_PER_USG, toUsg, usgTo } from '../src/lib/units';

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

describe('planning fuel burn: the higher of it and the table', () => {
  const row = cruiseRowsAt(climb, 2500).find((r) => r.rpm === 2400)!; // 5.3 US gal/h
  const burn23 = 23 / LITRES_PER_USG; // 6.0760... US gal/h

  it('planning burn higher: it is used, reserve and endurance follow it', () => {
    expect(planningFuelFlow(5.3, burn23)).toEqual({ usgPerHr: burn23, source: 'planning' });
    const e = endurance({ fuelUsg: 22, row, allowanceUsg: 1.6, reserveMin: 45, planningBurnUsgPerHr: burn23 });
    expect(e.fuelFlowSource).toBe('planning');
    expect(e.fuelFlowUsgPerHr).toBe(burn23);
    expect(e.toDryMin).toBeCloseTo((20.4 / burn23) * 60, 9);
    expect(e.reserveUsg).toBeCloseTo(burn23 * 0.75, 9);
  });
  it('table higher: the table is used', () => {
    expect(planningFuelFlow(6.5, burn23)).toEqual({ usgPerHr: 6.5, source: 'poh' });
    const e = endurance({ fuelUsg: 22, row, allowanceUsg: 1.6, reserveMin: 45, planningBurnUsgPerHr: 4 });
    expect(e.fuelFlowSource).toBe('poh');
    expect(e.fuelFlowUsgPerHr).toBe(5.3);
  });
  it('no planning burn: unchanged from the table alone', () => {
    expect(planningFuelFlow(5.3, null)).toEqual({ usgPerHr: 5.3, source: 'poh' });
    expect(planningFuelFlow(5.3, undefined)).toEqual({ usgPerHr: 5.3, source: 'poh' });
    const without = endurance({ fuelUsg: 22, row, allowanceUsg: 1.6, reserveMin: 45 });
    const withNull = endurance({ fuelUsg: 22, row, allowanceUsg: 1.6, reserveMin: 45, planningBurnUsgPerHr: null });
    expect(withNull).toEqual(without);
    expect(without.fuelFlowUsgPerHr).toBe(5.3);
  });
  it('zero, negative or NaN planning burn is ignored; a tie goes to the table', () => {
    for (const bad of [0, -6, Number.NaN]) expect(planningFuelFlow(5.3, bad)).toEqual({ usgPerHr: 5.3, source: 'poh' });
    expect(planningFuelFlow(5.3, 5.3).source).toBe('poh');
  });
  it('L/h and US gal/h convert at 3.785411784 L per US gal', () => {
    expect(toUsg(23, 'l')).toBeCloseTo(6.076, 3);
    expect(toUsg(23, 'l')).toBe(23 / 3.785411784);
    expect(usgTo(toUsg(23, 'l'), 'l')).toBeCloseTo(23, 12);
    expect(usgTo(5.3, 'l')).toBeCloseTo(20.0627, 4);
    expect(toUsg(6, 'usg')).toBe(6);
  });
  it('G-BDNX plans on 23 L/h; the other presets have no planning burn', () => {
    const bdnx = PRESET_AIRCRAFT.find((a) => a.id === 'g-bdnx')!;
    expect(bdnx.planningBurnUsgPerHr).toBe(23 / LITRES_PER_USG);
    expect(usgTo(bdnx.planningBurnUsgPerHr!, 'l')).toBeCloseTo(23, 12);
    for (const a of PRESET_AIRCRAFT.filter((x) => x.id !== 'g-bdnx')) expect(a.planningBurnUsgPerHr ?? null, a.id).toBeNull();
  });
});
