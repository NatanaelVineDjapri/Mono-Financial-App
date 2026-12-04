// The Valas account's value over time, and one currency pocket's rate and value over time. Read only: every figure is
// computed here from the pockets, their recorded movements (v_account_activity) and the stored rate history (fx_rates),
// and nothing is written back. A day's rate is the newest rate recorded on or before that day, or the oldest one when no
// rate is that old (the same rule as v_net_worth_by_month), so the line only moves when a rate was stored: MONO keeps the
// rates it fetched or was given, it does not download a history. A pocket with no rate at all is left out of the rupiah
// value (never counted as 0) and the result says so. Rupiah values use the same rounding as v_pocket_value (toIdr).
//
// The change over a range is split in two, so the person sees why the value moved:
//   from money added or taken out  = Σ (balance at end − balance at start) × rate at end
//   from the rates moving          = the rest (Σ balance at start × (rate at end − rate at start), to the rupiah)
import { addDays, addMonths, daysBetween } from '../core/date';
import { toIdr } from '../core/money';
import type { Db } from '../data/db/types';

export type ValasRange = '1M' | '6M' | '1Y' | 'All';

export interface PocketSeed {
  currency: string;
  minorFactor: number;
  openingBalance: number;
  openingDate: string;
}

export interface PocketMove {
  currency: string;
  date: string;
  delta: number; // minor units of the currency, signed
}

export interface RateEntry {
  currency: string;
  date: string; // the day the rate was recorded
  rateE4: number;
}

export interface ValuePoint {
  date: string;
  value: number;
  delta: number; // against the first point
  deltaPctBp: number | null;
}

export interface ValasHistory {
  range: ValasRange;
  startDate: string;
  endDate: string;
  points: ValuePoint[];
  startValue: number;
  endValue: number;
  changeAmount: number;
  changeBp: number | null;
  fromFlows: number; // rupiah of the change that came from money added or taken out
  fromRates: number; // rupiah of the change that came from the rates moving
  incomplete: boolean; // a pocket with money has no rate at all, so it is not in the value
  rateDays: number; // how many days in the range have a stored rate (a hint when the line is flat)
}

const MAX_POINTS = 30;

export function rangeStart(range: ValasRange, today: string, earliest: string): string {
  let start = earliest;
  if (range === '1M') start = addDays(today, -30);
  else if (range === '6M') start = addMonths(today, -6);
  else if (range === '1Y') start = addMonths(today, -12);
  if (start < earliest) start = earliest;
  if (start >= today) start = addDays(today, -1);
  return start;
}

// The days to draw: the first, every day something changed, today; thinned to about 30, padded to at least six so a
// quiet range still draws a line.
export function sampleDays(start: string, today: string, events: readonly string[]): string[] {
  const all = Array.from(new Set([start, ...events.filter(d => d > start && d < today), today])).sort();
  if (all.length > MAX_POINTS) {
    const step = Math.ceil((all.length - 1) / 24);
    const out = [all[0]];
    for (let i = step; i < all.length - 1; i += step) out.push(all[i]);
    out.push(all[all.length - 1]);
    return out;
  }
  if (all.length < 6) {
    const span = Math.max(1, daysBetween(start, today));
    const extra: string[] = [];
    for (let i = 1; i < 5; i++) {
      const d = addDays(start, Math.round((span * i) / 5));
      if (d > start && d < today) extra.push(d);
    }
    return Array.from(new Set([...all, ...extra])).sort();
  }
  return all;
}

export function balanceOn(pocket: PocketSeed, moves: readonly PocketMove[], day: string): number {
  let balance = day >= pocket.openingDate ? pocket.openingBalance : 0;
  for (const m of moves) if (m.currency === pocket.currency && m.date <= day) balance += m.delta;
  return balance;
}

// The rate of a day: the newest recorded on or before it, else the oldest one; null when the currency has none.
export function rateOn(rates: readonly RateEntry[], currency: string, day: string): number | null {
  let found: number | null = null;
  let oldest: number | null = null;
  for (const r of rates) {
    if (r.currency !== currency) continue;
    if (oldest == null) oldest = r.rateE4;
    if (r.date <= day) found = r.rateE4; // rates are oldest first, so the last one on or before the day wins
    else break;
  }
  return found ?? oldest;
}

const bpOf = (from: number, to: number): number | null => (from !== 0 ? Math.round(((to - from) * 10000) / Math.abs(from)) : null);

