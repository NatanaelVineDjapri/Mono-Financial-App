// Stock portfolios (asked for by the owner, redesigned on their boards): trades per stock. Buying and selling move
// money between a rupiah account and the portfolio's hidden account (neither income nor expense), a fee is an expense,
// a dividend an income, and "already owned" moves nothing. Quantity, average price (weighted) and values come from the
// views (migration 15 -> 16); this module checks, writes in one transaction and adds up what the screens show.
import { listAccountsForForm, type AccountFormRow } from '../data/repo/accounts';
import { findCategoryByName, insertSystemCategory, unarchiveCategory } from '../data/repo/cardLinks';
import { accountNameExists, insertDebtAccount } from '../data/repo/debts';
import * as repo from '../data/repo/portfolio';
import { getSetting, setSetting } from '../data/repo/settings';
import { insertTransaction } from '../data/repo/transactions';
import type { HoldingRow, NewPosition, PortfolioRow, PricePoint, Quote, TradeKind, TradeRow } from '../data/repo/portfolio';
import type { Db } from '../data/db/types';

export type { HoldingRow, NewPosition, PortfolioRow, PricePoint, Quote, TradeKind, TradeRow };
export type NetWorthMode = 'off' | 'market' | 'cost';
export const NET_WORTH_SETTING = 'portfolio_net_worth';
export const STALE_PRICE_DAYS = 14;

// Stored values (category names), not sentences on a screen: they do not follow the language setting.
export const DIVIDEND_CATEGORY_NAME = 'Investment';
export const FEE_CATEGORY_NAME = 'Investment fees';

export type PortfolioError =
  | 'name_required'
  | 'name_taken'
  | 'stock_required'
  | 'qty_required'
  | 'price_required'
  | 'unknown_currency'
  | 'account_required'
  | 'future_date'
  | 'before_opening_date'
  | 'insufficient_balance'
  | 'oversold'
  | 'not_held'
  | 'fee_too_high'
  | 'amount_required'
  | 'not_found'
  | 'failed';
export type PortfolioResult<T = null> = { ok: true; value: T } | { ok: false; error: PortfolioError };
const refuse = (error: PortfolioError): { ok: false; error: PortfolioError } => ({ ok: false, error });

export const listPortfolios = (db: Db) => repo.listPortfolioRows(db);
export const listHoldings = (db: Db) => repo.listHoldingRows(db);
export const getHolding = (db: Db, id: number) => repo.getHoldingRow(db, id);
export const listTrades = (db: Db, positionId: number) => repo.listTradeRows(db, positionId);
export const listDividends = (db: Db, year: string) => repo.listDividendRows(db, year);
export const listSymbols = (db: Db) => repo.listSymbols(db);
export const getPriceStatus = (db: Db) => repo.getPriceStatus(db);
export const getQuote = (db: Db, symbol: string) => repo.getQuoteRow(db, symbol);
export const listPrices = (db: Db, symbol: string, since: string) => repo.listPricePoints(db, symbol, since);
export const getFxRateE4 = (db: Db, currency: string) => repo.getFxRateE4(db, currency);

// The rupiah accounts money can leave or enter.
export async function listCashAccounts(db: Db): Promise<AccountFormRow[]> {
  return (await listAccountsForForm(db)).filter(a => a.type !== 'forex');
}

export async function getNetWorthMode(db: Db): Promise<NetWorthMode> {
  const value = await getSetting(db, NET_WORTH_SETTING);
  return value === 'off' || value === 'cost' ? value : 'market';
}

export const setNetWorthMode = (db: Db, mode: NetWorthMode) => setSetting(db, NET_WORTH_SETTING, mode);

// Cash and accounts against investments; null when the stocks add nothing to net worth.
export async function getWorthSplit(db: Db): Promise<{ cash: number; investments: number } | null> {
  if ((await getNetWorthMode(db)) === 'off') return null;
  const row = await repo.getWorthRow(db);
  return row.stocks > 0 ? { cash: row.net_worth - row.stocks, investments: row.stocks } : null;
}

// ---- arithmetic (whole numbers only; BigInt where a product could pass what a double holds exactly)

