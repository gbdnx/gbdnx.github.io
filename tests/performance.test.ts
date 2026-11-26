import { describe, expect, it } from 'vitest';
import { takeoffDistance, landingDistance, judge, type PerfInput, type PerfResult, type FactorId } from '../src/lib/performance';
import { AA1B } from '../src/data/types/aa1b';
import { isaTempC, pressureAltitudeFt } from '../src/lib/atmosphere';
import { mphToKt, ftToM } from '../src/lib/units';

const climb = AA1B.perf!.variants.find((v) => v.id === 'climb')!;
const cruise = AA1B.perf!.variants.find((v) => v.id === 'cruise')!;

const base = (o: Partial<PerfInput> = {}): PerfInput => ({
  elevationFt: 0,
  qnhHpa: 1013.25,
  oatC: 15,
  wind: { dirDeg: 0, speedKt: 0 },
  runway: { headingDeg: 240, headingUncertaintyDeg: 0, surface: 'paved', slopePct: 0, slopeSignKnown: true },
  wet: false,
  soft: false,
  grassOver20cm: false,
  weightLb: 1560,
  ...o,
});
const rw = (o: Partial<PerfInput['runway']>) => ({ ...base().runway, ...o });

type Ok = Extract<PerfResult, { status: 'ok' }>;
const ok = (r: PerfResult): Ok => {
  if (r.status !== 'ok') throw new Error(`not ok: ${JSON.stringify(r)}`);
  return r;
};
const f = (r: Ok, id: FactorId) => r.lines.find((l) => l.id === id)!.factor;
const TO = (o: Partial<PerfInput> = {}) => ok(takeoffDistance(AA1B.perf!, climb, base(o)));
const LD = (o: Partial<PerfInput> = {}) => ok(landingDistance(AA1B.perf!, base(o)));

describe('take-off: POH table', () => {
  it('sea level, ISA, calm, dry paved: 1550 ft x 1.33', () => {
    const r = TO();
    expect(r.baseFt).toBe(1550);
    expect(r.lines.filter((l) => l.id !== 'safety').every((l) => l.factor === 1)).toBe(true);
    expect(f(r, 'safety')).toBe(1.33);
    expect(r.factoredFt).toBeCloseTo(1550 * 1.33, 9);
  });
  it('cruise-propeller table is used for that variant', () => {
    const r = ok(takeoffDistance(AA1B.perf!, cruise, base()));
    expect(r.baseFt).toBe(1590);
  });
  it('exact table column at 2000 ft PA', () => {
    const r = TO({ elevationFt: 2000, oatC: isaTempC(2000) });
    expect(r.paFt).toBeCloseTo(2000, 6);
    expect(r.baseFt).toBeCloseTo(1810, 6);
    expect(f(r, 'temperature')).toBe(1);
  });
  it('interpolates linearly between altitude columns', () => {
    const r = TO({ elevationFt: 1000, oatC: isaTempC(1000) });
    expect(r.baseFt).toBeCloseTo((1550 + 1810) / 2, 6);
  });
  it('6000 ft is the last column; above it the app refuses', () => {
    expect(TO({ elevationFt: 6000, oatC: isaTempC(6000) }).baseFt).toBeCloseTo(2655, 6);
    const r = takeoffDistance(AA1B.perf!, climb, base({ elevationFt: 6100, oatC: 0 }));
    expect(r.status).toBe('refused');
    if (r.status === 'refused') expect(r.reason).toBe('pa-above-table');
    // high elevation with low QNH pushes PA over the table too
    const q = takeoffDistance(AA1B.perf!, climb, base({ elevationFt: 5900, qnhHpa: 1000, oatC: 0 }));
    expect(q.status).toBe('refused');
  });
  it('below sea-level PA uses the sea-level column (longer, never shorter)', () => {
    const r = TO({ qnhHpa: 1035 });
    expect(r.paFt).toBeLessThan(0);
    expect(r.paUsedFt).toBe(0);
    expect(r.baseFt).toBe(1550);
  });
  it('weights above the table weight are refused', () => {
    const r = takeoffDistance(AA1B.perf!, climb, base({ weightLb: 1560.1 }));
    expect(r).toMatchObject({ status: 'refused', reason: 'weight-above-table' });
  });
  it('lower weights use the 1560 lb figure', () => {
    expect(TO({ weightLb: 1300 }).baseFt).toBe(1550);
    expect(TO({ weightLb: 1300 }).tableWeightLb).toBe(1560);
  });
  it('asks for missing weather', () => {
    const r = takeoffDistance(AA1B.perf!, climb, base({ qnhHpa: null, oatC: null, wind: null }));
    expect(r).toEqual({ status: 'need-input', missing: ['qnh', 'oat', 'wind'] });
    expect(takeoffDistance(AA1B.perf!, climb, base({ elevationFt: null }))).toEqual({ status: 'need-input', missing: ['elevation'] });
  });
});

