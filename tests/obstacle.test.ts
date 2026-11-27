import { describe, expect, it } from 'vitest';
import { AA1B } from '../src/data/types/aa1b';
import { C150E, F150F, F150H } from '../src/data/types/c150';
import { FR172E } from '../src/data/types/fr172e';
import { PRESET_AIRFIELDS } from '../src/data/presets';
import { takeoffDistance, landingDistance, type PerfInput, type PerfResult } from '../src/lib/performance';
import { approachCheck, climbOutCheck, type ApproachCheck, type ClimbOutCheck } from '../src/lib/obstacle';
import { densityRatio } from '../src/lib/atmosphere';
import type { ClimbRateTable, LandingTable, Obstacle } from '../src/lib/model';
import { ftToM, mToFt, mphToKt } from '../src/lib/units';
import poh from '../research/aa1b-poh.json';
import c150 from '../research/c150-poh.json';

const climbVariant = AA1B.perf!.variants.find((v) => v.id === 'climb')!;
const table = climbVariant.climbRate!;

const base = (o: Partial<PerfInput> = {}): PerfInput => ({
  elevationFt: 0,
  qnhHpa: 1013.25,
  oatC: 15,
  wind: { dirDeg: 0, speedKt: 0 },
  runway: { headingDeg: 190, headingUncertaintyDeg: 0, surface: 'paved', slopePct: 0, slopeSignKnown: true },
  wet: false,
  soft: false,
  grassOver20cm: false,
  weightLb: 1560,
  ...o,
});
const TO = (o: Partial<PerfInput> = {}) => takeoffDistance(AA1B.perf!, climbVariant, base(o));
const LD = (o: Partial<PerfInput> = {}) => landingDistance(AA1B.perf!, base(o));
const obs = (heightFt: number, distanceM: number): Obstacle => ({ heightFt, distanceM, note: '' });

type ClimbOk = Extract<ClimbOutCheck, { status: 'ok' }>;
type AppOk = Extract<ApproachCheck, { status: 'ok' }>;
const climbOk = (c: ClimbOutCheck): ClimbOk => {
  if (c.status !== 'ok') throw new Error(`not ok: ${JSON.stringify(c)}`);
  return c;
};
const appOk = (c: ApproachCheck): AppOk => {
  if (c.status !== 'ok') throw new Error(`not ok: ${JSON.stringify(c)}`);
  return c;
};
const factored = (r: PerfResult) => (r.status === 'ok' ? r.factoredFt : NaN);

describe('climb-rate data', () => {
  it('AA-1B: every row of POH Figure 9 at 1560 lb, IAS converted to knots, no hot-day correction', () => {
    for (const v of AA1B.perf!.variants) {
      const src = v.id === 'climb' ? poh.rate_of_climb.Trainer_climb_prop_std : poh.rate_of_climb.TR2_cruise_prop_std;
      expect(v.climbRate!.weightLb).toBe(1560);
      expect(v.climbRate!.hotDay).toBeNull();
      expect(v.climbRate!.rows.map((r) => r.paFt)).toEqual(src.map((r) => r[0]));
      expect(v.climbRate!.rows.map((r) => r.rocFpm)).toEqual(src.map((r) => r[3]));
      v.climbRate!.rows.forEach((r, i) => expect(r.iasKt).toBeCloseTo(mphToKt(src[i][2]), 9));
    }
    expect(table.rows[0]).toMatchObject({ paFt: 0, rocFpm: 705 });
  });

  it('C150: 670 / 440 / 220 fpm at 1600 lb, with the manual\'s 15 fpm per 10 °F hot-day correction', () => {
    for (const t of [F150F, F150H]) {
      const cr = t.perf!.variants[0].climbRate!;
      expect(cr.weightLb).toBe(1600);
      expect(cr.rows.map((r) => [r.paFt, r.rocFpm])).toEqual([
        [0, 670],
        [5000, 440],
        [10000, 220],
      ]);
      expect(cr.hotDay).toMatchObject({ fpmPerStep: 15, stepF: 10 });
    }
  });

  it('FR172E: no performance data at all, so the check has no climb figures', () => {
    expect(FR172E.perf).toBeNull();
    expect(climbOutCheck(null, TO(), 610, obs(40, 100), 1560)).toEqual({ status: 'no-climb-data' });
  });
});

