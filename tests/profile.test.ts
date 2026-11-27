import { describe, expect, it } from 'vitest';
import { AA1B } from '../src/data/types/aa1b';
import { takeoffDistance, landingDistance, type PerfInput } from '../src/lib/performance';
import { approachCheck, climbOutCheck, SCREEN_FT, type ApproachCheck, type ClimbOutCheck } from '../src/lib/obstacle';
import { approachProfile, climbProfile, exaggerationFor, niceStep, type Frame, type Segment } from '../src/lib/profile';
import type { Obstacle } from '../src/lib/model';
import { mToFt } from '../src/lib/units';

const climbVariant = AA1B.perf!.variants.find((v) => v.id === 'climb')!;
const CLIMB = climbVariant.climbRate!;
const LANDING = AA1B.perf!.landing!;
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

// Independent of the module's own helpers: a distance (ft from the frame's origin) and a height (ft) in px.
const X = (f: Frame, ft: number) => f.left + (ft - f.x0Ft) * f.sx;
const Y = (f: Frame, ft: number) => f.ground - ft * f.sy;
/** Height in ft of a drawn line at px x. */
const heightOn = (f: Frame, s: Segment, x: number) => (f.ground - (s.y1 + ((s.y2 - s.y1) * (x - s.x1)) / (s.x2 - s.x1))) / f.sy;

describe('scale', () => {
  it('exaggeration is a whole number, never below 1, tidied to 5s and 10s when large', () => {
    expect(exaggerationFor(0.4)).toBe(1);
    expect(exaggerationFor(NaN)).toBe(1);
    expect(exaggerationFor(9.9)).toBe(9);
    expect(exaggerationFor(23)).toBe(20);
    expect(exaggerationFor(57)).toBe(50);
  });
  it('tick steps are 1, 2 or 5 times a power of ten', () => {
    expect(niceStep(900, 5)).toBe(200);
    expect(niceStep(3000, 5)).toBe(1000);
    expect(niceStep(140, 3)).toBe(50);
  });
});

