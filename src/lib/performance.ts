// Take-off and landing distance. Starts from the manual's table, applies the manual's own
// corrections where it has them and CAA SafetySense factors where it does not, then the CAA general
// safety factor. Every factor is a separate line that can be switched off. Calculation in feet.

import { CAA_FACTORS } from '../data/caa';
import { isaTempC, pressureAltitudeFt, densityAltitudeFt } from './atmosphere';
import { interp1, interp2 } from './interp';
import type { TypePerf, PerfVariant, Surface, TempCorrection } from './model';
import { deltaCToDeltaF, ftToM } from './units';
import { windComponents, type WindInput, type WindComponents, type WindMethod } from './wind';

export type Phase = 'takeoff' | 'landing';

export type FactorId = 'headwind' | 'tailwind' | 'temperature' | 'surface' | 'soft' | 'slope' | 'safety';

export interface FactorLine {
  id: FactorId;
  source: 'POH' | 'CAA';
  factor: number;
  enabled: boolean;
  /** Values the UI needs to describe the line. */
  params: Record<string, number | string | boolean | null>;
}

export interface RunwayConditions {
  headingDeg: number | null;
  headingUncertaintyDeg: number;
  surface: Surface;
  /** Percent, positive = uphill in the direction of the runway. Null = unknown (treated as 0, flagged by the UI). */
  slopePct: number | null;
  slopeSignKnown: boolean;
}

export interface PerfInput {
  elevationFt: number | null;
  qnhHpa: number | null;
  oatC: number | null;
  wind: WindInput | null;
  /** How crosswind and tailwind use the gust and a varying sector. Default: DEFAULT_WIND_METHOD. */
  windMethod?: WindMethod;
  runway: RunwayConditions;
  wet: boolean;
  soft: boolean;
  grassOver20cm: boolean;
  weightLb: number;
  disabled?: ReadonlySet<FactorId>;
}

export type Missing = 'elevation' | 'qnh' | 'oat' | 'wind';

export type PerfResult =
  | { status: 'need-input'; missing: Missing[] }
  | { status: 'refused'; reason: 'pa-above-table' | 'weight-above-table' | 'long-grass' | 'bad-table' | 'bad-input' | 'no-table'; paFt?: number; limit?: number }
  | {
      status: 'ok';
      phase: Phase;
      paFt: number;
      /** Pressure altitude used to enter the table (raised to the lowest column if below it). */
      paUsedFt: number;
      isaDevC: number;
      densityAltFt: number;
      wind: WindComponents;
      tableWeightLb: number;
      baseFt: number;
      lines: FactorLine[];
      factoredFt: number;
      allEnabled: boolean;
    };

function common(inp: PerfInput, paFtTable: number[], tableWeightLb: number) {
  const missing: Missing[] = [];
  if (inp.elevationFt === null || !Number.isFinite(inp.elevationFt)) missing.push('elevation');
  if (inp.qnhHpa === null || !Number.isFinite(inp.qnhHpa)) missing.push('qnh');
  if (inp.oatC === null || !Number.isFinite(inp.oatC)) missing.push('oat');
  if (inp.wind === null || !Number.isFinite(inp.wind.speedKt)) missing.push('wind');
  if (missing.length) return { kind: 'need-input' as const, missing };
  // Anything else that is not a number must never become a credit: refuse.
  const finiteOrNull = (v: number | null | undefined) => v === null || v === undefined || Number.isFinite(v);
  const w = inp.wind!;
  if (
    !finiteOrNull(w.dirDeg) ||
    !finiteOrNull(w.gustKt) ||
    !finiteOrNull(inp.runway.headingDeg) ||
    !Number.isFinite(inp.runway.headingUncertaintyDeg) ||
    !finiteOrNull(inp.runway.slopePct) ||
    !Number.isFinite(inp.weightLb) ||
    inp.weightLb <= 0 ||
    w.speedKt < 0
  )
    return { kind: 'refused' as const, reason: 'bad-input' as const };
  if (inp.grassOver20cm && inp.runway.surface === 'grass') return { kind: 'refused' as const, reason: 'long-grass' as const };
  if (inp.weightLb > tableWeightLb + 1e-9) return { kind: 'refused' as const, reason: 'weight-above-table' as const, limit: tableWeightLb };
  const paFt = pressureAltitudeFt(inp.elevationFt!, inp.qnhHpa!);
  const maxPa = paFtTable[paFtTable.length - 1];
  if (paFt > maxPa + 1e-9) return { kind: 'refused' as const, reason: 'pa-above-table' as const, paFt, limit: maxPa };
  // Below the lowest column the lowest column is used. Distances grow with altitude, so this overstates the distance.
  const paUsedFt = Math.max(paFt, paFtTable[0]);
  // Standard temperature is that of the column actually used, so a sub-sea-level PA does not earn a warmer "standard".
  const isaDevC = inp.oatC! - isaTempC(paUsedFt);
  const wind = windComponents(inp.wind!, inp.runway.headingDeg, inp.runway.headingUncertaintyDeg, inp.windMethod);
  return {
    kind: 'ok' as const,
    paFt,
    paUsedFt,
    isaDevC,
    densityAltFt: densityAltitudeFt(paFt, inp.oatC!),
    wind,
  };
}

