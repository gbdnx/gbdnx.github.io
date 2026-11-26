import { describe, expect, it } from 'vitest';
import { pointInPolygon, onSegment } from '../src/lib/geometry';
import { AA1B } from '../src/data/types/aa1b';

const env = AA1B.envelope.vertices; // [weight, arm]

describe('point in polygon (CG envelope)', () => {
  it('inside', () => {
    expect(pointInPolygon([1400, 78], env)).toBe(true);
    expect(pointInPolygon([1200, 76], env)).toBe(true);
  });
  it('every vertex counts as inside', () => {
    for (const v of env) expect(pointInPolygon(v, env)).toBe(true);
  });
  it('points on each edge count as inside', () => {
    expect(pointInPolygon([1560, 79], env)).toBe(true); // MGW edge
    expect(pointInPolygon([1300, 80], env)).toBe(true); // aft edge
    expect(pointInPolygon([1200, 75], env)).toBe(true); // forward vertical edge
    expect(pointInPolygon([1430, 75 + 3.25 / 2], env)).toBe(true); // forward sloping edge midpoint
    expect(pointInPolygon([1100, 77], env)).toBe(true); // bottom closing edge
  });
  it('just outside each edge is outside', () => {
    expect(pointInPolygon([1560.01, 79], env)).toBe(false);
    expect(pointInPolygon([1300, 80.001], env)).toBe(false);
    expect(pointInPolygon([1200, 74.999], env)).toBe(false);
    expect(pointInPolygon([1430, 75 + 3.25 / 2 - 0.001], env)).toBe(false);
    expect(pointInPolygon([1099.99, 77], env)).toBe(false);
  });
  it('forward limit is linear from 75.0 at 1300 lb to 78.25 at 1560 lb', () => {
    // At 1500 lb the limit is 75 + 3.25 * 200/260 = 77.5
    expect(pointInPolygon([1500, 77.5], env)).toBe(true);
    expect(pointInPolygon([1500, 77.49], env)).toBe(false);
  });
  it('degenerate polygons are never "inside"', () => {
    expect(pointInPolygon([0, 0], [])).toBe(false);
    expect(pointInPolygon([0, 0], [[0, 0], [1, 1]])).toBe(false);
  });
  it('non-convex polygon', () => {
    const l: [number, number][] = [[0, 0], [10, 0], [10, 2], [2, 2], [2, 10], [0, 10]];
    expect(pointInPolygon([1, 9], l)).toBe(true);
    expect(pointInPolygon([5, 5], l)).toBe(false);
    expect(pointInPolygon([5, 1], l)).toBe(true);
  });
  it('onSegment', () => {
    expect(onSegment([5, 5], [0, 0], [10, 10])).toBe(true);
    expect(onSegment([11, 11], [0, 0], [10, 10])).toBe(false);
  });
});
