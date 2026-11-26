import { describe, expect, it } from 'vitest';
import { interp1, interp2 } from '../src/lib/interp';

describe('interp1', () => {
  const xs = [0, 2000, 4000, 6000];
  const ys = [1100, 1155, 1210, 1265];
  it('is exact at every breakpoint including both edges', () => {
    xs.forEach((x, i) => expect(interp1(xs, ys, x)).toEqual({ ok: true, value: ys[i] }));
  });
  it('is linear between breakpoints', () => {
    expect(interp1(xs, ys, 1000)).toEqual({ ok: true, value: 1127.5 });
    const r = interp1(xs, ys, 5500);
    expect(r.ok && r.value).toBeCloseTo(1251.25, 10);
  });
  it('refuses to extrapolate', () => {
    expect(interp1(xs, ys, -1)).toEqual({ ok: false, reason: 'below' });
    expect(interp1(xs, ys, 6000.5)).toEqual({ ok: false, reason: 'above' });
  });
  it('rejects bad tables and bad input', () => {
    expect(interp1([0, 0], [1, 2], 0).ok).toBe(false);
    expect(interp1([1, 0], [1, 2], 0.5).ok).toBe(false);
    expect(interp1([0, 1], [1], 0.5).ok).toBe(false);
    expect(interp1([], [], 0).ok).toBe(false);
    expect(interp1([0, 1], [1, 2], NaN).ok).toBe(false);
  });
  it('single-point table only answers at that point', () => {
    expect(interp1([5], [7], 5)).toEqual({ ok: true, value: 7 });
    expect(interp1([5], [7], 6).ok).toBe(false);
  });
});

describe('interp2', () => {
  const rows = [0, 10, 20]; // headwind
  const cols = [0, 2000]; // PA
  const grid = [
    [1550, 1810],
    [1185, 1399],
    [858, 1032],
  ];
  it('is exact at grid corners', () => {
    expect(interp2(rows, cols, grid, 0, 0)).toEqual({ ok: true, value: 1550 });
    expect(interp2(rows, cols, grid, 20, 2000)).toEqual({ ok: true, value: 1032 });
  });
  it('is bilinear inside', () => {
    // centre of the 0-10 kt, 0-2000 ft cell: mean of four corners
    const r = interp2(rows, cols, grid, 5, 1000);
    expect(r.ok && r.value).toBeCloseTo((1550 + 1810 + 1185 + 1399) / 4, 10);
  });
  it('refuses outside either axis', () => {
    expect(interp2(rows, cols, grid, 21, 0).ok).toBe(false);
    expect(interp2(rows, cols, grid, 0, 2001).ok).toBe(false);
    expect(interp2(rows, cols, grid, -1, 0).ok).toBe(false);
  });
});