const line = (
  id: FactorId,
  source: FactorLine['source'],
  factor: number,
  disabled: ReadonlySet<FactorId> | undefined,
  params: FactorLine['params'] = {},
): FactorLine => ({ id, source, factor, enabled: !disabled?.has(id), params });

function tailwindLine(t: TypePerf, phase: Phase, tailKt: number, disabled?: ReadonlySet<FactorId>): FactorLine {
  const ref = t.tailwindRefSpeed.kt;
  const per = CAA_FACTORS.tailwind.fractionOfLiftoff * ref; // knots of tailwind that earn one full factor
  const full = CAA_FACTORS.tailwind[phase];
  const factor = tailKt > 0 ? 1 + (full - 1) * (tailKt / per) : 1;
  return line('tailwind', 'CAA', factor, disabled, { kt: tailKt, refKt: ref, perKt: per, full });
}

function surfaceLines(t: TypePerf, phase: Phase, inp: PerfInput, disabled?: ReadonlySet<FactorId>): FactorLine[] {
  const { surface } = inp.runway;
  let f = 1;
  let noFactor = false;
  let source: FactorLine['source'] = 'CAA';
  const pohDry = t.corrections.grassDry?.[phase] ?? null;
  if (surface === 'grass' && !inp.wet && pohDry !== null) {
    // The manual's own dry-grass correction.
    f = pohDry;
    source = 'POH';
  } else if (surface === 'grass') {
    // Wet grass: no manual figure, so the CAA wet-grass factor (relative to a hard surface, as the tables are).
    f = (inp.wet ? CAA_FACTORS.wetGrass : CAA_FACTORS.dryGrass)[phase] ?? 1;
  } else if (inp.wet) {
    const v = CAA_FACTORS.wetPaved[phase];
    if (v === null) noFactor = true;
    f = v ?? 1;
  }
  const soft = inp.soft ? CAA_FACTORS.softGround[phase] ?? 1 : 1;
  return [
    line('surface', source, f, disabled, { surface, wet: inp.wet, noFactor }),
    line('soft', 'CAA', soft, disabled, { soft: inp.soft }),
  ];
}

/** Temperature line: the manual's correction if it has one, else CAA. No credit below standard. */
function tempLine(tc: TempCorrection | null, phase: Phase, paUsedFt: number, isaDevC: number, disabled?: ReadonlySet<FactorId>): FactorLine | null {
  if (tc) {
    const xs = tc.pctByPaFt.map((p) => p[0]);
    const pct = interp1(
      xs,
      tc.pctByPaFt.map((p) => p[1]),
      Math.min(Math.max(paUsedFt, xs[0]), xs[xs.length - 1]),
    );
    if (!pct.ok) return null;
    const devF = deltaCToDeltaF(isaDevC);
    const factor = devF > 0 ? 1 + (pct.value / 100) * (devF / tc.perDegF) : 1;
    return line('temperature', 'POH', factor, disabled, { isaDevC, isaDevF: devF, pctPerStep: pct.value, stepF: tc.perDegF });
  }
  const f = CAA_FACTORS.temperature;
  const full = f[phase];
  const factor = isaDevC > 0 ? 1 + (full - 1) * (isaDevC / f.perDegC) : 1;
  return line('temperature', 'CAA', factor, disabled, { isaDevC, full, perDegC: f.perDegC });
}

function slopeLine(phase: Phase, rc: RunwayConditions, disabled?: ReadonlySet<FactorId>): FactorLine {
  const s = rc.slopePct ?? 0;
  const known = rc.slopePct !== null;
  const per = CAA_FACTORS.slope.perPct;
  const full = CAA_FACTORS.slope[phase];
  // Take-off is penalised uphill, landing downhill. Never a credit. Unknown direction: penalise both.
  let penalised = 0;
  if (!rc.slopeSignKnown) penalised = Math.abs(s);
  else if (phase === 'takeoff' && s > 0) penalised = s;
  else if (phase === 'landing' && s < 0) penalised = -s;
  const factor = 1 + (full - 1) * (penalised / per);
  return line('slope', 'CAA', factor, disabled, { slopePct: s, known, signKnown: rc.slopeSignKnown, penalisedPct: penalised });
}

function finish(
  phase: Phase,
  c: Extract<ReturnType<typeof common>, { kind: 'ok' }>,
  tableWeightLb: number,
  baseFt: number,
  lines: FactorLine[],
): PerfResult {
  const factoredFt = lines.reduce((acc, l) => acc * (l.enabled ? l.factor : 1), baseFt);
  return {
    status: 'ok',
    phase,
    paFt: c.paFt,
    paUsedFt: c.paUsedFt,
    isaDevC: c.isaDevC,
    densityAltFt: c.densityAltFt,
    wind: c.wind,
    tableWeightLb,
    baseFt,
    lines,
    factoredFt,
    allEnabled: lines.every((l) => l.enabled),
  };
}

