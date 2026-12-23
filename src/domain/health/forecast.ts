// A plain estimate of the next scores: the straight line that fits the scored months best (least squares), carried on
// for a few months and kept between 0 and 100. Whole numbers only: the line's slope and intercept are exact fractions
// and the result is rounded once, at the end (half away from zero, like every figure here). Pure like the rest of this folder: no database, no React, no AI.
// It is a trend, not a promise: the screen always calls it an estimate.
import { mulDivRound } from './score';

export const FORECAST_MIN_POINTS = 3; // fewer scored months do not make a trend
export const FORECAST_MONTHS = 2;

export interface ScoredMonth {
  index: number; // the month's place in the series (0, 1, 2 ...; months that could not be scored leave gaps)
  score: number; // 0..100
}

// The next `months` scores after the last scored month, or null when there are too few points or no spread in time.
export function forecastScores(points: readonly ScoredMonth[], months = FORECAST_MONTHS): number[] | null {
  const n = points.length;
  if (n < FORECAST_MIN_POINTS || months < 1) return null;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const p of points) {
    sx += p.index;
    sy += p.score;
    sxx += p.index * p.index;
    sxy += p.index * p.score;
  }
  const den = n * sxx - sx * sx;
  if (den === 0) return null;
  // y(x) = (sy * sxx - sx * sxy + x * (n * sxy - sx * sy)) / den, exactly
  const intercept = sy * sxx - sx * sxy;
  const slope = n * sxy - sx * sy;
  const last = Math.max(...points.map(p => p.index));
  const result: number[] = [];
  for (let i = 1; i <= months; i++) {
    const x = last + i;
    const estimate = mulDivRound(1, intercept + x * slope, den);
    result.push(Math.min(100, Math.max(0, estimate)));
  }
  return result;
}
