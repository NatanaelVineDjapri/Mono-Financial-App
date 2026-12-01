// The stock chart's data and its two sums. Prices are integers times 10.000; nothing here is stored.
import { addDays, addMonths } from './date';

export type PriceRange = '1D' | '1W' | '1M' | '1Y';

export interface Candle {
  at: string; // "YYYY-MM-DD", or "YYYY-MM-DDTHH:mm" in the exchange's own time for 1D and 1W
  open: number;
  high: number;
  low: number;
  close: number;
}

// How far a price moved: the amount, and basis points of where it started (rounded half away from zero).
export function priceChange(from: number, to: number): { amount: number; bp: number | null } {
  const amount = to - from;
  if (from <= 0) return { amount, bp: null };
  const bp = Math.floor((Math.abs(amount) * 20_000 + from) / (2 * from));
  return { amount, bp: amount < 0 && bp !== 0 ? -bp : bp };
}

// The saved closing prices that fall in a range, for when there are no market candles (no connection, or a stock only
// priced by hand). One price a day says nothing about a single day, so 1D has none.
export function savedCandles(prices: readonly { on_date: string; price_e4: number }[], range: PriceRange, today: string): Candle[] {
  if (range === '1D') return [];
  const from = range === '1W' ? addDays(today, -7) : addMonths(today, range === '1M' ? -1 : -12);
  return prices.filter(p => p.on_date >= from).map(p => ({ at: p.on_date, open: p.price_e4, high: p.price_e4, low: p.price_e4, close: p.price_e4 }));
}
