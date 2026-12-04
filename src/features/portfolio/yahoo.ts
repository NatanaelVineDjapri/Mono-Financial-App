// Stock search and prices from Yahoo Finance's public endpoints (free, no key, unofficial: it may change or stop).
// CLAUDE.md rule 8: one of the places allowed to reach the network, only while a portfolio screen or a Valas chart is
// used. What leaves the phone is the words searched for, the symbols held and the codes of the Valas currencies; never
// quantities, prices paid, balances or anything else.
// Prices can be delayed (about 10 to 15 minutes on some exchanges). Float maths only here, at the boundary.
import type { Candle, PriceRange } from '@/core/candles';
import type { Quote } from '@/data/repo/portfolio';

const BASE = 'https://query1.finance.yahoo.com';
const TIMEOUT_MS = 20_000;
const HEADERS = { 'User-Agent': 'Mozilla/5.0' };

export type StockError = 'offline' | 'rate_limited' | 'not_found' | 'invalid';
export type StockResult<T> = { ok: true; value: T } | { ok: false; error: StockError };

export interface SymbolMatch {
  symbol: string;
  name: string;
  exchange: string;
}

async function getJson(url: string): Promise<StockResult<unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: HEADERS });
    if (response.status === 429) return { ok: false, error: 'rate_limited' };
    if (response.status === 404) return { ok: false, error: 'not_found' };
    if (!response.ok) return { ok: false, error: 'invalid' };
    return { ok: true, value: await response.json() };
  } catch (err) {
    return { ok: false, error: err instanceof SyntaxError ? 'invalid' : 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

export async function searchSymbols(query: string): Promise<StockResult<SymbolMatch[]>> {
  const result = await getJson(`${BASE}/v1/finance/search?q=${encodeURIComponent(query.trim())}&quotesCount=15&newsCount=0`);
  if (!result.ok) return result;
  const quotes = (result.value as { quotes?: Record<string, unknown>[] }).quotes;
  if (!Array.isArray(quotes)) return { ok: false, error: 'invalid' };
  const matches = quotes
    .filter(q => typeof q.symbol === 'string' && (q.quoteType === 'EQUITY' || q.quoteType === 'ETF' || q.quoteType === 'MUTUALFUND'))
    .map(q => ({ symbol: q.symbol as string, name: String(q.longname ?? q.shortname ?? q.symbol), exchange: String(q.exchDisp ?? q.exchange ?? '') }));
  return { ok: true, value: matches };
}

// Prices some exchanges quote in a hundredth of their currency (London in pence, Johannesburg in cents).
const HUNDREDTHS: Record<string, string> = { GBp: 'GBP', GBX: 'GBP', ZAc: 'ZAR', ZAC: 'ZAR', ILA: 'ILS' };

export function quoteFromChart(symbol: string, body: unknown): Quote | null {
  const meta = (body as { chart?: { result?: { meta?: Record<string, unknown> }[] } }).chart?.result?.[0]?.meta;
  if (!meta || typeof meta.regularMarketPrice !== 'number' || typeof meta.currency !== 'string') return null;
  const divide = HUNDREDTHS[meta.currency] ? 100 : 1;
  const e4 = (value: unknown) => (typeof value === 'number' && value > 0 ? Math.round((value / divide) * 10000) : null);
  const priceE4 = e4(meta.regularMarketPrice);
  if (!priceE4) return null;
  const time = typeof meta.regularMarketTime === 'number' ? meta.regularMarketTime * 1000 : Date.now();
  return {
    symbol,
    currency: HUNDREDTHS[meta.currency] ?? meta.currency,
    priceE4,
    prevCloseE4: e4(meta.chartPreviousClose ?? meta.previousClose),
    asOf: new Date(time).toISOString(),
  };
}

export async function fetchQuote(symbol: string): Promise<StockResult<Quote>> {
  const result = await getJson(`${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`);
  if (!result.ok) return result;
  const quote = quoteFromChart(symbol, result.value);
  return quote ? { ok: true, value: quote } : { ok: false, error: 'invalid' };
}

// Closing prices of the last year, one a week, kept for when there is no connection.
export function historyFromChart(body: unknown): { date: string; priceE4: number }[] {
  const result = (body as { chart?: { result?: { meta?: { currency?: unknown }; timestamp?: unknown[]; indicators?: { quote?: { close?: unknown[] }[] } }[] } }).chart?.result?.[0];
  const times = result?.timestamp;
  const closes = result?.indicators?.quote?.[0]?.close;
  if (!result || !Array.isArray(times) || !Array.isArray(closes)) return [];
  const divide = typeof result.meta?.currency === 'string' && HUNDREDTHS[result.meta.currency] ? 100 : 1;
  const out: { date: string; priceE4: number }[] = [];
  times.forEach((time, i) => {
    const close = closes[i];
    if (typeof time !== 'number' || typeof close !== 'number') return;
    const priceE4 = Math.round((close / divide) * 10000);
    if (priceE4 > 0) out.push({ date: new Date(time * 1000).toISOString().slice(0, 10), priceE4 });
  });
  return out;
}

export async function fetchHistory(symbol: string): Promise<StockResult<{ date: string; priceE4: number }[]>> {
  const result = await getJson(`${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?range=1y&interval=1wk`);
  return result.ok ? { ok: true, value: historyFromChart(result.value) } : result;
}

// What to ask for each range of the chart: its span and the width of one candle.
const CANDLE_QUERY: Record<PriceRange, string> = { '1D': 'range=1d&interval=15m', '1W': 'range=5d&interval=1h', '1M': 'range=1mo&interval=1d', '1Y': 'range=1y&interval=1wk' };

export interface Candles {
  candles: Candle[];
  prevClose: number | null; // the close just before the range, what its change is measured from
}

// Times are shown in the exchange's own clock (gmtoffset), so one trading day stays one day.
export function candlesFromChart(body: unknown, range: PriceRange): Candles {
  type Series = unknown[] | undefined;
  const result = (body as { chart?: { result?: { meta?: Record<string, unknown>; timestamp?: unknown[]; indicators?: { quote?: { open?: Series; high?: Series; low?: Series; close?: Series }[] } }[] } }).chart?.result?.[0];
  const times = result?.timestamp;
  const quote = result?.indicators?.quote?.[0];
  if (!result || !Array.isArray(times) || !quote) return { candles: [], prevClose: null };
  const currency = result.meta?.currency;
  const divide = typeof currency === 'string' && HUNDREDTHS[currency] ? 100 : 1;
  const e4 = (value: unknown) => (typeof value === 'number' && value > 0 ? Math.round((value / divide) * 10000) : null);
  const offset = typeof result.meta?.gmtoffset === 'number' ? result.meta.gmtoffset : 0;
  const candles: Candle[] = [];
  times.forEach((time, i) => {
    const open = e4(quote.open?.[i]);
    const high = e4(quote.high?.[i]);
    const low = e4(quote.low?.[i]);
    const close = e4(quote.close?.[i]);
    if (typeof time !== 'number' || !open || !high || !low || !close) return;
    const local = new Date((time + offset) * 1000).toISOString();
    candles.push({ at: local.slice(0, range === '1D' || range === '1W' ? 16 : 10), open, high, low, close });
  });
  return { candles, prevClose: e4(result.meta?.chartPreviousClose) };
}

export async function fetchCandles(symbol: string, range: PriceRange): Promise<StockResult<Candles>> {
  const result = await getJson(`${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?${CANDLE_QUERY[range]}`);
  return result.ok ? { ok: true, value: candlesFromChart(result.value, range) } : result;
}

// One symbol at a time; stops early when there is no connection or the service says to slow down.
export async function fetchQuotes(symbols: readonly string[]): Promise<{ quotes: Quote[]; failed: StockError | null }> {
  const quotes: Quote[] = [];
  let failed: StockError | null = null;
  for (const symbol of symbols) {
    const result = await fetchQuote(symbol);
    if (result.ok) {
      quotes.push(result.value);
      continue;
    }
    failed = result.error;
    if (result.error === 'offline' || result.error === 'rate_limited') break;
  }
  return { quotes, failed };
}

// ---------------------------------------------------------------- exchange-rate history (Valas charts)

// Daily rupiah rates of a currency ("USDIDR=X"), for the Valas charts only (the owner asked). Kept in memory, never stored:
// fx_rates stays the rates the person fetched or typed. What leaves the phone is the currency code.
const FX_QUERY: Record<'1M' | '6M' | '1Y' | 'All', string> = {
  '1M': 'range=1mo&interval=1d',
  '6M': 'range=6mo&interval=1d',
  '1Y': 'range=1y&interval=1d',
  All: 'range=5y&interval=1wk',
};

export function fxHistoryFromChart(body: unknown): { date: string; rateE4: number }[] {
  const currency = (body as { chart?: { result?: { meta?: { currency?: unknown } }[] } }).chart?.result?.[0]?.meta?.currency;
  if (currency !== 'IDR') return [];
  // last close of a day wins (Yahoo repeats today's live value at the end)
  const byDay = new Map<string, number>();
  for (const p of historyFromChart(body)) byDay.set(p.date, p.priceE4);
  return [...byDay].map(([date, rateE4]) => ({ date, rateE4 })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

export async function fetchFxHistory(code: string, range: keyof typeof FX_QUERY): Promise<StockResult<{ date: string; rateE4: number }[]>> {
  if (!/^[A-Z]{3}$/.test(code) || code === 'IDR') return { ok: false, error: 'invalid' };
  const result = await getJson(`${BASE}/v8/finance/chart/${code}IDR%3DX?${FX_QUERY[range]}`);
  return result.ok ? { ok: true, value: fxHistoryFromChart(result.value) } : result;
}