function pointsOf(days: readonly string[], valueOn: (day: string) => number): ValuePoint[] {
  const first = valueOn(days[0]);
  return days.map(date => {
    const value = valueOn(date);
    return { date, value, delta: value - first, deltaPctBp: bpOf(first, value) };
  });
}

export interface BuildValasHistoryInput {
  pockets: readonly PocketSeed[];
  moves: readonly PocketMove[]; // oldest first
  rates: readonly RateEntry[]; // oldest first
  range: ValasRange;
  today: string;
}

export function buildValasHistory({ pockets, moves, rates, range, today }: BuildValasHistoryInput): ValasHistory {
  const earliest = [...pockets.map(p => p.openingDate), ...moves.map(m => m.date)].sort()[0] ?? today;
  const startDate = rangeStart(range, today, earliest);
  const held = new Set(pockets.map(p => p.currency));
  const events = [...moves.map(m => m.date), ...rates.filter(r => held.has(r.currency)).map(r => r.date)];
  const days = sampleDays(startDate, today, events);

  const valueOn = (day: string): number => {
    let total = 0;
    for (const p of pockets) {
      const rate = rateOn(rates, p.currency, day);
      if (rate != null) total += toIdr(balanceOn(p, moves, day), rate, p.minorFactor);
    }
    return total;
  };
  const points = pointsOf(days, valueOn);
  const startValue = points[0].value;
  const endValue = points[points.length - 1].value;
  const changeAmount = endValue - startValue;

  let fromFlows = 0;
  let incomplete = false;
  for (const p of pockets) {
    const rate = rateOn(rates, p.currency, today);
    const moved = balanceOn(p, moves, today) - balanceOn(p, moves, startDate);
    if (rate == null) {
      if (balanceOn(p, moves, today) !== 0) incomplete = true;
      continue;
    }
    fromFlows += toIdr(moved, rate, p.minorFactor);
  }
  const rateDays = new Set(rates.filter(r => held.has(r.currency) && r.date > startDate && r.date <= today).map(r => r.date)).size;

  return {
    range,
    startDate,
    endDate: today,
    points,
    startValue,
    endValue,
    changeAmount,
    changeBp: bpOf(startValue, endValue),
    fromFlows,
    fromRates: changeAmount - fromFlows,
    incomplete,
    rateDays,
  };
}

export interface RateStats {
  first: number;
  last: number;
  changeAmount: number; // rate_e4
  changeBp: number | null;
  high: { rateE4: number; date: string };
  low: { rateE4: number; date: string };
}

export interface PocketHistory {
  range: ValasRange;
  startDate: string;
  hasRate: boolean;
  rate: ValuePoint[]; // rate_e4 per day (empty without any rate)
  value: ValuePoint[]; // the pocket's rupiah value per day (empty without any rate)
  balance: ValuePoint[]; // the pocket's own amount per day, minor units
  rateStats: RateStats | null;
  rateDays: number;
}

export function buildPocketHistory(input: { pocket: PocketSeed; moves: readonly PocketMove[]; rates: readonly RateEntry[]; range: ValasRange; today: string }): PocketHistory {
  const { pocket, range, today } = input;
  const moves = input.moves.filter(m => m.currency === pocket.currency);
  const rates = input.rates.filter(r => r.currency === pocket.currency);
  const earliest = [pocket.openingDate, ...moves.map(m => m.date), ...rates.map(r => r.date)].sort()[0] ?? today;
  const startDate = rangeStart(range, today, earliest);
  const days = sampleDays(startDate, today, [...moves.map(m => m.date), ...rates.map(r => r.date)]);
  const hasRate = rates.length > 0;
  const rateAt = (day: string) => rateOn(rates, pocket.currency, day) ?? 0;

  const rate = hasRate ? pointsOf(days, rateAt) : [];
  const value = hasRate ? pointsOf(days, day => toIdr(balanceOn(pocket, moves, day), rateAt(day), pocket.minorFactor)) : [];
  const balance = pointsOf(days, day => balanceOn(pocket, moves, day));

  let rateStats: RateStats | null = null;
  if (hasRate) {
    // highest and lowest over the range: every stored rate inside it, plus the one in force on its first day
    const inRange = [{ rateE4: rateAt(startDate), date: startDate }, ...rates.filter(r => r.date > startDate && r.date <= today)];
    const high = inRange.reduce((a, b) => (b.rateE4 > a.rateE4 ? b : a));
    const low = inRange.reduce((a, b) => (b.rateE4 < a.rateE4 ? b : a));
    const first = rate[0].value;
    const last = rate[rate.length - 1].value;
    rateStats = {
      first,
      last,
      changeAmount: last - first,
      changeBp: bpOf(first, last),
      high: { rateE4: high.rateE4, date: high.date },
      low: { rateE4: low.rateE4, date: low.date },
    };
  }
  const rateDays = new Set(rates.filter(r => r.date > startDate && r.date <= today).map(r => r.date)).size;
  return { range, startDate, hasRate, rate, value, balance, rateStats, rateDays };
}