const divRound = (a: bigint, b: bigint) => (a < 0n ? -((-a * 2n + b) / (2n * b)) : (a * 2n + b) / (2n * b));

// Shares (e4) times a price per share (e4) in rupiah; a foreign price needs the rate (null without one).
export function valueIdr(qtyE4: number, priceE4: number, currency: string, rateE4: number | null): number | null {
  const product = BigInt(qtyE4) * BigInt(priceE4);
  if (currency === 'IDR') return Number(divRound(product, 100_000_000n));
  if (rateE4 == null) return null;
  return Number(divRound(product * BigInt(rateE4), 1_000_000_000_000n));
}

// The weighted average after a purchase, as the view works it out.
export function averageAfterBuy(heldE4: number, avgE4: number, boughtE4: number, priceE4: number): number {
  if (heldE4 <= 0) return priceE4;
  return avgE4 + Number(divRound(BigInt(priceE4 - avgE4) * BigInt(boughtE4), BigInt(heldE4 + boughtE4)));
}

export const shareBp = (part: number, whole: number) => (whole > 0 ? Math.sign(part) * Math.floor((Math.abs(part) * 20000 + whole) / (2 * whole)) : null);

export interface Totals {
  value: number; // market value, or what was paid where there is no price yet
  cost: number; // what was paid
  profit: number | null; // unrealized, over the priced holdings; null when nothing is priced
  profitBp: number | null;
  incomplete: boolean; // a holding that cannot be valued (no exchange rate)
}

export function totalsOf(holdings: readonly HoldingRow[]): Totals {
  const held = holdings.filter(h => h.qty_e4 > 0);
  const priced = held.filter(h => h.market_idr != null && h.cost_idr != null);
  const sum = (rows: readonly HoldingRow[], pick: (h: HoldingRow) => number) => rows.reduce((total, h) => total + pick(h), 0);
  const pricedCost = sum(priced, h => h.cost_idr as number);
  const profit = priced.length > 0 ? sum(priced, h => h.market_idr as number) - pricedCost : null;
  return {
    value: sum(held, h => h.market_idr ?? h.cost_idr ?? 0),
    cost: sum(held, h => h.cost_idr ?? 0),
    profit,
    profitBp: profit == null ? null : shareBp(profit, pricedCost),
    incomplete: held.some(h => h.cost_idr == null),
  };
}

export function holdingProfit(h: HoldingRow): { profit: number; profitBp: number | null } | null {
  if (h.qty_e4 <= 0 || h.market_idr == null || h.cost_idr == null) return null;
  const profit = h.market_idr - h.cost_idr;
  return { profit, profitBp: shareBp(profit, h.cost_idr) };
}

export interface Slice {
  label: string | null; // null: everything else together
  value: number;
  bp: number;
}

// The largest holdings and the rest, by value; the same stock in two portfolios is one slice.
export function allocationOf(holdings: readonly HoldingRow[], most = 5): Slice[] {
  const bySymbol = new Map<string, number>();
  for (const h of holdings) {
    const value = h.qty_e4 > 0 ? (h.market_idr ?? h.cost_idr ?? 0) : 0;
    if (value > 0) bySymbol.set(h.symbol, (bySymbol.get(h.symbol) ?? 0) + value);
  }
  const sorted = [...bySymbol].sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((sum, [, v]) => sum + v, 0);
  const named = sorted.length > most ? sorted.slice(0, most - 1) : sorted;
  const slices: Slice[] = named.map(([label, value]) => ({ label, value, bp: shareBp(value, total) ?? 0 }));
  if (sorted.length > most) {
    const rest = sorted.slice(most - 1).reduce((sum, [, v]) => sum + v, 0);
    slices.push({ label: null, value: rest, bp: shareBp(rest, total) ?? 0 });
  }
  return slices;
}

// ---- portfolios

async function checkName(db: Db, raw: string, exceptId: number | null): Promise<PortfolioResult<string>> {
  const name = raw.trim();
  if (!name || name.length > 30) return refuse('name_required');
  if (await repo.portfolioNameExists(db, name, exceptId)) return refuse('name_taken');
  return { ok: true, value: name };
}