describe('climb-out obstacle', () => {
  it('worked by hand at sea level, ISA, calm: 50 ft + gradient x (TORA + d - D)', () => {
    const to = TO();
    const D = factored(to); // 1550 x 1.33
    expect(D).toBeCloseTo(2061.5, 6);
    const c = climbOk(climbOutCheck(table, to, 700, obs(60, 100), 1560));
    expect(c.rocFpm).toBe(705);
    expect(c.iasKt).toBeCloseTo(mphToKt(89), 9);
    expect(c.tasKt).toBeCloseTo(mphToKt(89), 6); // ISA sea level: TAS = IAS
    expect(c.groundSpeedKt).toBeCloseTo(c.tasKt, 9);
    const gradient = 705 / ((mphToKt(89) * 1852) / 0.3048 / 60);
    expect(c.gradient).toBeCloseTo(gradient, 9);
    const ground = mToFt(800) - D;
    expect(c.climbGroundFt).toBeCloseTo(ground, 9);
    expect(c.heightFt).toBeCloseTo(50 + gradient * ground, 9);
    expect(c.clearanceFt).toBeCloseTo(50 + gradient * ground - 60, 9);
    expect(c.heightFt!).toBeCloseTo(100.7, 1); // 563 ft of climb at 9.0%
    expect(c.verdict).toBe('caution'); // about 40 ft clearance
  });

  it('go at 50 ft clearance or more, caution below 50, no-go below 0', () => {
    const to = TO();
    const c = climbOk(climbOutCheck(table, to, 700, obs(0, 100), 1560));
    expect(c.clearanceFt!).toBeGreaterThanOrEqual(50);
    expect(c.verdict).toBe('go');
    const h = c.heightFt!;
    expect(climbOk(climbOutCheck(table, to, 700, obs(h - 50, 100), 1560)).verdict).toBe('go');
    expect(climbOk(climbOutCheck(table, to, 700, obs(h - 49, 100), 1560)).verdict).toBe('caution');
    expect(climbOk(climbOutCheck(table, to, 700, obs(h, 100), 1560)).verdict).toBe('caution');
    expect(climbOk(climbOutCheck(table, to, 700, obs(h + 1, 100), 1560)).verdict).toBe('nogo');
  });

  it('a low obstacle with the 50 ft point on the runway is cleared, and is still listed', () => {
    const c = climbOk(climbOutCheck(table, TO(), 700, obs(30, 0), 1560));
    expect(c.heightFt!).toBeGreaterThan(50);
    expect(c.clearanceFt!).toBeGreaterThan(20);
    expect(c.obstacle.heightFt).toBe(30);
  });

  it('not at 50 ft by the obstacle: NO-GO with no height', () => {
    const to = TO();
    const toraM = ftToM(factored(to)) - 200; // runway too short and the obstacle only 100 m past it
    const c = climbOk(climbOutCheck(table, to, toraM, obs(10, 100), 1560));
    expect(c.climbGroundFt).toBeLessThan(0);
    expect(c.heightFt).toBeNull();
    expect(c.verdict).toBe('nogo');
  });

  it('runway too short but 50 ft reached before the obstacle: the obstacle line is still worked out', () => {
    const to = TO();
    const toraM = ftToM(factored(to)) - 20;
    const c = climbOk(climbOutCheck(table, to, toraM, obs(20, 100), 1560));
    expect(c.climbGroundFt).toBeCloseTo(mToFt(80), 6);
    expect(c.heightFt!).toBeGreaterThan(50);
  });

  it('a tailwind adds to the ground speed; a headwind earns no credit', () => {
    const tail = TO({ wind: { dirDeg: 10, speedKt: 5 } }); // straight down runway 19
    const head = TO({ wind: { dirDeg: 190, speedKt: 15 } });
    const ct = climbOk(climbOutCheck(table, tail, 900, obs(0, 100), 1560));
    const ch = climbOk(climbOutCheck(table, head, 900, obs(0, 100), 1560));
    expect(ct.tailwindKt).toBeCloseTo(5, 9);
    expect(ct.groundSpeedKt).toBeCloseTo(ct.tasKt + 5, 9);
    expect(ch.tailwindKt).toBe(0);
    expect(ch.groundSpeedKt).toBeCloseTo(ch.tasKt, 9);
    expect(ch.gradient).toBeCloseTo(climbOk(climbOutCheck(table, TO(), 900, obs(0, 100), 1560)).gradient, 9);
  });

  it('hot day without a manual correction: the table is read at the density altitude', () => {
    const hot = TO({ oatC: 30 });
    const c = climbOk(climbOutCheck(table, hot, 900, obs(0, 100), 1560));
    expect(c.byDensityAlt).toBe(true);
    expect(c.enteredAtFt).toBeGreaterThan(1500);
    expect(c.rocFpm).toBeLessThan(705);
    expect(c.hotDayFpm).toBe(0);
    // TAS from the actual density
    expect(c.tasKt).toBeCloseTo(c.iasKt / Math.sqrt(densityRatio(0, 30)), 9);
  });

  it('cold day: no credit, the table is read at the pressure altitude and TAS is never below IAS', () => {
    const c = climbOk(climbOutCheck(table, TO({ oatC: -10 }), 900, obs(0, 100), 1560));
    expect(c.enteredAtFt).toBe(0);
    expect(c.rocFpm).toBe(705);
    expect(c.tasKt).toBeCloseTo(c.iasKt, 9);
  });

  it('below the lowest row: the lowest row (the rate of climb only falls with altitude)', () => {
    const c = climbOk(climbOutCheck(table, TO({ qnhHpa: 1030, oatC: 0 }), 900, obs(0, 100), 1560));
    expect(c.enteredAtFt).toBe(0);
    expect(c.rocFpm).toBe(705);
  });

  it('the manual\'s hot-day correction where it has one (C150: 15 fpm per 10 °F above standard)', () => {
    const v = F150H.perf!.variants[0];
    const to = takeoffDistance(F150H.perf!, v, base({ oatC: 15 + 100 / 9, weightLb: 1600 })); // ISA + 20 °F at sea level
    const c = climbOk(climbOutCheck(v.climbRate, to, 900, obs(0, 100), 1600));
    expect(c.byDensityAlt).toBe(false);
    expect(c.enteredAtFt).toBe(0);
    expect(c.hotDayFpm).toBeCloseTo(30, 6);
    expect(c.rocFpm).toBeCloseTo(640, 6);
  });

  it('interpolates between rows and refuses above the table', () => {
    const at = TO({ elevationFt: 1250, oatC: 15 - 0.0019812 * 1250 });
    const c = climbOk(climbOutCheck(table, at, 900, obs(0, 100), 1560));
    expect(c.enteredAtFt).toBeGreaterThan(1200);
    expect(c.rocFpm).toBeCloseTo(705 - (120 * c.enteredAtFt) / 2500, 6);
    const small: ClimbRateTable = { ...table, rows: table.rows.slice(0, 1) };
    expect(climbOutCheck(small, at, 900, obs(0, 100), 1560)).toMatchObject({ status: 'outside', reason: 'pa-above-table', limit: 0 });
  });

  it('heavier than the climb table: outside the published data', () => {
    expect(climbOutCheck({ ...table, weightLb: 1500 }, TO(), 900, obs(0, 100), 1560)).toMatchObject({ status: 'outside', reason: 'weight-above-table', limit: 1500 });
  });

  it('no take-off figure or no TORA: not assessed', () => {
    expect(climbOutCheck(table, TO({ qnhHpa: null }), 900, obs(0, 100), 1560)).toEqual({ status: 'not-assessed', reason: 'takeoff' });
    expect(climbOutCheck(table, null, 900, obs(0, 100), 1560)).toEqual({ status: 'not-assessed', reason: 'takeoff' });
    expect(climbOutCheck(table, TO(), null, obs(0, 100), 1560)).toEqual({ status: 'not-assessed', reason: 'tora' });
  });

  it('a take-off factor switched off: no GO or caution, a NO-GO still shows', () => {
    const off = takeoffDistance(AA1B.perf!, climbVariant, { ...base(), disabled: new Set(['safety']) });
    const c = climbOk(climbOutCheck(table, off, 700, obs(0, 100), 1560));
    expect(c.factorsOff).toBe(true);
    expect(c.verdict).toBe('unknown');
    expect(climbOk(climbOutCheck(table, off, 700, obs(500, 100), 1560)).verdict).toBe('nogo');
  });
});