describe('climb-out profile', () => {
  const to = TO();
  const D = to.status === 'ok' ? to.factoredFt : NaN;
  const toraM = 610;
  const ob = obs(35, 89.8);

  it('draws only a worked-out check', () => {
    expect(climbProfile(climbOutCheck(null, to, toraM, ob, 1560), 'm')).toBeNull();
    expect(climbProfile(climbOutCheck(CLIMB, null, toraM, ob, 1560), 'm')).toBeNull();
  });

  it('places the runway, the 50 ft point, the obstacle and the clearance by the rule', () => {
    const c = climbOk(climbOutCheck(CLIMB, to, toraM, ob, 1560));
    const p = climbProfile(c, 'm')!;
    const f = p.frame;
    // Heights are exactly N times the horizontal scale.
    expect(Number.isInteger(f.exaggeration)).toBe(true);
    expect(f.sy).toBeCloseTo(f.exaggeration * f.sx, 12);
    // Runway from the start of the run to the end of the TORA.
    expect(f.x0Ft).toBe(0);
    expect(p.runway.x1).toBeCloseTo(f.left, 9);
    expect(p.runway.x2).toBeCloseTo(X(f, mToFt(toraM)), 9);
    expect(p.toraM).toBeCloseTo(toraM, 9);
    // 50 ft at the factored take-off distance.
    expect(p.fifty.x).toBeCloseTo(X(f, D), 9);
    expect(p.fifty.y).toBeCloseTo(Y(f, SCREEN_FT), 9);
    // The obstacle block: centred on TORA + d, h high.
    const atFt = mToFt(toraM + ob.distanceM);
    expect(p.obstacle.cx).toBeCloseTo(X(f, atFt), 9);
    expect(p.obstacle.y).toBeCloseTo(Y(f, ob.heightFt), 9);
    expect(p.obstacle.atM).toBeCloseTo(toraM + ob.distanceM, 9);
    // The climb line starts at the 50 ft point and rises at the gradient (times N on screen).
    expect(p.climb.x1).toBeCloseTo(p.fifty.x, 9);
    expect(p.climb.y1).toBeCloseTo(p.fifty.y, 9);
    expect((p.climb.y1 - p.climb.y2) / (p.climb.x2 - p.climb.x1)).toBeCloseTo(c.gradient * f.exaggeration, 9);
    // Clearance: from the obstacle top to 50 ft + gradient x (TORA + d - D), on the line itself.
    const height = SCREEN_FT + c.gradient * (atFt - D);
    expect(p.clearance!.yObstacle).toBeCloseTo(Y(f, ob.heightFt), 9);
    expect(p.clearance!.yPath).toBeCloseTo(Y(f, height), 9);
    expect(p.clearance!.ft).toBeCloseTo(height - ob.heightFt, 9);
    expect(heightOn(f, p.climb, p.clearance!.x)).toBeCloseTo(height, 6);
    // Everything that matters is inside the plot.
    expect(f.topFt).toBeGreaterThanOrEqual(Math.max(height, ob.heightFt));
    expect(p.obstacle.cx).toBeLessThan(f.right);
    // Caution: under 50 ft clear.
    expect(c.verdict).toBe('caution');
    expect(p.status).toBe('warn');
  });

  it('cuts the climb line at the top of the plot', () => {
    const p = climbProfile(climbOk(climbOutCheck(CLIMB, to, toraM, ob, 1560)), 'm')!;
    expect(p.climb.y2).toBeGreaterThanOrEqual(p.frame.top - 1e-9);
    expect(p.climb.x2).toBeLessThanOrEqual(p.frame.right + 1e-9);
  });

  it('a 50 ft point past the runway end and the obstacle: no clearance, NO-GO', () => {
    const c = climbOk(climbOutCheck(CLIMB, to, 300, obs(20, 30), 1560));
    const p = climbProfile(c, 'm')!;
    expect(p.fifty.x).toBeGreaterThan(p.runway.x2);
    expect(p.fifty.x).toBeGreaterThan(p.obstacle.cx);
    expect(p.clearance).toBeNull();
    expect(p.status).toBe('neg');
  });

  it('an obstacle above the line: negative clearance, NO-GO', () => {
    const p = climbProfile(climbOk(climbOutCheck(CLIMB, to, toraM, obs(120, 89.8), 1560)), 'm')!;
    expect(p.clearance!.ft).toBeLessThan(0);
    expect(p.clearance!.yPath).toBeGreaterThan(p.clearance!.yObstacle);
    expect(p.status).toBe('neg');
  });

  it('distance ticks in the display unit sit where that distance is', () => {
    const c = climbOk(climbOutCheck(CLIMB, to, toraM, ob, 1560));
    for (const unit of ['m', 'ft'] as const) {
      const f = climbProfile(c, unit)!.frame;
      expect(f.xTicks[0].value).toBe(0);
      for (const t of f.xTicks) expect(t.at).toBeCloseTo(X(f, unit === 'm' ? mToFt(t.value) : t.value), 9);
      for (const t of f.yTicks) expect(t.at).toBeCloseTo(Y(f, t.value), 9);
    }
  });
});

