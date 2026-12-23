// The market value of the stocks day by day (the Portfolio page's line). Nothing is stored: each day is what the trades up to
// that day left in hand times the last price noted on or before it (from stock_prices; a stock with no price yet that day is
// valued at its latest trade price, never at zero). A foreign stock is valued at the latest rate, as the figure on top is. The
// last day is the figure the page shows, passed in, so the line ends exactly on it.
import { addDays, addMonths } from '../core/date';
import type { Db } from '../data/db/types';
import type { AccountChartRange } from './accountDetail';
import { valueIdr } from './portfolio';

export const PORTFOLIO_POINTS = 24;

export interface TradeStep {
  positionId: number;
  symbol: string;
  currency: string;
  kind: 'open' | 'buy' | 'sell';
  date: string;
  qtyE4: number;
  priceE4: number;
}
export interface PricePoint {
  symbol: string;
  date: string;
  priceE4: number;
}
export interface PortfolioPoint {
  date: string;
  value: number;
}

// `count` dates from `start` to `end`, evenly spaced, both ends in, never repeated.
export function dateGrid(start: string, end: string, count: number): string[] {
  const days = Math.max(1, Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000));
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const day = addDays(start, Math.round((days * i) / (count - 1)));
    if (out[out.length - 1] !== day) out.push(day);
  }
  return out;
}

// Pure. `trades` oldest first, `prices` oldest first per symbol.
export function portfolioSeries(trades: readonly TradeStep[], prices: readonly PricePoint[], rates: ReadonlyMap<string, number>, dates: readonly string[]): PortfolioPoint[] {
  const positions = [...new Set(trades.map(t => t.positionId))];
  return dates.map(date => {
    let total = 0;
    for (const id of positions) {
      const mine = trades.filter(t => t.positionId === id && t.date <= date);
      const qty = mine.reduce((sum, t) => sum + (t.kind === 'sell' ? -t.qtyE4 : t.qtyE4), 0);
      if (qty <= 0) continue;
      const first = trades.find(t => t.positionId === id)!;
      const noted = prices.filter(p => p.symbol === first.symbol && p.date <= date).at(-1);
      const price = noted?.priceE4 ?? mine.at(-1)?.priceE4;
      if (price == null) continue;
      total += valueIdr(qty, price, first.currency, first.currency === 'IDR' ? null : (rates.get(first.currency) ?? null)) ?? 0;
    }
    return { date, value: total };
  });
}

export async function getPortfolioHistory(db: Db, portfolioIds: readonly number[], range: AccountChartRange, nowValue: number, todayIso: string): Promise<PortfolioPoint[]> {
  if (portfolioIds.length === 0) return [];
  const today = todayIso.slice(0, 10);
  const marks = portfolioIds.map(() => '?').join(',');
  const trades = (
    await db.getAllAsync<{ position_id: number; symbol: string; currency: string; kind: TradeStep['kind']; traded_on: string; qty_e4: number; price_e4: number }>(
      `select t.position_id, p.symbol, p.currency, t.kind, t.traded_on, t.qty_e4, t.price_e4
       from stock_trades t join positions p on p.id = t.position_id
       where p.portfolio_id in (${marks}) and t.kind in ('open', 'buy', 'sell')
       order by t.traded_on, t.id`,
      [...portfolioIds],
    )
  ).map(r => ({ positionId: r.position_id, symbol: r.symbol, currency: r.currency, kind: r.kind, date: r.traded_on, qtyE4: r.qty_e4, priceE4: r.price_e4 }));
  if (trades.length === 0) return [];
  const symbols = [...new Set(trades.map(t => t.symbol))];
  const prices = (
    await db.getAllAsync<{ symbol: string; on_date: string; price_e4: number }>(
      `select symbol, on_date, price_e4 from stock_prices where symbol in (${symbols.map(() => '?').join(',')}) order by symbol, on_date`,
      symbols,
    )
  ).map(r => ({ symbol: r.symbol, date: r.on_date, priceE4: r.price_e4 }));
  const rates = new Map((await db.getAllAsync<{ currency: string; rate_e4: number }>('select currency, rate_e4 from v_latest_fx')).map(r => [r.currency, r.rate_e4]));

  let start = today;
  if (range === '1W') start = addDays(today, -7);
  else if (range === '1M') start = addDays(today, -30);
  else if (range === '6M') start = addMonths(today, -6);
  else if (range === '1Y') start = addMonths(today, -12);
  else start = trades[0].date;
  if (start >= today) start = addDays(today, -1);
  const points = portfolioSeries(trades, prices, rates, dateGrid(start, today, PORTFOLIO_POINTS));
  points[points.length - 1] = { date: today, value: nowValue };
  return points;
}