// The book's approach: 50 ft of descent over the landing table's total distance less its ground run.
// POH 5-6 Figure 12 at sea level: 1100 - 410 = 690 ft, so 50 / 690 = 7.25%, about 1 in 14.
const LANDING = AA1B.perf!.landing!;
const SL_AIR = 1100 - 410;
const SL_G = 50 / SL_AIR;

describe('landing ground-run data', () => {
  it('AA-1B: the ground run from POH 5-6 Figure 12, row for row with the total', () => {
    expect(LANDING.paFt).toEqual(poh.landing.rows.map((r) => r.pressure_altitude_ft));
    expect(LANDING.groundRunFt).toEqual([410, 430, 460, 490]);
    expect(LANDING.totalFt).toEqual([1100, 1155, 1210, 1265]);
  });

  it('F150H: the ground roll from Figure 5-3; F150F has no landing table, C150E and FR172E no performance data', () => {
    const t = F150H.perf!.landing!;
    expect(t.paFt).toEqual([0, 2500, 5000, 7500]);
    expect(t.groundRunFt).toEqual(c150.landing.tables[0].rows.map((r) => r.ground_roll_ft));
    expect(t.groundRunFt).toEqual([445, 470, 495, 520]);
    expect(C150E.perf).toBeNull();
    expect(F150F.perf!.landing).toBeNull();
    expect(FR172E.perf).toBeNull();
  });
});