export async function createPortfolio(db: Db, name: string, cashAccountId: number | null, now: string): Promise<PortfolioResult<number>> {
  const checked = await checkName(db, name, null);
  if (!checked.ok) return checked;
  return { ok: true, value: await repo.insertPortfolio(db, checked.value, cashAccountId, now) };
}

async function freeAccountName(db: Db, wanted: string): Promise<string> {
  const base = wanted.slice(0, 36);
  let name = base;
  for (let n = 2; await accountNameExists(db, name); n++) name = `${base} ${n}`.slice(0, 40);
  return name;
}

export async function renamePortfolio(db: Db, id: number, name: string, investAccountName: (portfolio: string) => string): Promise<PortfolioResult> {
  const checked = await checkName(db, name, id);
  if (!checked.ok) return checked;
  const row = await repo.getPortfolioRow(db, id);
  if (!row) return refuse('not_found');
  await db.withExclusiveTransactionAsync(async txn => {
    await repo.updatePortfolioRow(txn, id, { name: checked.value });
    // the transaction list names the hidden account, so it follows
    if (row.invest_account_id != null && checked.value !== row.name) {
      await repo.renameAccountRow(txn, row.invest_account_id, await freeAccountName(txn, investAccountName(checked.value)));
    }
  });
  return { ok: true, value: null };
}

export const setInTotal = (db: Db, id: number, inTotal: boolean) => repo.updatePortfolioRow(db, id, { inTotal });

// ---- recording a trade

// The words the records get, in the person's language.
export interface TradeTexts {
  cash: string; // "Buy 5 lot BBCA", "Dividend BBCA"
  fee: string; // "Fee BBCA"
  investAccount: (portfolio: string) => string; // "Stocks Stockbit"
  defaultPortfolio: string; // used when there is no portfolio yet
}

export interface TradeInput {
  kind: TradeKind;
  portfolioId: number | null; // null: make (or take) the default portfolio
  stock: Omit<NewPosition, 'portfolioId'> | null;
  qtyE4: number | null; // a dividend: left null, the shares held that day
  priceE4: number | null; // per share, in the stock's currency (a dividend: per share paid)
  accountId: number | null; // not used for 'open'
  date: string;
  feeIdr: number; // a dividend: tax withheld
  // the rupiah that really moved for a foreign stock (the broker's rate differs); null: work it out from the latest rate
  amountIdr: number | null;
  texts: TradeTexts;
}

async function ensureCategory(db: Db, name: string, kind: 'income' | 'expense'): Promise<number> {
  const found = await findCategoryByName(db, name, kind);
  if (found) {
    if (found.archived === 1) await unarchiveCategory(db, found.id);
    return found.id;
  }
  return insertSystemCategory(db, name, kind);
}

// Shares of a stock held at the end of a day.
export async function heldOn(db: Db, positionId: number, date: string): Promise<number> {
  const trades = await repo.listTradeRows(db, positionId);
  return trades.filter(t => t.traded_on <= date && t.kind !== 'dividend').reduce((sum, t) => sum + (t.kind === 'sell' ? -t.qty_e4 : t.qty_e4), 0);
}