describe('approach profile', () => {
  const ld = LD();

  it('draws only a worked-out check', () => {
    expect(approachProfile(approachCheck(LANDING, null, 610, obs(37, 414)), 'm')).toBeNull();
  });

  it('obstacle under the path: 50 ft over the threshold, margin from the path, touchdown after the air distance', () => {
    const c = appOk(approachCheck(LANDING, ld, 500, obs(25, 55)));
    const p = approachProfile(c, 'm')!;
    const f = p.frame;
    const g = SCREEN_FT / c.airFt;
    const dFt = mToFt(55);
    expect(f.sy).toBeCloseTo(f.exaggeration * f.sx, 12);
    // Threshold at distance 0, runway to the LDA.
    expect(p.runway.x1).toBeCloseTo(X(f, 0), 9);
    expect(p.runway.x2).toBeCloseTo(X(f, mToFt(500)), 9);
    expect(p.lost).toBeNull();
    expect(p.bookPath).toBeNull();
    expect(p.fifty.x).toBeCloseTo(X(f, 0), 9);
    expect(p.fifty.y).toBeCloseTo(Y(f, SCREEN_FT), 9);
    // The path descends 50 ft over the air distance.
    expect(p.touchdownX).toBeCloseTo(X(f, c.airFt), 9);
    expect(p.path.x2).toBeCloseTo(p.touchdownX, 9);
    expect(p.path.y2).toBeCloseTo(f.ground, 9);
    expect(heightOn(f, p.path, p.fifty.x)).toBeCloseTo(SCREEN_FT, 6);
    // Obstacle d before the threshold; the margin is the path height there less the obstacle.
    expect(p.obstacle.cx).toBeCloseTo(X(f, -dFt), 9);
    expect(p.margin.yPath).toBeCloseTo(Y(f, SCREEN_FT + g * dFt), 9);
    expect(p.margin.ft).toBeCloseTo(SCREEN_FT + g * dFt - 25, 9);
    expect(heightOn(f, p.path, p.obstacle.cx)).toBeCloseTo(SCREEN_FT + g * dFt, 6);
    // Factored landing distance from the 50 ft point.
    expect(p.landing.x1).toBeCloseTo(X(f, 0), 9);
    expect(p.landing.x2).toBeCloseTo(X(f, mToFt(c.requiredM)), 9);
    expect(p.spareM).toBeCloseTo(500 - c.requiredM, 9);
    expect(p.status).toBe(c.verdict === 'go' ? 'pos' : 'neg');
    // Room for the obstacle's label on the left.
    expect((p.obstacle.cx - f.left) / (f.right - f.left)).toBeCloseTo(0.3, 9);
  });

  it('obstacle over the path: the 50 ft point moves, the path grazes the obstacle and the LDA shrinks', () => {
    const c = appOk(approachCheck(LANDING, ld, 610, obs(120, 100)));
    const p = approachProfile(c, 'm')!;
    const f = p.frame;
    const g = SCREEN_FT / c.airFt;
    const dFt = mToFt(100);
    const moveFt = (120 - SCREEN_FT) / g - dFt;
    expect(p.fifty.movedM).toBeCloseTo(c.displacementM, 9);
    expect(p.fifty.x).toBeCloseTo(X(f, moveFt), 6);
    expect(p.lost!.x1).toBeCloseTo(X(f, 0), 9);
    expect(p.lost!.x2).toBeCloseTo(p.fifty.x, 9);
    // The moved path passes over the obstacle top exactly; the manual's path is 47 ft under it.
    expect(heightOn(f, p.path, p.obstacle.cx)).toBeCloseTo(120, 6);
    expect(heightOn(f, p.bookPath!, X(f, 0))).toBeCloseTo(SCREEN_FT, 6);
    expect(p.margin.ft).toBeCloseTo(SCREEN_FT + g * dFt - 120, 9);
    expect(p.margin.ft).toBeLessThan(0);
    // The factored distance runs from the moved 50 ft point; what's left of the runway is the effective LDA.
    expect(p.landing.x1).toBeCloseTo(p.fifty.x, 9);
    expect(p.landing.x2 - p.landing.x1).toBeCloseTo(mToFt(c.requiredM) * f.sx, 9);
    expect(p.effectiveLdaM).toBeCloseTo(610 - c.displacementM, 9);
    expect(p.spareM).toBeCloseTo(610 - c.displacementM - c.requiredM, 9);
    expect(p.status).toBe('neg');
    expect(f.topFt).toBeGreaterThanOrEqual(120);
  });

  it('an unknown LDA: the runway runs to the right edge and there is no margin', () => {
    const p = approachProfile(appOk(approachCheck(LANDING, ld, null, obs(25, 55))), 'm')!;
    expect(p.runway.x2).toBe(p.frame.right);
    expect(p.spareM).toBeNull();
    expect(p.status).toBe('none');
  });

  it('distance ticks count from the threshold, negative before it', () => {
    const f = approachProfile(appOk(approachCheck(LANDING, ld, 500, obs(25, 55))), 'ft')!.frame;
    const zero = f.xTicks.find((t) => t.value === 0)!;
    expect(zero.at).toBeCloseTo(X(f, 0), 9);
    for (const t of f.xTicks) {
      expect(t.at).toBeCloseTo(X(f, t.value), 9);
      expect(t.value < 0).toBe(t.at < zero.at);
    }
  });
});