describe('take-off: wind', () => {
  it('headwind credit from the table headwind columns', () => {
    const r = TO({ wind: { dirDeg: 240, speedKt: 10 } });
    expect(f(r, 'headwind')).toBeCloseTo(1185 / 1550, 10);
    expect(r.factoredFt).toBeCloseTo(1185 * 1.33, 6);
  });
  it('interpolates between headwind columns', () => {
    const r = TO({ wind: { dirDeg: 240, speedKt: 5 } });
    expect(r.baseFt * f(r, 'headwind')).toBeCloseTo((1550 + 1185) / 2, 6);
  });
  it('headwind above 20 kt gets only the 20 kt credit', () => {
    const r = TO({ wind: { dirDeg: 240, speedKt: 30 } });
    expect(f(r, 'headwind')).toBeCloseTo(858 / 1550, 10);
    expect(r.lines.find((l) => l.id === 'headwind')!.params.capped).toBe(true);
  });
  it('bilinear headwind x altitude', () => {
    const r = TO({ elevationFt: 3000, oatC: isaTempC(3000), wind: { dirDeg: 240, speedKt: 15 } });
    const exp = (1399 + 1698 + 1032 + 1266) / 4; // centre of (10-20 kt, 2000-4000 ft)
    expect(r.baseFt * f(r, 'headwind')).toBeCloseTo(exp, 6);
  });
  it('CAA tailwind: x1.2 for a tailwind of 10% of lift-off speed (60 mph assumed)', () => {
    const tenPct = mphToKt(60) * 0.1;
    const r = TO({ wind: { dirDeg: 60, speedKt: tenPct } });
    expect(f(r, 'tailwind')).toBeCloseTo(1.2, 10);
    expect(f(r, 'headwind')).toBe(1);
    const r5 = TO({ wind: { dirDeg: 60, speedKt: 5 } });
    expect(f(r5, 'tailwind')).toBeCloseTo(1 + 0.2 * (5 / tenPct), 10);
  });
  it('gusting tailwind uses the gust', () => {
    const r = TO({ wind: { dirDeg: 60, speedKt: 5, gustKt: 10 } });
    expect(r.wind.tailwindKt).toBeCloseTo(10, 10);
  });
});

describe('take-off: temperature (POH note 2)', () => {
  it('8% per 20 F above standard at sea level', () => {
    const r = TO({ oatC: 25 }); // +10 C = +18 F
    expect(f(r, 'temperature')).toBeCloseTo(1 + 0.08 * (18 / 20), 10);
    expect(r.lines.find((l) => l.id === 'temperature')!.source).toBe('POH');
  });
  it('14% per 20 F at 6000 ft, linear between', () => {
    const r6 = TO({ elevationFt: 6000, oatC: isaTempC(6000) + 20 / 1.8 });
    expect(f(r6, 'temperature')).toBeCloseTo(1.14, 8);
    const r3 = TO({ elevationFt: 3000, oatC: isaTempC(3000) + 20 / 1.8 });
    expect(f(r3, 'temperature')).toBeCloseTo(1.11, 8);
  });
  it('no credit below standard', () => {
    expect(f(TO({ oatC: -10 }), 'temperature')).toBe(1);
  });
  it('below sea-level PA, standard is the sea-level column\'s 15 C', () => {
    const r = TO({ qnhHpa: 1035, oatC: 25 });
    expect(r.isaDevC).toBeCloseTo(10, 10);
  });
});

