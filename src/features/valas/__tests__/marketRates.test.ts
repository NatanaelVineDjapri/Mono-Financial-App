// Yahoo's daily rupiah rates for the Valas charts: only a rupiah-quoted answer is used, one rate per day (the last one).
import { fxHistoryFromChart } from '@/features/portfolio/yahoo';

const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 1000;
const body = (currency: string, times: number[], closes: (number | null)[]) => ({ chart: { result: [{ meta: { currency }, timestamp: times, indicators: { quote: [{ close: closes }] } }] } });

test('daily closes become rate_e4 per day, the last of a day winning', () => {
  const answer = body('IDR', [day('2026-10-26'), day('2026-10-27'), day('2026-10-27') + 3600], [16_250.5, 16_300, 16_310]);
  expect(fxHistoryFromChart(answer)).toEqual([
    { date: '2026-10-26', rateE4: 162_505_000 },
    { date: '2026-10-27', rateE4: 163_100_000 },
  ]);
});

test('a missing close is skipped, and an answer not in rupiah is refused', () => {
  expect(fxHistoryFromChart(body('IDR', [day('2026-10-26')], [null]))).toEqual([]);
  expect(fxHistoryFromChart(body('USD', [day('2026-10-26')], [1]))).toEqual([]);
  expect(fxHistoryFromChart({})).toEqual([]);
});
