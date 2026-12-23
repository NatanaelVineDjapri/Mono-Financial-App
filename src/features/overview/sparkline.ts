// The line behind the Overview's balance: the month-end net worth of the last months as a smooth line with the area under
// it. Pure drawing maths (no data of its own): the figures are the same ones the net worth history below lists in its table.
export interface SparkPoint {
  x: number;
  y: number;
}

// Values spread over the width, the highest at the top (inside `pad`), the lowest at the bottom; a flat series sits in the middle.
export function sparkPoints(values: readonly number[], width: number, height: number, pad = 8): SparkPoint[] {
  if (values.length < 2 || width <= 0 || height <= 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const inner = height - pad * 2;
  return values.map((v, i) => ({
    x: (i / (values.length - 1)) * width,
    y: span === 0 ? height / 2 : pad + (1 - (v - min) / span) * inner,
  }));
}

const r = (n: number) => Math.round(n * 10) / 10;

// A smooth curve through the points (Catmull-Rom turned into cubic curves); it never leaves the band of its points'
// own heights, so a small dip is a small dip.
export function sparkLinePath(points: readonly SparkPoint[]): string {
  if (points.length < 2) return '';
  let d = `M ${r(points[0].x)} ${r(points[0].y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const lo = Math.min(p1.y, p2.y);
    const hi = Math.max(p1.y, p2.y);
    const c1y = Math.min(Math.max(p1.y + (p2.y - p0.y) / 6, lo), hi);
    const c2y = Math.min(Math.max(p2.y - (p3.y - p1.y) / 6, lo), hi);
    d += ` C ${r(p1.x + (p2.x - p0.x) / 6)} ${r(c1y)}, ${r(p2.x - (p3.x - p1.x) / 6)} ${r(c2y)}, ${r(p2.x)} ${r(p2.y)}`;
  }
  return d;
}

export function sparkAreaPath(points: readonly SparkPoint[], height: number): string {
  if (points.length < 2) return '';
  const line = sparkLinePath(points);
  const last = points[points.length - 1];
  return `${line} L ${r(last.x)} ${r(height)} L ${r(points[0].x)} ${r(height)} Z`;
}

// Straight segments, the style of the owner's chart reference (the other line charts draw theirs the same way).
export function sparkPolyPath(points: readonly SparkPoint[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${r(p.x)} ${r(p.y)}`).join(' ');
}

export function sparkPolyAreaPath(points: readonly SparkPoint[], height: number): string {
  if (points.length < 2) return '';
  const last = points[points.length - 1];
  return `${sparkPolyPath(points)} L ${r(last.x)} ${r(height)} L ${r(points[0].x)} ${r(height)} Z`;
}
