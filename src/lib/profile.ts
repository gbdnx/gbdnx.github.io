// Side-view profiles of the obstacle checks: where every mark goes in an SVG, worked out from the check's own
// numbers and nothing else, so the drawing can't disagree with the figures beside it.
//
// Distances run left to right in the direction of flight. Heights are drawn N times the horizontal scale
// (N a whole number, shown on the diagram), so an 8% climb doesn't vanish into the runway line.
// Everything here is in viewBox pixels; the component only places text and applies the theme.

import { SCREEN_FT, type ApproachCheck, type ClimbOutCheck } from './obstacle';
import { ftToM, mTo, mToFt, type DistanceUnit } from './units';

export const PROFILE_W = 360;
/** Plot box: left and right edges, top edge and the ground line, px. */
const L = 38;
const R = PROFILE_W - 10;
const TOP = 26;
const GROUND = 142;
/** Width of the obstacle block, px (it marks a point on the centreline). */
export const OBSTACLE_W = 8;
/** The furthest the obstacle or the 50 ft point sits across the plot, so the climb line and its label have room. */
const CLIMB_FAR = 0.72;
/** The nearest the approach obstacle sits to the left of the plot, so its label has room. */
const APPROACH_NEAR = 0.3;

export type ProfileStatus = 'pos' | 'warn' | 'neg' | 'none';

export interface Tick {
  /** Position in px: x for distance ticks, y for height ticks. */
  at: number;
  /** Distance in the display unit, or height in ft. */
  value: number;
}

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Frame {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  ground: number;
  /** Distance at the left edge, ft (from the start of the run, or from the threshold). */
  x0Ft: number;
  /** Horizontal and vertical scale, px per ft. */
  sx: number;
  sy: number;
  /** Vertical exaggeration: sy / sx, a whole number. */
  exaggeration: number;
  /** Highest height the plot shows, ft. */
  topFt: number;
  /** Baselines of the distance tick labels and of the distance axis title, px. */
  xTickY: number;
  titleY: number;
  xTicks: Tick[];
  yTicks: Tick[];
}

export interface Block {
  /** Left edge, top and height of the drawn block, px. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Centre of the block (the obstacle's position), px. */
  cx: number;
  /** The obstacle's height, ft, and its distance from the start of the run (climb-out) or before the threshold (approach), m. */
  heightFt: number;
  atM: number;
}

/** A vertical dimension between two heights at one x, px; ft is the signed gap (top of the path less the obstacle). */
export interface VDim {
  x: number;
  yObstacle: number;
  yPath: number;
  ft: number;
}

export interface ClimbProfile {
  kind: 'climb';
  frame: Frame;
  /** Runway from the start of the run to the end of the TORA, px along the ground line. */
  runway: { x1: number; x2: number };
  toraM: number;
  /** The factored 50 ft point. */
  fifty: { x: number; y: number; m: number };
  /** Climb line from the 50 ft point to the right edge, or to where it leaves the top of the plot. */
  climb: Segment;
  obstacle: Block;
  /** Null when the aircraft isn't at 50 ft by the obstacle. */
  clearance: VDim | null;
  status: ProfileStatus;
}

export interface ApproachProfile {
  kind: 'approach';
  frame: Frame;
  /** Runway from the threshold to the end of the LDA; x2 is the right edge when the LDA is unknown. */
  runway: { x1: number; x2: number };
  /** The part of the runway before the moved 50 ft point, px. Null when the 50 ft point hasn't moved. */
  lost: { x1: number; x2: number } | null;
  ldaM: number | null;
  effectiveLdaM: number | null;
  /** The 50 ft point (over the threshold, or moved down the runway), and how far it moved, m. */
  fifty: { x: number; y: number; movedM: number };
  /** The approach path through the 50 ft point down to touchdown, from the left edge or the top of the plot. */
  path: Segment;
  /** The manual's path over the threshold, drawn only when the 50 ft point has moved. */
  bookPath: Segment | null;
  /** Touchdown on the path, px. */
  touchdownX: number;
  obstacle: Block;
  /** Obstacle against the manual's path over the threshold: ft is the path less the obstacle (negative: above the path). */
  margin: VDim;
  /** Factored landing distance from the 50 ft point, px, and the figure in m. */
  landing: { x1: number; x2: number; m: number };
  /** Effective LDA less the factored landing distance, m. Null when the LDA is unknown. */
  spareM: number | null;
  status: ProfileStatus;
}

