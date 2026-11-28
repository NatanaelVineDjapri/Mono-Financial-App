// Stock portfolios (migrations 14 -> 16): SQL in, plain objects out. The rules are src/domain/portfolio.ts. Quantity,
// average price and every rupiah value come from the views; nothing derived is written.
import type { Db } from '../db/types';

export interface PortfolioRow {
  id: number;
  name: string;
  cash_account_id: number | null; // the account trades are paid from unless another is picked
  invest_account_id: number | null; // the hidden account holding what was put in
  in_total: number;
}

export async function listPortfolioRows(db: Db): Promise<PortfolioRow[]> {
  return db.getAllAsync<PortfolioRow>('select id, name, cash_account_id, invest_account_id, in_total from portfolios order by sort_order, id');
}

export async function getPortfolioRow(db: Db, id: number): Promise<PortfolioRow | null> {
  return db.getFirstAsync<PortfolioRow>('select id, name, cash_account_id, invest_account_id, in_total from portfolios where id = $id', { $id: id });
}

export interface HoldingRow {
  id: number;
  portfolio_id: number;
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  qty_e4: number; // 0 once all of it is sold
  avg_price_e4: number;
  price_e4: number | null;
  prev_close_e4: number | null;
  as_of: string | null;
  price_source: 'yahoo' | 'manual' | null;
  market_idr: number | null;
  cost_idr: number | null;
  realized_idr: number;
  sold_qty_e4: number;
}

const HOLDING = `select v.*,
         coalesce((select sum(r.realized_idr) from v_trade_realized r where r.position_id = v.id), 0) as realized_idr,
         coalesce((select sum(r.qty_e4) from v_trade_realized r where r.position_id = v.id), 0) as sold_qty_e4
    from v_position_value v`;

export async function listHoldingRows(db: Db): Promise<HoldingRow[]> {
  return db.getAllAsync<HoldingRow>(`${HOLDING} order by coalesce(v.market_idr, v.cost_idr, 0) desc, v.symbol`);
}

export async function getHoldingRow(db: Db, id: number): Promise<HoldingRow | null> {
  return db.getFirstAsync<HoldingRow>(`${HOLDING} where v.id = $id`, { $id: id });
}

export type TradeKind = 'open' | 'buy' | 'sell' | 'dividend';

export interface TradeRow {
  id: number;
  position_id: number;
  portfolio_id: number;
  symbol: string;
  currency: string;
  kind: TradeKind;
  traded_on: string;
  qty_e4: number;
  price_e4: number;
  fee_idr: number;
  amount_idr: number;
  cash_tx_id: number | null;
  fee_tx_id: number | null;
  account_name: string | null; // the real account the money left or entered
}

const TRADE = `select s.id, s.position_id, p.portfolio_id, p.symbol, p.currency, s.kind, s.traded_on, s.qty_e4, s.price_e4,
         s.fee_idr, s.amount_idr, s.cash_tx_id, s.fee_tx_id, a.name as account_name
    from stock_trades s
    join positions p on p.id = s.position_id
    left join transactions t on t.id = s.cash_tx_id
    left join accounts a on a.id = case s.kind when 'sell' then t.to_account_id else t.account_id end`;

export async function listTradeRows(db: Db, positionId: number): Promise<TradeRow[]> {
  return db.getAllAsync<TradeRow>(`${TRADE} where s.position_id = $id order by s.traded_on desc, s.id desc`, { $id: positionId });
}

export async function getTradeRow(db: Db, id: number): Promise<TradeRow | null> {
  return db.getFirstAsync<TradeRow>(`${TRADE} where s.id = $id`, { $id: id });
}

export async function listDividendRows(db: Db, year: string): Promise<TradeRow[]> {
  return db.getAllAsync<TradeRow>(`${TRADE} where s.kind = 'dividend' and substr(s.traded_on, 1, 4) = $year order by s.traded_on desc, s.id desc`, { $year: year });
}

export async function listTradesOfPortfolio(db: Db, portfolioId: number): Promise<TradeRow[]> {
  return db.getAllAsync<TradeRow>(`${TRADE} where p.portfolio_id = $id`, { $id: portfolioId });
}

