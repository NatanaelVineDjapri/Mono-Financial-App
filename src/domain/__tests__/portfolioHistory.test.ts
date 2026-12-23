import { dateGrid, portfolioSeries, type PricePoint, type TradeStep } from '../portfolioHistory';

const buy = (date: string, qtyShares: number, price: number, extra: Partial<TradeStep> = {}): TradeStep => ({
  positionId: 1, symbol: 'BBCA.JK', currency: 'IDR', kind: 'buy', date, qtyE4: qtyShares * 10_000, priceE4: price * 10_000, ...extra,
});

describe('dateGrid', () => {
  test('both ends, evenly spaced, no repeats on a short span', () => {
    expect(dateGrid('2026-12-01', '2026-12-31', 4)).toEqual(['2026-12-01', '2026-12-11', '2026-12-21', '2026-12-31']);
    expect(dateGrid('2026-12-30', '2026-12-31', 24)).toEqual(['2026-12-30', '2026-12-31']);
  });
});

describe('portfolioSeries', () => {
  const noRates = new Map<string, number>();
  const prices: PricePoint[] = [
    { symbol: 'BBCA.JK', date: '2026-12-02', priceE4: 9_500 * 10_000 },
    { symbol: 'BBCA.JK', date: '2026-12-10', priceE4: 9_800 * 10_000 },
  ];

  test('what is held that day times the last price on or before it; nothing before the first purchase', () => {
    const trades = [buy('2026-12-01', 100, 9_000), buy('2026-12-08', 50, 9_600)];
    const series = portfolioSeries(trades, prices, noRates, ['2026-11-30', '2026-12-01', '2026-12-05', '2026-12-09', '2026-12-12']);
    expect(series.map(p => p.value)).toEqual([
      0, // not bought yet
      900_000, // 100 shares, no price yet: the trade price
      950_000, // 100 shares at the 2 Dec price
      1_425_000, // 150 shares at the 2 Dec price (the 10 Dec price is not in yet)
      1_470_000, // 150 shares at the 10 Dec price
    ]);
  });

  test('a sale takes shares out from its day on, and an all-sold stock is worth nothing', () => {
    const trades = [buy('2026-12-01', 100, 9_000), buy('2026-12-06', 100, 9_500, { kind: 'sell' })];
    const series = portfolioSeries(trades, prices, noRates, ['2026-12-05', '2026-12-07']);
    expect(series.map(p => p.value)).toEqual([950_000, 0]);
  });

  test('a foreign stock is valued at the latest rate', () => {
    const trades = [buy('2026-12-01', 10, 100, { symbol: 'AAPL', currency: 'USD' })];
    const series = portfolioSeries(trades, [], new Map([['USD', 160_000_000]]), ['2026-12-03']);
    expect(series[0].value).toBe(16_000_000); // 10 x US$100 at Rp16.000
  });
});