describe('approach obstacle', () => {
  it('below the book\'s path at sea level: the full LDA and the margin under the path', () => {
    const ld = LD();
    const c = appOk(approachCheck(LANDING, ld, 610, obs(35, 90)));
    expect(c.totalFt).toBe(1100);
    expect(c.groundRunFt).toBe(410);
    expect(c.airFt).toBe(690);
    expect(c.gradient).toBeCloseTo(SL_G, 12);
    const path = 50 + ((90 / 0.3048) * 50) / 690;
    expect(c.pathFt).toBeCloseTo(path, 9);
    expect(c.pathFt).toBeCloseTo(71.4, 1);
    expect(c.aboveFt).toBeCloseTo(35 - path, 9);
    expect(c.displacementM).toBe(0);
    expect(c.effectiveLdaM).toBe(610);
    expect(c.verdict).toBe('go');
    expect(c.marginM).toBeCloseTo(610 - (1100 * 1.43 * 0.3048), 6);
    expect(c.tableRef).toBe('POH 5-6 Figure 12');
  });

  it('an obstacle exactly on the path leaves the LDA alone', () => {
    const h = 50 + ((100 / 0.3048) * 50) / 690;
    const c = appOk(approachCheck(LANDING, LD(), 610, obs(h, 100)));
    expect(c.displacementM).toBe(0);
    expect(c.effectiveLdaM).toBe(610);
  });

  it('above the path: the 50 ft point moves (h - 50) / g - d down the runway and the LDA shrinks by as much', () => {
    const c = appOk(approachCheck(LANDING, LD(), 610, obs(80, 100)));
    const dFt = 100 / 0.3048;
    const moveFt = ((80 - 50) * 690) / 50 - dFt; // 414 ft - 328.08 ft
    expect(c.aboveFt).toBeCloseTo(80 - (50 + (dFt * 50) / 690), 9);
    expect(c.displacementM).toBeCloseTo(moveFt * 0.3048, 9);
    expect(c.displacementM).toBeCloseTo(26.19, 2);
    expect(c.effectiveLdaM).toBeCloseTo(610 - moveFt * 0.3048, 9);
    // After moving, the path passes exactly over the obstacle.
    expect(50 + (((100 + c.displacementM) / 0.3048) * 50) / 690).toBeCloseTo(80, 9);
  });

  it('the gradient is read where the landing figure is read, between rows, before any factor', () => {
    // 3000 ft pressure altitude, halfway between the 2000 and 4000 ft rows.
    const ld = LD({ elevationFt: 3000, oatC: 15 - 0.0019812 * 3000, wind: { dirDeg: 190, speedKt: 10 }, runway: { headingDeg: 190, headingUncertaintyDeg: 0, surface: 'grass', slopePct: 0, slopeSignKnown: true } });
    if (ld.status !== 'ok') throw new Error('landing not ok');
    expect(ld.paUsedFt).toBeCloseTo(3000, 6);
    const c = appOk(approachCheck(LANDING, ld, 610, obs(0, 100)));
    const total = (1155 + 1210) / 2;
    const ground = (430 + 460) / 2;
    expect(c.airFt).toBeCloseTo(total - ground, 9);
    expect(c.gradient).toBeCloseTo(50 / (total - ground), 12);
    // The headwind and grass change the landing distance, not the path.
    expect(ld.factoredFt).not.toBeCloseTo(total * 1.43, 0);
  });

  it('below the lowest row: the lowest row, as the landing figure uses', () => {
    const c = appOk(approachCheck(LANDING, LD({ qnhHpa: 1030, oatC: 0 }), 610, obs(0, 100)));
    expect(c.airFt).toBe(SL_AIR);
  });

  it('NO-GO when the factored landing distance no longer fits, including an obstacle that takes the whole runway', () => {
    const ld = LD();
    const need = 1100 * 1.43 * 0.3048;
    // Obstacle sized so the effective LDA is 10 m short.
    const disp = 610 - need + 10;
    const h = 50 + (((50 + disp) / 0.3048) * 50) / 690;
    const c = appOk(approachCheck(LANDING, ld, 610, obs(h, 50)));
    expect(c.verdict).toBe('nogo');
    expect(c.marginM).toBeCloseTo(-10, 6);
    const huge = appOk(approachCheck(LANDING, ld, 610, obs(500, 10)));
    expect(huge.effectiveLdaM!).toBeLessThan(0);
    expect(huge.verdict).toBe('nogo');
  });

  it('no ground run in the manual: no check and no fallback slope', () => {
    const noRun: LandingTable = { ...LANDING, groundRunFt: null };
    expect(approachCheck(noRun, LD(), 610, obs(35, 90))).toEqual({ status: 'no-ground-run' });
    expect(approachCheck(noRun, null, 610, obs(35, 90))).toEqual({ status: 'no-ground-run' });
  });

  it('a ground run as long as the total: refused rather than a vertical path', () => {
    const bad: LandingTable = { ...LANDING, groundRunFt: LANDING.totalFt };
    expect(approachCheck(bad, LD(), 610, obs(35, 90))).toEqual({ status: 'outside', reason: 'bad-table' });
  });

  it('unknown LDA, no landing figure or no landing table: not judged', () => {
    expect(appOk(approachCheck(LANDING, LD(), null, obs(35, 90))).verdict).toBe('unknown');
    expect(approachCheck(LANDING, LD({ oatC: null }), 610, obs(35, 90))).toEqual({ status: 'not-assessed', reason: 'landing' });
    expect(approachCheck(LANDING, null, 610, obs(35, 90))).toEqual({ status: 'not-assessed', reason: 'landing' });
    expect(approachCheck(null, null, 610, obs(35, 90))).toEqual({ status: 'not-assessed', reason: 'landing' });
  });

  it('F150H: its own path from Figure 5-3, 1075 - 445 = 630 ft at sea level', () => {
    const ld = landingDistance(F150H.perf!, base({ weightLb: 1600 }));
    const c = appOk(approachCheck(F150H.perf!.landing, ld, 610, obs(35, 90)));
    expect(c.airFt).toBe(630);
    expect(c.pathFt).toBeCloseTo(50 + ((90 / 0.3048) * 50) / 630, 9);
    expect(c.tableRef).toMatch(/Figure 5-3/);
  });
});