export interface NewTrade {
  positionId: number;
  kind: TradeKind;
  tradedOn: string;
  qtyE4: number;
  priceE4: number;
  feeIdr: number;
  amountIdr: number;
  cashTxId: number | null;
  feeTxId: number | null;
}

export async function insertTrade(db: Db, t: NewTrade, now: string): Promise<number> {
  const result = await db.runAsync(
    `insert into stock_trades (position_id, kind, traded_on, qty_e4, price_e4, fee_idr, amount_idr, cash_tx_id, fee_tx_id, created_at)
     values ($position, $kind, $on, $qty, $price, $fee, $amount, $cash, $feeTx, $now)`,
    { $position: t.positionId, $kind: t.kind, $on: t.tradedOn, $qty: t.qtyE4, $price: t.priceE4, $fee: t.feeIdr, $amount: t.amountIdr, $cash: t.cashTxId, $feeTx: t.feeTxId, $now: now },
  );
  return result.lastInsertRowId;
}

// The trade first, then the records it made (a record a trade points at cannot be deleted).
export async function deleteTradeRows(db: Db, trades: readonly Pick<TradeRow, 'id' | 'cash_tx_id' | 'fee_tx_id'>[]): Promise<void> {
  for (const t of trades) await db.runAsync('delete from stock_trades where id = $id', { $id: t.id });
  for (const t of trades) {
    for (const txId of [t.cash_tx_id, t.fee_tx_id]) if (txId != null) await db.runAsync('delete from transactions where id = $id', { $id: txId });
  }
}

export async function insertPortfolio(db: Db, name: string, cashAccountId: number | null, now: string): Promise<number> {
  const result = await db.runAsync('insert into portfolios (name, cash_account_id, created_at) values ($name, $cash, $now)', { $name: name, $cash: cashAccountId, $now: now });
  return result.lastInsertRowId;
}

export async function updatePortfolioRow(db: Db, id: number, patch: { name?: string; cashAccountId?: number | null; investAccountId?: number | null; inTotal?: boolean }): Promise<void> {
  if (patch.name !== undefined) await db.runAsync('update portfolios set name = $v where id = $id', { $id: id, $v: patch.name });
  if (patch.cashAccountId !== undefined) await db.runAsync('update portfolios set cash_account_id = $v where id = $id', { $id: id, $v: patch.cashAccountId });
  if (patch.investAccountId !== undefined) await db.runAsync('update portfolios set invest_account_id = $v where id = $id', { $id: id, $v: patch.investAccountId });
  if (patch.inTotal !== undefined) await db.runAsync('update portfolios set in_total = $v where id = $id', { $id: id, $v: patch.inTotal ? 1 : 0 });
}

export async function deletePortfolioOnly(db: Db, id: number): Promise<void> {
  await db.runAsync('delete from positions where portfolio_id = $id', { $id: id });
  await db.runAsync('delete from portfolios where id = $id', { $id: id });
}

export async function portfolioNameExists(db: Db, name: string, exceptId: number | null): Promise<boolean> {
  return (await db.getFirstAsync('select 1 as x from portfolios where name = $name and id is not $except', { $name: name, $except: exceptId })) != null;
}

// The hidden account's first day follows its earliest trade, so a record dated earlier stays allowed.
export async function widenOpeningDate(db: Db, accountId: number, date: string): Promise<void> {
  await db.runAsync('update accounts set opening_date = $date where id = $id and opening_date > $date', { $id: accountId, $date: date });
}

export async function renameAccountRow(db: Db, accountId: number, name: string): Promise<void> {
  await db.runAsync('update accounts set name = $name where id = $id', { $id: accountId, $name: name });
}

export async function deleteAccountRow(db: Db, accountId: number): Promise<void> {
  await db.runAsync('delete from accounts where id = $id', { $id: accountId });
}

export async function findPositionId(db: Db, portfolioId: number, symbol: string): Promise<number | null> {
  return (await db.getFirstAsync<{ id: number }>('select id from positions where portfolio_id = $p and symbol = $s', { $p: portfolioId, $s: symbol }))?.id ?? null;
}

export interface NewPosition {
  portfolioId: number;
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
}