describe('take-off: surface, slope, safety (CAA)', () => {
  it('dry grass 1.2, wet grass 1.3', () => {
    expect(f(TO({ runway: rw({ surface: 'grass' }) }), 'surface')).toBe(1.2);
    expect(f(TO({ runway: rw({ surface: 'grass' }), wet: true }), 'surface')).toBe(1.3);
  });
  it('wet paved: no CAA take-off factor', () => {
    const r = TO({ wet: true });
    expect(f(r, 'surface')).toBe(1);
    expect(r.lines.find((l) => l.id === 'surface')!.params.noFactor).toBe(true);
  });
  it('soft ground or snow 1.25 on top', () => {
    const r = TO({ runway: rw({ surface: 'grass' }), wet: true, soft: true });
    expect(f(r, 'soft')).toBe(1.25);
    expect(r.factoredFt).toBeCloseTo(1550 * 1.3 * 1.25 * 1.33, 6);
  });
  it('grass over 20 cm: refused, no factor exists', () => {
    expect(takeoffDistance(AA1B.perf!, climb, base({ runway: rw({ surface: 'grass' }), grassOver20cm: true }))).toMatchObject({
      status: 'refused',
      reason: 'long-grass',
    });
    // the long-grass switch has no effect on a paved runway
    expect(takeoffDistance(AA1B.perf!, climb, base({ grassOver20cm: true })).status).toBe('ok');
  });
  it('uphill 2% x1.1, proportional; downhill never reduces', () => {
    expect(f(TO({ runway: rw({ slopePct: 2 }) }), 'slope')).toBeCloseTo(1.1, 10);
    expect(f(TO({ runway: rw({ slopePct: 1 }) }), 'slope')).toBeCloseTo(1.05, 10);
    expect(f(TO({ runway: rw({ slopePct: -2 }) }), 'slope')).toBe(1);
  });
  it('slope of unknown direction is a penalty', () => {
    expect(f(TO({ runway: rw({ slopePct: 0.75, slopeSignKnown: false }) }), 'slope')).toBeCloseTo(1.0375, 10);
  });
  it('unknown slope counts as 0', () => {
    expect(f(TO({ runway: rw({ slopePct: null }) }), 'slope')).toBe(1);
  });
  it('every factor multiplies, safety factor last', () => {
    const r = TO({ oatC: 25, runway: rw({ surface: 'grass', slopePct: 2 }), wind: { dirDeg: 240, speedKt: 10 } });
    const exp = 1185 * (1 + 0.08 * 0.9) * 1.2 * 1.1 * 1.33;
    expect(r.factoredFt).toBeCloseTo(exp, 6);
  });
  it('a switched-off line drops out of the product and is reported', () => {
    const r = TO({ runway: rw({ surface: 'grass' }), disabled: new Set<FactorId>(['surface']) });
    expect(r.factoredFt).toBeCloseTo(1550 * 1.33, 6);
    expect(r.allEnabled).toBe(false);
    expect(r.lines.find((l) => l.id === 'surface')!.enabled).toBe(false);
  });
});

describe('landing', () => {
  it('sea level, ISA, calm, dry paved: 1100 ft x 1.43', () => {
    const r = LD();
    expect(r.baseFt).toBe(1100);
    expect(r.factoredFt).toBeCloseTo(1573, 6);
  });
  it('interpolates and refuses like take-off', () => {
    expect(LD({ elevationFt: 3000, oatC: isaTempC(3000) }).baseFt).toBeCloseTo(1182.5, 6);
    expect(landingDistance(AA1B.perf!, base({ elevationFt: 6500, oatC: 0 })).status).toBe('refused');
  });
  it('POH headwind: 10% per whole 5 kt step, capped at 20 kt', () => {
    expect(f(LD({ wind: { dirDeg: 240, speedKt: 10 } }), 'headwind')).toBeCloseTo(0.8, 10);
    expect(f(LD({ wind: { dirDeg: 240, speedKt: 7.5 } }), 'headwind')).toBeCloseTo(0.9, 10);
    expect(f(LD({ wind: { dirDeg: 240, speedKt: 4.9 } }), 'headwind')).toBe(1);
    expect(f(LD({ wind: { dirDeg: 240, speedKt: 35 } }), 'headwind')).toBeCloseTo(0.6, 10);
  });
  it('landing headwind credit ignores the gust', () => {
    expect(f(LD({ wind: { dirDeg: 240, speedKt: 5, gustKt: 25 } }), 'headwind')).toBeCloseTo(0.9, 10);
  });
  it('CAA temperature 1.05 per 10 C above standard (POH has none)', () => {
    const r = LD({ oatC: 35 });
    expect(f(r, 'temperature')).toBeCloseTo(1.1, 10);
    expect(r.lines.find((l) => l.id === 'temperature')!.source).toBe('CAA');
    expect(f(LD({ oatC: 0 }), 'temperature')).toBe(1);
  });
  it('CAA surface: dry grass 1.15, wet grass 1.35, wet paved 1.15', () => {
    expect(f(LD({ runway: rw({ surface: 'grass' }) }), 'surface')).toBe(1.15);
    expect(f(LD({ runway: rw({ surface: 'grass' }), wet: true }), 'surface')).toBe(1.35);
    expect(f(LD({ wet: true }), 'surface')).toBe(1.15);
  });
  it('downhill penalised, uphill no credit', () => {
    expect(f(LD({ runway: rw({ slopePct: -2 }) }), 'slope')).toBeCloseTo(1.1, 10);
    expect(f(LD({ runway: rw({ slopePct: 2 }) }), 'slope')).toBe(1);
    expect(f(LD({ runway: rw({ slopePct: 0.75, slopeSignKnown: false }) }), 'slope')).toBeCloseTo(1.0375, 10);
  });
  it('tailwind x1.2 per 10% of the reference speed', () => {
    expect(f(LD({ wind: { dirDeg: 60, speedKt: mphToKt(6) } }), 'tailwind')).toBeCloseTo(1.2, 10);
  });
  it('Eshott-like case: 197 ft, QNH 1000, 12 C, wet grass, 8 kt down the runway', () => {
    const r = LD({ elevationFt: 197, qnhHpa: 1000, oatC: 12, runway: rw({ surface: 'grass', headingDeg: 70 }), wet: true, wind: { dirDeg: 70, speedKt: 8 } });
    const pa = pressureAltitudeFt(197, 1000);
    const baseExp = 1100 + (55 * pa) / 2000;
    expect(r.baseFt).toBeCloseTo(baseExp, 6);
    expect(r.factoredFt).toBeCloseTo(baseExp * 0.9 * 1.35 * 1.43, 6);
  });
});

