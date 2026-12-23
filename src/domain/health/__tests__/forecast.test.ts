// The score estimate: the best straight line through the scored months, carried on and kept within 0..100, whole
// numbers only, and nothing at all when there is too little to call a trend.
import { forecastScores, FORECAST_MIN_POINTS } from '../forecast';

const at = (scores: number[], start = 0) => scores.map((score, i) => ({ index: start + i, score }));

describe('forecastScores', () => {
  test('a straight rise goes on rising', () => {
    expect(forecastScores(at([50, 60, 70]))).toEqual([80, 90]);
  });

  test('a flat series stays flat', () => {
    expect(forecastScores(at([80, 80, 80, 80]), 3)).toEqual([80, 80, 80]);
  });

  test('a fall is rounded once, at the end', () => {
    // 90, 80, 75 fit y = 90.83 - 7.5x: months 3 and 4 give 66,67 and 59,17
    expect(forecastScores(at([90, 80, 75]))).toEqual([67, 59]);
  });

  test('never above 100 or below 0', () => {
    expect(forecastScores(at([71, 83, 100]))).toEqual([100, 100]);
    expect(forecastScores(at([30, 20, 10]), 3)).toEqual([0, 0, 0]);
  });

  test('a month that could not be scored leaves a gap, not a zero', () => {
    // months 0, 2 and 3 scored 40, 60, 70 (month 1 had no score): the line is y = 40 + 10x
    expect(forecastScores([{ index: 0, score: 40 }, { index: 2, score: 60 }, { index: 3, score: 70 }])).toEqual([80, 90]);
  });

  test('too few scored months is no trend', () => {
    expect(FORECAST_MIN_POINTS).toBe(3);
    expect(forecastScores(at([70, 80]))).toBeNull();
    expect(forecastScores([])).toBeNull();
    expect(forecastScores(at([70, 80, 90]), 0)).toBeNull();
  });
});