export async function recordTrade(db: Db, input: TradeInput, today: string, now: string): Promise<PortfolioResult<{ positionId: number; tradeId: number }>> {
  const { stock, kind, date, texts } = input;
  if (!stock?.symbol) return refuse('stock_required');
  if (!(await repo.currencyExists(db, stock.currency))) return refuse('unknown_currency');
  if (date > today) return refuse('future_date');
  const portfolios = await repo.listPortfolioRows(db);
  let portfolio = portfolios.find(p => p.id === input.portfolioId) ?? (input.portfolioId == null ? portfolios[0] : undefined);
  if (input.portfolioId != null && !portfolio) return refuse('not_found');
  const existing = portfolio ? await repo.findPositionId(db, portfolio.id, stock.symbol) : null;

  let qtyE4 = input.qtyE4;
  if (kind === 'dividend') {
    qtyE4 = existing == null ? 0 : await heldOn(db, existing, date);
    if (!qtyE4) return refuse('not_held');
  }
  if (!qtyE4) return refuse('qty_required');
  if (!input.priceE4) return refuse('price_required');
  if (kind === 'sell' && (existing == null || (await heldOn(db, existing, date)) < qtyE4)) return refuse('oversold');

  const priceE4 = input.priceE4;
  const feeIdr = kind === 'open' ? 0 : input.feeIdr;
  if (!Number.isSafeInteger(feeIdr) || feeIdr < 0) return refuse('amount_required');

  // the rupiah that moves: the shares at the price (a dividend: less the tax)
  let amount = 0;
  if (kind !== 'open') {
    let gross = input.amountIdr;
    if (gross == null) gross = valueIdr(qtyE4, priceE4, stock.currency, await repo.getFxRateE4(db, stock.currency));
    if (gross == null || gross <= 0) return refuse('amount_required');
    amount = kind === 'dividend' ? gross - feeIdr : gross;
    if (amount <= 0) return refuse('fee_too_high');
  }

  let account: AccountFormRow | undefined;
  if (kind !== 'open') {
    account = (await listCashAccounts(db)).find(a => a.id === input.accountId);
    if (!account) return refuse('account_required');
    if (date < account.opening_date) return refuse('before_opening_date');
    if (kind === 'buy' && account.balance < amount + feeIdr) return refuse('insufficient_balance');
    if (kind === 'sell' && account.balance + amount - feeIdr < 0) return refuse('insufficient_balance');
  }

  let positionId = 0;
  let tradeId = 0;
  try {
    await db.withExclusiveTransactionAsync(async txn => {
      if (!portfolio) {
        const id = await repo.insertPortfolio(txn, texts.defaultPortfolio.slice(0, 30), input.accountId, now);
        portfolio = (await repo.getPortfolioRow(txn, id))!;
      }
      positionId = existing ?? (await repo.insertPosition(txn, { portfolioId: portfolio.id, ...stock }, now));

      let cashTxId: number | null = null;
      let feeTxId: number | null = null;
      if (account) {
        const real = account.id;
        const move = (from: number, to: number) =>
          insertTransaction(txn, { kind: 'transfer', accountId: from, currency: 'IDR', toAccountId: to, toCurrency: 'IDR', amount, amountTo: amount, amountIdr: amount, occurredOn: date, description: texts.cash, source: 'manual' }, now);
        const charge = async () => {
          if (feeIdr === 0) return null;
          const categoryId = await ensureCategory(txn, FEE_CATEGORY_NAME, 'expense');
          return insertTransaction(txn, { kind: 'expense', accountId: real, currency: 'IDR', categoryId, amount: feeIdr, amountIdr: feeIdr, occurredOn: date, description: texts.fee, source: 'manual' }, now);
        };

        if (kind === 'dividend') {
          const categoryId = await ensureCategory(txn, DIVIDEND_CATEGORY_NAME, 'income');
          cashTxId = await insertTransaction(txn, { kind: 'income', accountId: real, currency: 'IDR', categoryId, amount, amountIdr: amount, occurredOn: date, description: texts.cash, source: 'manual' }, now);
        } else {
          let invest = portfolio.invest_account_id;
          if (invest == null) {
            invest = await insertDebtAccount(txn, await freeAccountName(txn, texts.investAccount(portfolio.name)), date, now);
            await repo.updatePortfolioRow(txn, portfolio.id, { investAccountId: invest });
          } else {
            await repo.widenOpeningDate(txn, invest, date);
          }
          if (kind === 'buy') {
            feeTxId = await charge();
            cashTxId = await move(real, invest);
          } else {
            cashTxId = await move(invest, real);
            feeTxId = await charge();
          }
        }
        await repo.updatePortfolioRow(txn, portfolio.id, { cashAccountId: real });
      }
      tradeId = await repo.insertTrade(txn, { positionId, kind, tradedOn: date, qtyE4: qtyE4 as number, priceE4, feeIdr, amountIdr: amount, cashTxId, feeTxId }, now);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code = (['oversold', 'insufficient_balance', 'before_opening_date', 'future_date'] as const).find(c => message.includes(c));
    return refuse(code ?? 'failed');
  }
  return { ok: true, value: { positionId, tradeId } };
}

// ---- removing, as if never recorded: the records a trade made go with it, so the balances return

async function removing(db: Db, remove: (txn: Db) => Promise<void>): Promise<PortfolioResult> {
  let reason: PortfolioError = 'failed';
  try {
    await db.withExclusiveTransactionAsync(async txn => {
      const count = async (issue: string) => (await txn.getAllAsync('select 1 from v_integrity_issues where issue = $issue', { $issue: issue })).length;
      const before = { negative_balance: await count('negative_balance'), oversold: await count('oversold') };
      await txn.runAsync("update meta set value = '1' where key = 'guards_off'");
      await remove(txn);
      await txn.runAsync("update meta set value = '0' where key = 'guards_off'");
      if ((await count('oversold')) > before.oversold) reason = 'oversold';
      else if ((await count('negative_balance')) > before.negative_balance) reason = 'insufficient_balance';
      else if ((await txn.getAllAsync('PRAGMA foreign_key_check')).length === 0) return;
      throw new Error('PORTFOLIO_DELETE_REFUSED');
    });
  } catch {
    return refuse(reason);
  }
  return { ok: true, value: null };
}

export async function deleteTrade(db: Db, tradeId: number): Promise<PortfolioResult> {
  const trade = await repo.getTradeRow(db, tradeId);
  if (!trade) return refuse('not_found');
  return removing(db, async txn => {
    await repo.deleteTradeRows(txn, [trade]);
    // a stock with nothing left in its history goes too
    if ((await repo.listTradeRows(txn, trade.position_id)).length === 0) await repo.deletePositionRow(txn, trade.position_id);
  });
}

export async function deleteStock(db: Db, positionId: number): Promise<PortfolioResult> {
  if (!(await repo.getHoldingRow(db, positionId))) return refuse('not_found');
  return removing(db, async txn => {
    await repo.deleteTradeRows(txn, await repo.listTradeRows(txn, positionId));
    await repo.deletePositionRow(txn, positionId);
  });
}

export async function deletePortfolio(db: Db, id: number): Promise<PortfolioResult> {
  const portfolio = await repo.getPortfolioRow(db, id);
  if (!portfolio) return refuse('not_found');
  return removing(db, async txn => {
    await repo.deleteTradeRows(txn, await repo.listTradesOfPortfolio(txn, id));
    await repo.deletePortfolioOnly(txn, id);
    if (portfolio.invest_account_id != null) await repo.deleteAccountRow(txn, portfolio.invest_account_id);
  });
}

// ---- prices

export async function saveQuotes(db: Db, quotes: readonly Quote[], fetchedAt: string): Promise<void> {
  for (const quote of quotes) {
    await repo.saveQuoteRow(db, quote, 'yahoo', fetchedAt);
    await repo.savePricePoint(db, quote.symbol, quote.asOf.slice(0, 10), quote.priceE4, 'yahoo');
  }
}

// Past closing prices for the chart.
export async function savePriceHistory(db: Db, symbol: string, points: readonly { date: string; priceE4: number }[]): Promise<void> {
  await db.withExclusiveTransactionAsync(async txn => {
    for (const p of points) await repo.savePricePoint(txn, symbol, p.date, p.priceE4, 'yahoo');
  });
}

// A price the person types. It becomes the current price unless a newer day's price is already there.
export async function saveManualPrice(db: Db, stock: { symbol: string; currency: string }, priceE4: number, date: string, now: string): Promise<void> {
  await repo.savePricePoint(db, stock.symbol, date, priceE4, 'manual');
  const current = await repo.getQuoteRow(db, stock.symbol);
  if (current && current.as_of.slice(0, 10) > date) return;
  await repo.saveQuoteRow(db, { symbol: stock.symbol, currency: stock.currency, priceE4, prevCloseE4: current?.price_e4 ?? null, asOf: `${date}T00:00:00.000Z` }, 'manual', now);
}

// Held symbols an automatic update should ask for: not those typed in during the last day.
export async function symbolsToFetch(db: Db, now: string): Promise<string[]> {
  const out: string[] = [];
  for (const symbol of await repo.listSymbols(db)) {
    const quote = await repo.getQuoteRow(db, symbol);
    const typedLately = quote?.source === 'manual' && new Date(now).getTime() - new Date(quote.fetched_at).getTime() < 24 * 60 * 60 * 1000;
    if (!typedLately) out.push(symbol);
  }
  return out;
}
