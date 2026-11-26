// Linear interpolation that refuses to extrapolate. Outside the breakpoints the result is
// { ok: false }: the caller decides whether a conservative clamp is valid, and says so.

export type Interp = { ok: true; value: number } | { ok: false; reason: 'below' | 'above' | 'bad-table' };

const EPS = 1e-9;

/** Interpolate y at x on ascending breakpoints xs. Exact at breakpoints, refuses outside [xs0, xsN]. */
export function interp1(xs: number[], ys: number[], x: number): Interp {
  if (xs.length === 0 || xs.length !== ys.length || !Number.isFinite(x)) return { ok: false, reason: 'bad-table' };
  for (let i = 1; i < xs.length; i++) if (!(xs[i] > xs[i - 1])) return { ok: false, reason: 'bad-table' };
  if (x < xs[0] - EPS) return { ok: false, reason: 'below' };
  if (x > xs[xs.length - 1] + EPS) return { ok: false, reason: 'above' };
  if (xs.length === 1) return { ok: true, value: ys[0] };
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i];
    const x1 = xs[i + 1];
    if (x <= x1 + EPS) {
      if (Math.abs(x - x0) <= EPS) return { ok: true, value: ys[i] };
      if (Math.abs(x - x1) <= EPS) return { ok: true, value: ys[i + 1] };
      const t = (x - x0) / (x1 - x0);
      return { ok: true, value: ys[i] + t * (ys[i + 1] - ys[i]) };
    }
  }
  return { ok: false, reason: 'above' };
}

/**
 * Bilinear interpolation on a grid: grid[r][c] at (rows[r], cols[c]). Interpolates along columns
 * within each bracketing row, then between rows. Refuses outside the grid on either axis.
 */
export function interp2(rows: number[], cols: number[], grid: number[][], r: number, c: number): Interp {
  if (grid.length !== rows.length) return { ok: false, reason: 'bad-table' };
  const perRow: number[] = [];
  for (const row of grid) {
    const v = interp1(cols, row, c);
    if (!v.ok) return v;
    perRow.push(v.value);
  }
  return interp1(rows, perRow, r);
}