describe('bad input is refused, never credited', () => {
  it('non-number direction, gust, heading, band or weight', () => {
    const bad = [
      base({ wind: { dirDeg: NaN, speedKt: 10 } }),
      base({ wind: { dirDeg: 240, speedKt: 10, gustKt: NaN } }),
      base({ runway: rw({ headingDeg: NaN }) }),
      base({ runway: rw({ headingUncertaintyDeg: NaN }) }),
      base({ weightLb: NaN }),
      base({ wind: { dirDeg: 240, speedKt: -5 } }),
    ];
    for (const b of bad) {
      expect(takeoffDistance(AA1B.perf!, climb, b)).toMatchObject({ status: 'refused', reason: 'bad-input' });
      expect(landingDistance(AA1B.perf!, b)).toMatchObject({ status: 'refused', reason: 'bad-input' });
    }
  });
});

describe('wind sector and heading band in the distance', () => {
  it('a METAR variation sector that swings behind the runway costs a tailwind penalty', () => {
    // Eshott 25 (250 +/-6), wind 170/06 varying 120V220: worst direction is 120, 130 deg off the runway
    const r = TO({ runway: rw({ headingDeg: 250, headingUncertaintyDeg: 6 }), wind: { dirDeg: 170, speedKt: 6, varying: { from: 120, to: 220 } } });
    expect(r.wind.tailwindKt).toBeCloseTo(6 * -Math.cos(((130 + 6) * Math.PI) / 180), 6);
    expect(f(r, 'tailwind')).toBeGreaterThan(1);
    expect(f(r, 'headwind')).toBe(1);
  });
  it('the heading band removes some headwind credit', () => {
    const r = TO({ runway: rw({ headingDeg: 250, headingUncertaintyDeg: 6 }), wind: { dirDeg: 250, speedKt: 10 } });
    expect(r.wind.headwindKt).toBeCloseTo(10 * Math.cos((6 * Math.PI) / 180), 6);
  });
});

describe('judge', () => {
  it('no GO with any factor switched off, but a NO-GO stays a NO-GO', () => {
    expect(judge(1000, 400, false)).toMatchObject({ verdict: 'unknown', factorsOff: true });
    expect(judge(1000, 300, false)).toMatchObject({ verdict: 'nogo', factorsOff: true });
    expect(judge(NaN, 400).verdict).toBe('unknown');
  });
  it('go when required fits, no-go when it does not, unknown without a distance', () => {
    expect(judge(1000, 400).verdict).toBe('go');
    expect(judge(1000, ftToM(1000)).verdict).toBe('go');
    expect(judge(1000, 300).verdict).toBe('nogo');
    expect(judge(1000, null).verdict).toBe('unknown');
    expect(judge(1000, 0).verdict).toBe('unknown');
    expect(judge(1000, 400).marginM).toBeCloseTo(400 - 304.8, 9);
  });
});