export async function insertPosition(db: Db, p: NewPosition, now: string): Promise<number> {
  const result = await db.runAsync(
    `insert into positions (portfolio_id, symbol, name, exchange, currency, created_at)
     values ($portfolio, $symbol, $name, $exchange, $currency, $now)`,
    { $portfolio: p.portfolioId, $symbol: p.symbol, $name: p.name, $exchange: p.exchange, $currency: p.currency, $now: now },
  );
  return result.lastInsertRowId;
}

export async function deletePositionRow(db: Db, id: number): Promise<void> {
  await db.runAsync('delete from positions where id = $id', { $id: id });
}

export async function listSymbols(db: Db): Promise<string[]> {
  return (await db.getAllAsync<{ symbol: string }>('select distinct symbol from v_position_value where qty_e4 > 0 order by symbol')).map(r => r.symbol);
}

export interface Quote {
  symbol: string;
  currency: string;
  priceE4: number;
  prevCloseE4: number | null;
  asOf: string;
}

export async function saveQuoteRow(db: Db, q: Quote, source: 'yahoo' | 'manual', fetchedAt: string): Promise<void> {
  await db.runAsync(
    `insert into stock_quotes (symbol, currency, price_e4, prev_close_e4, as_of, fetched_at, source)
     values ($symbol, $currency, $price, $prev, $asOf, $now, $source)
     on conflict(symbol) do update set currency = excluded.currency, price_e4 = excluded.price_e4,
       prev_close_e4 = excluded.prev_close_e4, as_of = excluded.as_of, fetched_at = excluded.fetched_at, source = excluded.source`,
    { $symbol: q.symbol, $currency: q.currency, $price: q.priceE4, $prev: q.prevCloseE4, $asOf: q.asOf, $now: fetchedAt, $source: source },
  );
}

export interface StoredQuote {
  symbol: string;
  currency: string;
  price_e4: number;
  as_of: string;
  fetched_at: string;
  source: 'yahoo' | 'manual';
}

export async function getQuoteRow(db: Db, symbol: string): Promise<StoredQuote | null> {
  return db.getFirstAsync<StoredQuote>('select * from stock_quotes where symbol = $s', { $s: symbol });
}

// One price a day; what the person typed is never replaced by a fetched one.
export async function savePricePoint(db: Db, symbol: string, onDate: string, priceE4: number, source: 'yahoo' | 'manual'): Promise<void> {
  await db.runAsync(
    `insert into stock_prices (symbol, on_date, price_e4, source) values ($symbol, $on, $price, $source)
     on conflict(symbol, on_date) do update set price_e4 = excluded.price_e4, source = excluded.source
       where excluded.source = 'manual' or stock_prices.source = 'yahoo'`,
    { $symbol: symbol, $on: onDate, $price: priceE4, $source: source },
  );
}

export interface PricePoint {
  on_date: string;
  price_e4: number;
  source: 'yahoo' | 'manual';
}

export async function listPricePoints(db: Db, symbol: string, since: string): Promise<PricePoint[]> {
  return db.getAllAsync<PricePoint>('select on_date, price_e4, source from stock_prices where symbol = $s and on_date >= $since order by on_date', { $s: symbol, $since: since });
}

// When the prices of what is held were last set, and the newest such moment.
export async function getPriceStatus(db: Db): Promise<{ at: string; source: 'yahoo' | 'manual' } | null> {
  return db.getFirstAsync<{ at: string; source: 'yahoo' | 'manual' }>(
    `select fetched_at as at, source from stock_quotes
      where symbol in (select symbol from v_position_value where qty_e4 > 0)
      order by fetched_at desc limit 1`,
  );
}

// Net worth and the part of it the stocks are (what they are valued at under the chosen mode).
export async function getWorthRow(db: Db): Promise<{ net_worth: number; stocks: number }> {
  return (await db.getFirstAsync<{ net_worth: number; stocks: number }>('select net_worth, (select value + invested from v_portfolio_counted) as stocks from v_net_worth'))!;
}

export async function getFxRateE4(db: Db, currency: string): Promise<number | null> {
  return (await db.getFirstAsync<{ rate_e4: number }>('select rate_e4 from v_latest_fx where currency = $c', { $c: currency }))?.rate_e4 ?? null;
}

export async function currencyExists(db: Db, code: string): Promise<boolean> {
  return (await db.getFirstAsync('select 1 as x from currencies where code = $code', { $code: code })) != null;
}
