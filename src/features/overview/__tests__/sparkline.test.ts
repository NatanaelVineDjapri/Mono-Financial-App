import { sparkAreaPath, sparkLinePath, sparkPoints, sparkPolyAreaPath, sparkPolyPath } from '../sparkline';

describe('sparkline', () => {
  test('spreads the values over the width, the highest at the top', () => {
    const points = sparkPoints([10, 30, 20], 200, 100, 10);
    expect(points.map(p => p.x)).toEqual([0, 100, 200]);
    expect(points[1].y).toBe(10); // the highest: at the top, inside the padding
    expect(points[0].y).toBe(90); // the lowest: at the bottom
    expect(points[2].y).toBe(50);
  });

  test('a flat series sits in the middle, and fewer than two values draw nothing', () => {
    expect(sparkPoints([5, 5, 5], 100, 60).map(p => p.y)).toEqual([30, 30, 30]);
    expect(sparkPoints([5], 100, 60)).toEqual([]);
    expect(sparkLinePath([])).toBe('');
    expect(sparkAreaPath([], 60)).toBe('');
  });

  test('the curve stays between the heights of its two points, so it never overshoots', () => {
    const points = sparkPoints([10, 10, 50, 50, 10], 400, 100, 0);
    const path = sparkLinePath(points);
    const ys = [...path.matchAll(/C [\d.-]+ ([\d.-]+), [\d.-]+ ([\d.-]+),/g)].flatMap(m => [Number(m[1]), Number(m[2])]);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(100);
  });

  test('the area closes down to the bottom edge', () => {
    const points = sparkPoints([1, 2], 100, 50, 0);
    expect(sparkAreaPath(points, 50)).toMatch(/L 100 50 L 0 50 Z$/);
  });
});

describe('the straight-segment path', () => {
  test('goes point to point with lines, and closes the area down to the floor', () => {
    const points = sparkPoints([1, 3, 2], 100, 50, 0);
    expect(sparkPolyPath(points)).toBe('M 0 50 L 50 0 L 100 25');
    expect(sparkPolyAreaPath(points, 50)).toBe('M 0 50 L 50 0 L 100 25 L 100 50 L 0 50 Z');
  });
});