// ---------------------------------------------------------------- reads

async function readInputs(db: Db, accountId: number, currency?: string) {
  const only = currency ? 'and p.currency = $currency' : '';
  const params: Record<string, string | number> = currency ? { $id: accountId, $currency: currency } : { $id: accountId };
  const pockets = await db.getAllAsync<{ currency: string; minor_factor: number; opening_balance: number; opening_date: string }>(
    `select p.currency, c.minor_factor, p.opening_balance, p.opening_date
       from v_pocket p join currencies c on c.code = p.currency
      where p.account_id = $id ${only}
      order by p.currency`,
    params,
  );
  const moves = await db.getAllAsync<{ currency: string; date: string; delta: number }>(
    `select a.currency, a.occurred_on as date, a.delta from v_account_activity a
      where a.account_id = $id ${currency ? 'and a.currency = $currency' : ''}
      order by a.occurred_on, a.tx_id`,
    params,
  );
  const codes = pockets.map(p => p.currency);
  const rates =
    codes.length === 0
      ? []
      : await db.getAllAsync<{ currency: string; date: string; rate_e4: number }>(
          `select currency, substr(fetched_at, 1, 10) as date, rate_e4 from fx_rates
            where currency in (${codes.map((_, i) => `$c${i}`).join(', ')})
            order by fetched_at, id`,
          Object.fromEntries(codes.map((c, i) => [`$c${i}`, c])),
        );
  return {
    pockets: pockets.map<PocketSeed>(p => ({ currency: p.currency, minorFactor: p.minor_factor, openingBalance: p.opening_balance, openingDate: p.opening_date })),
    moves: moves.map<PocketMove>(m => ({ currency: m.currency, date: m.date, delta: m.delta })),
    rates: rates.map<RateEntry>(r => ({ currency: r.currency, date: r.date, rateE4: r.rate_e4 })),
  };
}

// Daily market rates (Yahoo, in memory only) for the days before today, in place of the few stored ones; today keeps
// the newest stored rate, so the line ends on the same value as the account's total (v_account_balance). A currency
// with fewer than two market days keeps its stored rates.
export type MarketRates = Readonly<Record<string, readonly { date: string; rateE4: number }[]>>;

export function withMarketRates(stored: readonly RateEntry[], market: MarketRates | undefined, today: string): RateEntry[] {
  if (!market) return [...stored];
  const out: RateEntry[] = [];
  // only a currency that has a stored rate: one with none stays out of the value, as in v_account_balance
  const currencies = new Set(stored.map(r => r.currency));
  for (const currency of currencies) {
    const own = stored.filter(r => r.currency === currency);
    const days = (market[currency] ?? []).filter(r => r.date < today && r.rateE4 > 0);
    if (days.length < 2) {
      out.push(...own);
      continue;
    }
    out.push(...days.map(r => ({ currency, date: r.date, rateE4: r.rateE4 })));
    const latest = own[own.length - 1];
    if (latest) out.push({ currency, date: today, rateE4: latest.rateE4 });
  }
  return out;
}

export async function getValasHistory(db: Db, accountId: number, range: ValasRange, todayIso: string, market?: MarketRates): Promise<ValasHistory> {
  const inputs = await readInputs(db, accountId);
  const today = todayIso.slice(0, 10);
  return buildValasHistory({ ...inputs, rates: withMarketRates(inputs.rates, market, today), range, today });
}

export async function getPocketHistory(db: Db, accountId: number, currency: string, range: ValasRange, todayIso: string, market?: MarketRates): Promise<PocketHistory | null> {
  const inputs = await readInputs(db, accountId, currency);
  const pocket = inputs.pockets[0];
  if (!pocket) return null;
  const today = todayIso.slice(0, 10);
  return buildPocketHistory({ pocket, moves: inputs.moves, rates: withMarketRates(inputs.rates, market, today), range, today });
}

