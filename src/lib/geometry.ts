// Point-in-polygon for the CG envelope. Points ON the boundary count as inside (a limit is a limit,
// not an exceedance). A tolerance absorbs floating-point noise only.

const EPS = 1e-9;

/** Is point p on the segment a-b (inclusive)? Points are [x, y]. */
export function onSegment(p: [number, number], a: [number, number], b: [number, number], eps = EPS): boolean {
  const [px, py] = p;
  const [ax, ay] = a;
  const [bx, by] = b;
  const cross = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
  const len = Math.hypot(bx - ax, by - ay) || 1;
  if (Math.abs(cross) / len > eps * Math.max(1, Math.abs(px), Math.abs(py))) return false;
  return (
    px >= Math.min(ax, bx) - eps &&
    px <= Math.max(ax, bx) + eps &&
    py >= Math.min(ay, by) - eps &&
    py <= Math.max(ay, by) + eps
  );
}

/**
 * True when p is inside the polygon or on its boundary. Ray casting for the interior, explicit
 * segment test for the boundary. Works for any simple polygon (convex or not).
 */
export function pointInPolygon(p: [number, number], poly: [number, number][]): boolean {
  const n = poly.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    if (onSegment(p, poly[i], poly[(i + 1) % n])) return true;
  }
  const [x, y] = p;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}