/** The largest tidy whole number at or below n, and never below 1. */
export function exaggerationFor(n: number): number {
  if (!(n >= 1)) return 1;
  const step = n < 10 ? 1 : n < 50 ? 5 : 10;
  return Math.max(1, Math.floor(n / step) * step);
}

/** A tick step of 1, 2 or 5 times a power of ten that gives about `target` ticks over `range`. */
export function niceStep(range: number, target: number): number {
  const raw = range / target;
  if (!(raw > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

/** below: room between the ground line and the baseline of the distance tick labels, px. */
function frame(x0Ft: number, x1Ft: number, needFt: number, unit: DistanceUnit, below: number): Frame {
  const sx = (R - L) / (x1Ft - x0Ft);
  const plotH = GROUND - TOP;
  const exaggeration = exaggerationFor(plotH / (needFt * sx));
  const sy = exaggeration * sx;
  const topFt = plotH / sy;
  const X = (ft: number) => L + (ft - x0Ft) * sx;

  // Distance ticks in the display unit, measured from the same origin as x0Ft.
  const toU = (ft: number) => mTo(ftToM(ft), unit);
  const u0 = toU(x0Ft);
  const u1 = toU(x1Ft);
  const xs = niceStep(u1 - u0, 6);
  const xTicks: Tick[] = [];
  for (let v = Math.ceil(u0 / xs - 1e-9) * xs; v <= u1 + 1e-9; v += xs) {
    const value = Math.round(v * 1e6) / 1e6 || 0;
    const ft = unit === 'm' ? mToFt(value) : value;
    xTicks.push({ at: X(ft), value });
  }
  const ys = niceStep(topFt, 3);
  const yTicks: Tick[] = [];
  for (let v = 0; v <= topFt + 1e-9; v += ys) yTicks.push({ at: GROUND - v * sy, value: Math.round(v * 1e6) / 1e6 });

  const xTickY = GROUND + below;
  const titleY = xTickY + 16;
  const height = titleY + 6;
  return { width: PROFILE_W, height, left: L, right: R, top: TOP, ground: GROUND, x0Ft, sx, sy, exaggeration, topFt, xTicks, yTicks, xTickY, titleY };
}

const xOf = (f: Frame, ft: number) => f.left + (ft - f.x0Ft) * f.sx;
const yOf = (f: Frame, ft: number) => f.ground - ft * f.sy;

function block(f: Frame, atFt: number, heightFt: number, atM: number): Block {
  const cx = xOf(f, atFt);
  const h = Math.max(0, heightFt) * f.sy;
  return { x: cx - OBSTACLE_W / 2, y: f.ground - h, w: OBSTACLE_W, h, cx, heightFt, atM };
}

/**
 * A straight line through (atFt, heightFt) with the given slope (ft of height per ft of distance), drawn from
 * fromFt to toFt and cut where it leaves the top of the plot or meets the ground.
 */
function line(f: Frame, atFt: number, heightFt: number, slope: number, fromFt: number, toFt: number): Segment {
  const h = (x: number) => heightFt + slope * (x - atFt);
  let a = fromFt;
  let b = toFt;
  if (slope !== 0) {
    // The stretch of the line between the ground and the top of the plot.
    const xg = atFt - heightFt / slope;
    const xt = atFt + (f.topFt - heightFt) / slope;
    a = Math.max(a, Math.min(xg, xt));
    b = Math.min(b, Math.max(xg, xt));
  }
  return { x1: xOf(f, a), y1: yOf(f, h(a)), x2: xOf(f, b), y2: yOf(f, h(b)) };
}

type ClimbOk = Extract<ClimbOutCheck, { status: 'ok' }>;
type ApproachOk = Extract<ApproachCheck, { status: 'ok' }>;

const climbStatus = (v: ClimbOk['verdict']): ProfileStatus => (v === 'go' ? 'pos' : v === 'caution' ? 'warn' : v === 'nogo' ? 'neg' : 'none');

/** The take-off side view. Null unless the check worked out a climb. */
export function climbProfile(c: ClimbOutCheck, unit: DistanceUnit): ClimbProfile | null {
  if (c.status !== 'ok') return null;
  const dFt = mToFt(c.obstacle.distanceM);
  const toraFt = c.toObstacleFt - dFt;
  const D = c.requiredFt;
  const farFt = Math.max(c.toObstacleFt, D);
  const x1Ft = farFt / CLIMB_FAR;
  const heightAt = (x: number) => SCREEN_FT + c.gradient * (x - D);
  const need = Math.max(SCREEN_FT, c.obstacle.heightFt, c.heightFt ?? 0) * 1.35;
  const f = frame(0, x1Ft, need, unit, 34);

  const fifty = { x: xOf(f, D), y: yOf(f, SCREEN_FT), m: ftToM(D) };
  const climb = line(f, D, SCREEN_FT, c.gradient, D, x1Ft);
  const obstacle = block(f, c.toObstacleFt, c.obstacle.heightFt, ftToM(c.toObstacleFt));
  const clearance: VDim | null =
    c.heightFt === null
      ? null
      : { x: obstacle.cx, yObstacle: yOf(f, c.obstacle.heightFt), yPath: yOf(f, heightAt(c.toObstacleFt)), ft: heightAt(c.toObstacleFt) - c.obstacle.heightFt };
  return {
    kind: 'climb',
    frame: f,
    runway: { x1: xOf(f, 0), x2: xOf(f, toraFt) },
    toraM: ftToM(toraFt),
    fifty,
    climb,
    obstacle,
    clearance,
    status: climbStatus(c.verdict),
  };
}

/** The landing side view. Null unless the check worked out a path. */
export function approachProfile(c: ApproachCheck, unit: DistanceUnit): ApproachProfile | null {
  if (c.status !== 'ok') return null;
  const dFt = mToFt(c.obstacle.distanceM);
  const P = mToFt(c.displacementM);
  const reqFt = mToFt(c.requiredM);
  const ldaFt = c.ldaM !== null ? mToFt(c.ldaM) : null;
  const farFt = Math.max(ldaFt ?? 0, P + reqFt, P + c.airFt);
  const x1Ft = farFt + 0.03 * (farFt + dFt);
  // Put the obstacle APPROACH_NEAR of the way across: -dFt - x0Ft = APPROACH_NEAR * (x1Ft - x0Ft).
  const x0Ft = (-dFt - APPROACH_NEAR * x1Ft) / (1 - APPROACH_NEAR);
  const bookAt = (x: number) => SCREEN_FT - c.gradient * x;
  const need = Math.max(SCREEN_FT, c.obstacle.heightFt, bookAt(-dFt)) * 1.35;
  const f = frame(x0Ft, x1Ft, need, unit, 58);

  const touchdownFt = P + c.airFt;
  const path = line(f, P, SCREEN_FT, -c.gradient, x0Ft, touchdownFt);
  const bookPath = P > 0 ? line(f, 0, SCREEN_FT, -c.gradient, x0Ft, c.airFt) : null;
  const obstacle = block(f, -dFt, c.obstacle.heightFt, c.obstacle.distanceM);
  const spareM = c.effectiveLdaM !== null ? c.effectiveLdaM - c.requiredM : null;
  return {
    kind: 'approach',
    frame: f,
    runway: { x1: xOf(f, 0), x2: ldaFt !== null ? xOf(f, ldaFt) : f.right },
    lost: P > 0 ? { x1: xOf(f, 0), x2: xOf(f, Math.min(P, ldaFt ?? P)) } : null,
    ldaM: c.ldaM,
    effectiveLdaM: c.effectiveLdaM,
    fifty: { x: xOf(f, P), y: yOf(f, SCREEN_FT), movedM: c.displacementM },
    path,
    bookPath,
    touchdownX: xOf(f, touchdownFt),
    obstacle,
    margin: { x: obstacle.cx, yObstacle: yOf(f, c.obstacle.heightFt), yPath: yOf(f, bookAt(-dFt)), ft: bookAt(-dFt) - c.obstacle.heightFt },
    landing: { x1: xOf(f, P), x2: xOf(f, P + reqFt), m: c.requiredM },
    spareM,
    status: c.verdict === 'go' ? 'pos' : c.verdict === 'nogo' ? 'neg' : 'none',
  };
}