describe('worked example: G-BDNX at Eshott, 15 °C, QNH 1013, calm, 1560 lb', () => {
  const af = PRESET_AIRFIELDS.find((a) => a.id === 'eshott')!;
  const r = af.runways.find((x) => x.id === '19')!;
  const inp = base({ elevationFt: af.elevationFt, qnhHpa: 1013, runway: { headingDeg: r.headingDeg, headingUncertaintyDeg: r.headingUncertaintyDeg, surface: r.surface, slopePct: r.slopePct, slopeSignKnown: r.slopeSignKnown } });

  it('Eshott defaults: each end\'s obstacle serves the climb-out one way and the approach the other', () => {
    const o = (id: string) => {
      const x = af.runways.find((y) => y.id === id)!;
      const f = (ob: typeof x.departureObstacle) => (ob ? [ob.heightFt, ob.distanceM] : null);
      return [f(x.departureObstacle), f(x.approachObstacle)];
    };
    expect(o('01')).toEqual([[37, 414.3], [35, 89.8]]);
    expect(o('19')).toEqual([[35, 89.8], [37, 414.3]]);
    expect(o('07')).toEqual([null, [25, 55]]);
    expect(o('25')).toEqual([[25, 55], null]);
    expect(o('01G')).toEqual([[40, 395], [39, 162.9]]);
    expect(o('19G')).toEqual([[39, 162.9], [40, 395]]);
    expect(o('07G')).toEqual([null, [25, 65.6]]);
    expect(o('25G')).toEqual([[25, 65.6], null]);
    // No default where only farm machinery of unknown height is parked: a note asks for it.
    for (const id of ['07', '07G']) expect(af.runways.find((y) => y.id === id)!.flags.map((f) => f.text).join()).toMatch(/climb-out obstacle/);
    for (const id of ['25', '25G']) expect(af.runways.find((y) => y.id === id)!.flags.map((f) => f.text).join()).toMatch(/approach obstacle/);
    for (const rw of af.runways) {
      for (const ob of [rw.departureObstacle, rw.approachObstacle]) if (ob) expect(ob.source, rw.id).toMatch(/EA LIDAR \(Dec 2018\)/);
      expect(rw.source.some((s) => /Environment Agency/.test(s.text) && /Open Government Licence/.test(s.text)), rw.id).toBe(true);
    }
    // Other presets carry none.
    for (const a of PRESET_AIRFIELDS.filter((x) => x.id !== 'eshott')) for (const rw of a.runways) expect(rw.departureObstacle ?? rw.approachObstacle).toBeUndefined();
  });

  it('defaults at Eshott 19: the 35 ft trees about 90 m past the far end, 37 ft trees 414 m before the threshold', () => {
    const to = takeoffDistance(AA1B.perf!, climbVariant, inp);
    const c = climbOk(climbOutCheck(table, to, r.toraM, r.departureObstacle!, 1560));
    // 50 ft at 641 m, 59 m short of the trees: about 67 ft there, 32 ft clearance.
    expect(c.heightFt!).toBeCloseTo(67.0, 0);
    expect(c.clearanceFt!).toBeCloseTo(32.0, 0);
    expect(c.verdict).toBe('caution');
    const ld = landingDistance(AA1B.perf!, inp);
    expect(appOk(approachCheck(LANDING, ld, r.ldaM, r.approachObstacle!)).verdict).toBe('go');
  });

  it('a 40 ft tree 100 m past the end: about 69 ft there, 29 ft clearance, caution', () => {
    const to = takeoffDistance(AA1B.perf!, climbVariant, inp);
    const c = climbOk(climbOutCheck(table, to, r.toraM, { heightFt: 40, distanceM: 100, note: 'trees' }, 1560));
    expect(ftToM(c.requiredFt)).toBeCloseTo(641, 0); // already longer than the 610 m TORA
    expect(c.heightFt!).toBeCloseTo(69.98, 1);
    expect(c.clearanceFt!).toBeCloseTo(29.98, 1);
    expect(c.verdict).toBe('caution');
  });

  // The approach figures at Eshott, worked from the book: PA = 197 ft + (1013.25 - 1013) hPa x ~27.3 ft = 203.8 ft.
  // Total 1100 + 55 x 203.8 / 2000 = 1105.6 ft, ground run 410 + 20 x 203.8 / 2000 = 412.0 ft: 50 ft over 693.6 ft.
  const ldAt = (id: string) => {
    const x = af.runways.find((y) => y.id === id)!;
    return { x, ld: landingDistance(AA1B.perf!, base({ elevationFt: af.elevationFt, qnhHpa: 1013, runway: { headingDeg: x.headingDeg, headingUncertaintyDeg: x.headingUncertaintyDeg, surface: x.surface, slopePct: x.slopePct, slopeSignKnown: x.slopeSignKnown } })) };
  };
  const bookAir = (pa: number) => 1100 + (55 * pa) / 2000 - (410 + (20 * pa) / 2000);

  it('defaults at Eshott 01: the 35 ft trees 89.8 m before the threshold are under the path by about 36 ft, GO', () => {
    const { x, ld } = ldAt('01');
    if (ld.status !== 'ok') throw new Error('landing not ok');
    expect(ld.paFt).toBeCloseTo(203.8, 1);
    const c = appOk(approachCheck(LANDING, ld, x.ldaM, x.approachObstacle!));
    const air = bookAir(ld.paFt);
    expect(c.airFt).toBeCloseTo(air, 9);
    expect(air).toBeCloseTo(693.6, 1);
    const path = 50 + ((89.8 / 0.3048) * 50) / air;
    expect(c.pathFt).toBeCloseTo(path, 9);
    expect(c.pathFt).toBeCloseTo(71.2, 1);
    expect(-c.aboveFt).toBeCloseTo(36.2, 1);
    expect(c.effectiveLdaM).toBe(610);
    expect(c.verdict).toBe('go');
  });

  it('defaults at Eshott 07: the 25 ft trees 55 m before the threshold are under the path by about 38 ft, GO', () => {
    const { x, ld } = ldAt('07');
    if (ld.status !== 'ok') throw new Error('landing not ok');
    const c = appOk(approachCheck(LANDING, ld, x.ldaM, x.approachObstacle!));
    const path = 50 + ((55 / 0.3048) * 50) / bookAir(ld.paFt);
    expect(c.pathFt).toBeCloseTo(path, 9);
    expect(c.pathFt).toBeCloseTo(63.0, 1);
    expect(-c.aboveFt).toBeCloseTo(38.0, 1);
    expect(c.effectiveLdaM).toBe(500);
    expect(c.verdict).toBe('go');
    expect(c.marginM).toBeCloseTo(500 - ftToM(ld.factoredFt), 9);
  });
});