// ---------------------------------------------------------------- one pocket's facts

export interface PocketFacts {
  currency: string;
  minorFactor: number;
  balance: number; // minor units
  archived: boolean;
  openingDate: string;
  rateE4: number | null;
  rateAt: string | null;
  rateSource: 'api' | 'manual' | null;
  valueIdr: number | null;
  rateCount: number; // rates stored for this currency
  monthIn: number; // minor units that came in this period
  monthOut: number; // minor units that went out this period (positive)
  records: number; // transactions that touched the pocket, ever
  // what the person paid on average when they changed rupiah into this currency (from the exchanges themselves; null when
  // they never did): rate_e4, the rupiah paid and the amount bought
  boughtRateE4: number | null;
  boughtIdr: number;
  boughtMinor: number;
}

export async function getPocketFacts(db: Db, accountId: number, currency: string, period: string): Promise<PocketFacts | null> {
  const row = await db.getFirstAsync<{ balance: number; minor_factor: number; archived: number; opening_date: string; rate_e4: number | null; rate_at: string | null; value_idr: number | null }>(
    `select b.balance, b.minor_factor, b.archived, p.opening_date, v.rate_e4, v.rate_at, v.value_idr
       from v_pocket_balance b
       join v_pocket p on p.account_id = b.account_id and p.currency = b.currency
       join v_pocket_value v on v.account_id = b.account_id and v.currency = b.currency
      where b.account_id = $id and b.currency = $currency`,
    { $id: accountId, $currency: currency },
  );
  if (!row) return null;
  const [latest, count, month, records, bought] = await Promise.all([
    db.getFirstAsync<{ source: 'api' | 'manual' }>('select source from v_latest_fx where currency = $currency', { $currency: currency }),
    db.getFirstAsync<{ n: number }>('select count(*) as n from fx_rates where currency = $currency', { $currency: currency }),
    db.getFirstAsync<{ money_in: number; money_out: number }>(
      `select coalesce(sum(case when a.delta > 0 then a.delta end), 0) as money_in,
              coalesce(sum(case when a.delta < 0 then -a.delta end), 0) as money_out
         from v_account_activity a join v_tx t on t.id = a.tx_id
        where a.account_id = $id and a.currency = $currency and t.period = $period`,
      { $id: accountId, $currency: currency, $period: period },
    ),
    db.getFirstAsync<{ n: number }>('select count(*) as n from v_account_activity where account_id = $id and currency = $currency', { $id: accountId, $currency: currency }),
    db.getFirstAsync<{ idr: number; minor: number }>(
      `select coalesce(sum(amount), 0) as idr, coalesce(sum(amount_to), 0) as minor from transactions
        where kind = 'transfer' and currency = 'IDR' and to_account_id = $id and to_currency = $currency`,
      { $id: accountId, $currency: currency },
    ),
  ]);
  const boughtIdr = bought?.idr ?? 0;
  const boughtMinor = bought?.minor ?? 0;
  return {
    currency,
    minorFactor: row.minor_factor,
    balance: row.balance,
    archived: row.archived === 1,
    openingDate: row.opening_date,
    rateE4: row.rate_e4,
    rateAt: row.rate_at,
    rateSource: latest?.source ?? null,
    valueIdr: row.value_idr,
    rateCount: count?.n ?? 0,
    monthIn: month?.money_in ?? 0,
    monthOut: month?.money_out ?? 0,
    records: records?.n ?? 0,
    boughtRateE4: boughtMinor > 0 ? Math.round((boughtIdr * 10000 * row.minor_factor) / boughtMinor) : null,
    boughtIdr,
    boughtMinor,
  };
}

// About how much of the currency a rupiah amount buys at a rate (minor units, half away from zero): the inverse of toIdr,
// for the pocket screen's "Rp1.000.000 ≈ US$61,54" line.
export function minorForIdr(idr: number, rateE4: number, minorFactor: number): number {
  const n = BigInt(idr) * BigInt(10000 * minorFactor);
  const d = BigInt(rateE4);
  const a = n < 0n ? -n : n;
  const r = (a * 2n + d) / (2n * d);
  return Number(n < 0n ? -r : r);
}