export function takeoffDistance(t: TypePerf, variant: PerfVariant, inp: PerfInput): PerfResult {
  const tbl = variant.takeoff;
  const c = common(inp, tbl.paFt, tbl.weightLb);
  if (c.kind === 'need-input') return { status: 'need-input', missing: c.missing };
  if (c.kind === 'refused') return { status: 'refused', reason: c.reason, paFt: c.paFt, limit: c.limit };
  const d = inp.disabled;

  const base = interp2(tbl.headwindKt, tbl.paFt, tbl.totalFt, 0, c.paUsedFt);
  if (!base.ok) return { status: 'refused', reason: 'bad-table' };

  // Headwind credit from the table's own headwind columns. Above the last column, the last column is used.
  const maxHw = tbl.headwindKt[tbl.headwindKt.length - 1];
  const hwUsed = Math.min(c.wind.headwindKt, maxHw);
  const withHw = interp2(tbl.headwindKt, tbl.paFt, tbl.totalFt, hwUsed, c.paUsedFt);
  if (!withHw.ok) return { status: 'refused', reason: 'bad-table' };
  const lines: FactorLine[] = [
    line('headwind', 'POH', withHw.value / base.value, d, { kt: c.wind.headwindKt, usedKt: hwUsed, capped: c.wind.headwindKt > maxHw, maxKt: maxHw }),
    tailwindLine(t, 'takeoff', c.wind.tailwindKt, d),
  ];

  const tl = tempLine(t.corrections.takeoffTemp, 'takeoff', c.paUsedFt, c.isaDevC, d);
  if (!tl) return { status: 'refused', reason: 'bad-table' };
  lines.push(tl);

  lines.push(...surfaceLines(t, 'takeoff', inp, d));
  lines.push(slopeLine('takeoff', inp.runway, d));
  lines.push(line('safety', 'CAA', CAA_FACTORS.safety.takeoff, d, {}));
  return finish('takeoff', c, tbl.weightLb, base.value, lines);
}

export function landingDistance(t: TypePerf, inp: PerfInput): PerfResult {
  const tbl = t.landing;
  if (!tbl) return { status: 'refused', reason: 'no-table' };
  const c = common(inp, tbl.paFt, tbl.weightLb);
  if (c.kind === 'need-input') return { status: 'need-input', missing: c.missing };
  if (c.kind === 'refused') return { status: 'refused', reason: c.reason, paFt: c.paFt, limit: c.limit };
  const d = inp.disabled;

  const base = interp1(tbl.paFt, tbl.totalFt, c.paUsedFt);
  if (!base.ok) return { status: 'refused', reason: 'bad-table' };

  const lines: FactorLine[] = [];
  const hc = t.corrections.landingHeadwind;
  if (hc) {
    const maxKt = hc.maxCreditKt;
    // "Reduce ... 10% for each 5 knots": credit whole steps only (7 kt earns one step, not 1.4).
    const used = Math.floor(Math.min(c.wind.headwindKt, maxKt) / hc.perKt + 1e-9) * hc.perKt;
    const factor = 1 - (hc.pct / 100) * (used / hc.perKt);
    lines.push(line('headwind', 'POH', factor, d, { kt: c.wind.headwindKt, usedKt: used, capped: c.wind.headwindKt > maxKt, maxKt, pct: hc.pct, perKt: hc.perKt }));
  } else {
    // No manual credit: none is taken (the CAA leaflets give no headwind credit).
    lines.push(line('headwind', 'CAA', 1, d, { kt: c.wind.headwindKt, usedKt: 0, noCredit: true }));
  }
  lines.push(tailwindLine(t, 'landing', c.wind.tailwindKt, d));

  const tl = tempLine(t.corrections.landingTemp, 'landing', c.paUsedFt, c.isaDevC, d);
  if (!tl) return { status: 'refused', reason: 'bad-table' };
  lines.push(tl);

  lines.push(...surfaceLines(t, 'landing', inp, d));
  lines.push(slopeLine('landing', inp.runway, d));
  lines.push(line('safety', 'CAA', CAA_FACTORS.safety.landing, d, {}));
  return finish('landing', c, tbl.weightLb, base.value, lines);
}

export type Verdict = 'go' | 'nogo' | 'unknown';

/**
 * Compare a required distance (ft) with an available distance (m). With any factor switched off the
 * figures are shown but there is no GO: `factorsOff` is set and the verdict is 'unknown' unless it is
 * already a NO-GO.
 */
export function judge(
  requiredFt: number,
  availableM: number | null,
  allEnabled = true,
): { verdict: Verdict; requiredM: number; marginM: number | null; factorsOff: boolean } {
  const requiredM = ftToM(requiredFt);
  const factorsOff = !allEnabled;
  if (!Number.isFinite(requiredFt) || availableM === null || !Number.isFinite(availableM) || availableM <= 0)
    return { verdict: 'unknown', requiredM, marginM: null, factorsOff };
  const marginM = availableM - requiredM;
  if (marginM < 0) return { verdict: 'nogo', requiredM, marginM, factorsOff };
  return { verdict: factorsOff ? 'unknown' : 'go', requiredM, marginM, factorsOff };
}
