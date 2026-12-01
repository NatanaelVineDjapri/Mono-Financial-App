// Portfolios: what a purchase, a sale, a dividend and an "already owned" do to accounts, income and expense and net
// worth; the weighted average and the profit made; undoing; backups, older ones included; and the Yahoo answers.
import { createHash } from 'crypto';

import { formatE4, lotSize, parseE4 } from '../../core/price';
import { exportBackup } from '../../data/backup/export';
import { restoreBackup } from '../../data/backup/restore';
import { runMigrations } from '../../data/db/migrations';
import { openMigratedTestDb, openTestDb } from '../../data/db/openTestDb';
import type { Db } from '../../data/db/types';
import { listArchivedAccountRows } from '../../data/repo/accounts';
import { insertFxRate } from '../../data/repo/fx';
import { priceChange, savedCandles } from '../../core/candles';
import { candlesFromChart, historyFromChart, quoteFromChart } from '../../features/portfolio/yahoo';
import { createAccount } from '../accounts';
import {
  allocationOf,
  averageAfterBuy,
  createPortfolio,
  deletePortfolio,
  deleteStock,
  deleteTrade,
  getWorthSplit,
  holdingProfit,
  listHoldings,
  listPortfolios,
  listTrades,
  recordTrade,
  saveManualPrice,
  saveQuotes,
  setNetWorthMode,
  symbolsToFetch,
  totalsOf,
  type TradeInput,
} from '../portfolio';
import { deleteTransaction } from '../transactions';

const NOW = '2026-10-28T10:00:00+07:00';
const TODAY = '2026-10-28';
const sha = async (text: string) => createHash('sha256').update(text).digest('hex');
const netWorth = async (db: Db) => (await db.getFirstAsync<{ net_worth: number }>('select * from v_net_worth'))!.net_worth;
const balance = async (db: Db, id: number) => (await db.getFirstAsync<{ balance: number }>('select balance from v_account_balance where id = $id', { $id: id }))!.balance;
const sums = async (db: Db) =>
  (await db.getFirstAsync<{ income: number; expense: number }>("select coalesce(sum(case when kind = 'income' then amount_idr end), 0) as income, coalesce(sum(case when kind = 'expense' then amount_idr end), 0) as expense from transactions"))!;
const issues = (db: Db) => db.getAllAsync('select * from v_integrity_issues');

async function setup(openingBalance = 10_000_000) {
  const db = await openMigratedTestDb();
  const bca = await createAccount(db, { name: 'BCA Tabungan', type: 'bank', openingBalance, openingDate: '2026-01-01' }, NOW);
  return { db, bca };
}

// a database as the app before trades left it
async function version15(): Promise<Db> {
  const db = openTestDb();
  await runMigrations(db, 1, 15);
  return db;
}

const BBCA = { symbol: 'BBCA.JK', name: 'Bank Central Asia', exchange: 'Jakarta', currency: 'IDR' };
const AAPL = { symbol: 'AAPL', name: 'Apple', exchange: 'NASDAQ', currency: 'USD' };
const texts = { cash: 'Saham', fee: 'Biaya', investAccount: (name: string) => `Saham ${name}`, defaultPortfolio: 'Portofolio' };
// shares and prices as typed numbers
const input = (accountId: number, over: Partial<TradeInput> & { shares?: number; price?: number } = {}): TradeInput => {
  const { shares = 100, price = 1000, ...rest } = over;
  return { kind: 'buy', portfolioId: null, stock: BBCA, qtyE4: shares * 10_000, priceE4: price * 10_000, accountId, date: TODAY, feeIdr: 0, amountIdr: null, texts, ...rest };
};
const record = async (db: Db, i: TradeInput) => {
  const result = await recordTrade(db, i, TODAY, NOW);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};
const holding = async (db: Db, symbol = 'BBCA.JK') => (await listHoldings(db)).find(h => h.symbol === symbol)!;

test('typing and showing prices', () => {
  expect(parseE4('6.000')).toBe(60_000_000);
  expect(parseE4('1.250,5')).toBe(12_505_000);
  expect(parseE4('358.54')).toBe(3_585_400);
  expect(parseE4('0')).toBeNull();
  expect(formatE4(3_585_400)).toBe('358,54');
  expect([lotSize('BBCA.JK'), lotSize('AAPL')]).toEqual([100, 1]);
});

test("the board's story: buys, a sale and a dividend move money; only fees and dividends are expense and income", async () => {
  const { db, bca } = await setup(30_000_000);
  const first = await record(db, input(bca, { shares: 1500, price: 9200, date: '2026-01-12' }));
  await record(db, input(bca, { kind: 'sell', shares: 500, price: 9700, date: '2026-03-20' }));
  await record(db, input(bca, { shares: 1000, price: 9300, date: '2026-06-03' }));
  expect(first.positionId).toBe((await holding(db)).id);

  // 1000 left at 9200, then 1000 more at 9300: the average is 9250
  expect(await holding(db)).toMatchObject({ qty_e4: 20_000_000, avg_price_e4: 92_500_000, cost_idr: 18_500_000, realized_idr: 250_000, sold_qty_e4: 5_000_000 });
  expect(await balance(db, bca)).toBe(30_000_000 - 13_800_000 + 4_850_000 - 9_300_000);
  expect(await sums(db)).toEqual({ income: 0, expense: 0 });

  // a dividend of 150 a share on the 2000 held, then a purchase with a fee
  await record(db, input(bca, { kind: 'dividend', qtyE4: null, price: 150, date: '2026-09-14' }));
  expect(await sums(db)).toEqual({ income: 300_000, expense: 0 });
  await record(db, input(bca, { shares: 500, price: 9800, feeIdr: 7350 }));
  expect(await sums(db)).toEqual({ income: 300_000, expense: 7350 });
  expect(await holding(db)).toMatchObject({ qty_e4: 25_000_000, avg_price_e4: 93_600_000 }); // the fee is not in the average
  expect(averageAfterBuy(20_000_000, 92_500_000, 5_000_000, 98_000_000)).toBe(93_600_000);

  // the names of the categories and of the hidden account, which no list offers
  const categories = await db.getAllAsync<{ name: string }>("select distinct c.name from transactions t join categories c on c.id = t.category_id order by c.name");
  expect(categories.map(c => c.name)).toEqual(['Investment', 'Investment fees']);
  expect(await listArchivedAccountRows(db)).toEqual([]);
  expect((await listTrades(db, first.positionId)).map(t => [t.kind, t.account_name])).toEqual([
    ['buy', 'BCA Tabungan'],
    ['dividend', 'BCA Tabungan'],
    ['buy', 'BCA Tabungan'],
    ['sell', 'BCA Tabungan'],
    ['buy', 'BCA Tabungan'],
  ]);
  expect(await issues(db)).toEqual([]);
});

test('net worth is cash plus the stocks, at market, at cost or not at all', async () => {
  const { db, bca } = await setup();
  await record(db, input(bca, { shares: 1000, price: 5000 }));
  expect(await netWorth(db)).toBe(10_000_000); // 5.000.000 cash + 5.000.000 of stock at cost, no price yet
  await saveQuotes(db, [{ symbol: 'BBCA.JK', currency: 'IDR', priceE4: 60_000_000, prevCloseE4: null, asOf: NOW }], NOW);
  expect(await netWorth(db)).toBe(11_000_000);
  expect(await getWorthSplit(db)).toEqual({ cash: 5_000_000, investments: 6_000_000 });
  expect(holdingProfit(await holding(db))).toEqual({ profit: 1_000_000, profitBp: 2000 });
  await setNetWorthMode(db, 'cost');
  expect(await netWorth(db)).toBe(10_000_000);
  await setNetWorthMode(db, 'off');
  expect(await netWorth(db)).toBe(5_000_000);
  expect(await getWorthSplit(db)).toBeNull();
  await setNetWorthMode(db, 'market');
  const months = await db.getAllAsync<{ month: string; net_worth: number }>('select * from v_net_worth_by_month order by month');
  expect(months.find(m => m.month === '2026-10')!.net_worth).toBe(11_000_000);
  expect(months.find(m => m.month === '2026-09')!.net_worth).toBe(11_000_000); // the money was still in the account then
});

test('a sale at a profit leaves the hidden account below zero, and that is fine', async () => {
  const { db, bca } = await setup();
  await record(db, input(bca, { shares: 100, price: 1000 }));
  await record(db, input(bca, { kind: 'sell', shares: 100, price: 3000 }));
  expect(await balance(db, bca)).toBe(10_200_000);
  expect(await netWorth(db)).toBe(10_200_000);
  expect(await holding(db)).toMatchObject({ qty_e4: 0, realized_idr: 200_000 });
  expect(await issues(db)).toEqual([]);
});

test('already owned moves no money', async () => {
  const { db, bca } = await setup();
  await record(db, input(bca, { kind: 'open', accountId: null, shares: 200, price: 4000 }));
  expect(await balance(db, bca)).toBe(10_000_000);
  expect(await netWorth(db)).toBe(10_800_000);
  expect((await db.getAllAsync('select * from transactions')).length).toBe(0);
});

test('what cannot be recorded is refused with nothing written', async () => {
  const { db, bca } = await setup(1_000_000);
  const refused = async (i: TradeInput) => ((await recordTrade(db, i, TODAY, NOW)) as { error: string }).error;
  expect(await refused(input(bca, { stock: null }))).toBe('stock_required');
  expect(await refused(input(bca, { qtyE4: null }))).toBe('qty_required');
  expect(await refused(input(bca, { priceE4: null }))).toBe('price_required');
  expect(await refused(input(bca, { date: '2026-10-29' }))).toBe('future_date');
  expect(await refused(input(bca, { date: '2025-12-31' }))).toBe('before_opening_date');
  expect(await refused(input(bca, { shares: 1000, price: 1000, feeIdr: 1 }))).toBe('insufficient_balance');
  expect(await refused(input(bca, { kind: 'sell' }))).toBe('oversold');
  expect(await refused(input(bca, { kind: 'dividend', qtyE4: null }))).toBe('not_held');
  expect((await db.getAllAsync('select * from transactions')).length).toBe(0);
  expect((await listPortfolios(db)).length).toBe(0);

  await record(db, input(bca, { shares: 100, price: 1000, date: '2026-06-01' }));
  // selling before it was bought, even though it is held today
  expect(await refused(input(bca, { kind: 'sell', date: '2026-05-01' }))).toBe('oversold');
});

test('deleting a record puts the money back; the list cannot delete or change it; a buy a sale needs stays', async () => {
  const { db, bca } = await setup();
  const buy = await record(db, input(bca, { shares: 100, price: 1000, feeIdr: 150, date: '2026-06-01' }));
  const sell = await record(db, input(bca, { kind: 'sell', shares: 100, price: 1200, date: '2026-07-01' }));
  const { id: txId } = (await db.getFirstAsync<{ id: number }>("select id from transactions where kind = 'expense'"))!;
  await expect(deleteTransaction(db, txId)).rejects.toMatchObject({ code: 'linked_to_trade' });
  await expect(db.runAsync('update transactions set amount = 1, amount_idr = 1 where id = $id', { $id: txId })).rejects.toThrow('linked_to_trade');
  await db.runAsync("update transactions set description = 'note' where id = $id", { $id: txId });

  expect(await deleteTrade(db, buy.tradeId)).toEqual({ ok: false, error: 'oversold' });
  expect(await balance(db, bca)).toBe(10_019_850);
  expect(await deleteTrade(db, sell.tradeId)).toEqual({ ok: true, value: null });
  expect(await deleteTrade(db, buy.tradeId)).toEqual({ ok: true, value: null });
  expect(await balance(db, bca)).toBe(10_000_000);
  expect(await listHoldings(db)).toEqual([]); // nothing left in its history, so the stock went too
  expect(await issues(db)).toEqual([]);
});

test('removing a stock or a whole portfolio takes its records with it, unless an account would go below zero', async () => {
  const { db, bca } = await setup(100_000);
  const id = ((await createPortfolio(db, 'Stockbit', null, NOW)) as { value: number }).value;
  await record(db, input(bca, { portfolioId: id, shares: 100, price: 1000 }));
  const { positionId } = await record(db, input(bca, { portfolioId: id, kind: 'sell', shares: 100, price: 3000 }));
  // spend the proceeds: without the sale BCA could not have paid it
  await db.runAsync(
    "insert into transactions (kind, account_id, currency, category_id, amount, amount_idr, occurred_on, description, source, created_at, updated_at) values ('expense', $a, 'IDR', 1, 250000, 250000, $d, '', 'manual', $n, $n)",
    { $a: bca, $d: TODAY, $n: NOW },
  );
  expect(await deleteStock(db, positionId)).toEqual({ ok: false, error: 'insufficient_balance' });
  await db.runAsync('delete from transactions where amount = 250000');
  expect(await deletePortfolio(db, id)).toEqual({ ok: true, value: null });
  expect(await balance(db, bca)).toBe(100_000);
  expect((await db.getAllAsync('select * from accounts')).length).toBe(1);
});

test('foreign stocks: the rupiah that really moved, values through the rate, and big holdings', async () => {
  const { db, bca } = await setup();
  const refused = await recordTrade(db, input(bca, { stock: AAPL, shares: 2, price: 100 }), TODAY, NOW);
  expect(refused).toEqual({ ok: false, error: 'amount_required' }); // no rate and no rupiah total
  await record(db, input(bca, { stock: AAPL, shares: 2, price: 100, amountIdr: 3_300_000 }));
  expect(await balance(db, bca)).toBe(6_700_000);
  await insertFxRate(db, 'USD', 162_500_000, NOW, 'api');
  expect(await holding(db, 'AAPL')).toMatchObject({ cost_idr: 3_250_000 });
  await record(db, input(bca, { kind: 'open', accountId: null, stock: { ...AAPL, symbol: 'BRK-A' }, shares: 1_000_000, price: 700_000 }));
  expect((await holding(db, 'BRK-A')).cost_idr).toBe(1_000_000 * 700_000 * 16_250);
});

test('typed prices become the price, are kept over fetched ones for the day, and are not fetched over', async () => {
  const { db, bca } = await setup();
  await record(db, input(bca));
  await saveManualPrice(db, BBCA, 20_000_000, TODAY, NOW);
  expect(await holding(db)).toMatchObject({ price_e4: 20_000_000, price_source: 'manual', market_idr: 200_000 });
  expect(await symbolsToFetch(db, '2026-10-28T20:00:00+07:00')).toEqual([]);
  expect(await symbolsToFetch(db, '2026-10-30T20:00:00+07:00')).toEqual(['BBCA.JK']);
  await saveManualPrice(db, BBCA, 10_000_000, '2026-10-01', NOW); // an older day does not replace the current price
  expect((await holding(db)).price_e4).toBe(20_000_000);
  await saveQuotes(db, [{ symbol: 'BBCA.JK', currency: 'IDR', priceE4: 30_000_000, prevCloseE4: null, asOf: NOW }], NOW);
  expect(await db.getAllAsync("select on_date, price_e4 from stock_prices order by on_date")).toEqual([
    { on_date: '2026-10-01', price_e4: 10_000_000 },
    { on_date: TODAY, price_e4: 20_000_000 },
  ]);
});

test('totals and what each stock is of them', async () => {
  const { db, bca } = await setup(100_000_000);
  for (const [i, symbol] of ['A.JK', 'B.JK', 'C.JK', 'D.JK', 'E.JK', 'F.JK'].entries()) {
    await record(db, input(bca, { stock: { ...BBCA, symbol }, shares: 100, price: 6000 - i * 1000 || 500 }));
  }
  const holdings = await listHoldings(db);
  expect(totalsOf(holdings)).toMatchObject({ value: 2_100_000, cost: 2_100_000, profit: null, incomplete: false });
  expect(allocationOf(holdings).map(s => s.label)).toEqual(['A.JK', 'B.JK', 'C.JK', 'D.JK', null]);
});

test('a backup carries trades and prices; one from before them becomes holdings already owned', async () => {
  const { db, bca } = await setup();
  await record(db, input(bca, { shares: 100, price: 1000, feeIdr: 150 }));
  await saveManualPrice(db, BBCA, 20_000_000, TODAY, NOW);
  const file = await exportBackup(db, NOW, sha);
  const target = await openMigratedTestDb();
  expect((await restoreBackup(target, JSON.stringify(file), NOW, sha)).ok).toBe(true);
  expect(await holding(target)).toMatchObject({ qty_e4: 1_000_000, market_idr: 200_000 });
  expect(await netWorth(target)).toBe(await netWorth(db));

  // a version 15 file: positions carried the quantity and average, and the new tables did not exist
  const old = await version15();
  await old.runAsync("insert into portfolios (name, created_at) values ('Lama', $n)", { $n: NOW });
  await old.runAsync("insert into positions (portfolio_id, symbol, currency, qty_e4, avg_price_e4, created_at, updated_at) values (1, 'BBCA.JK', 'IDR', 10000000, 50000000, $n, $n)", { $n: NOW });
  const oldFile = await exportBackup(old, NOW, sha);
  const data = oldFile.data as unknown as Record<string, unknown>;
  const counts = oldFile.counts as unknown as Record<string, unknown>;
  for (const table of ['stock_trades', 'stock_quotes', 'stock_prices']) {
    delete data[table];
    delete counts[table];
  }
  oldFile.checksum = `sha256:${await sha(JSON.stringify(data))}`;
  const fresh = await openMigratedTestDb();
  expect((await restoreBackup(fresh, JSON.stringify(oldFile), NOW, sha)).ok).toBe(true);
  expect(await holding(fresh)).toMatchObject({ qty_e4: 10_000_000, avg_price_e4: 50_000_000 });
  expect(await netWorth(fresh)).toBe(0); // net worth did not count stocks then, and still does not
});

test('upgrading a phone with stocks keeps them, as already owned, and keeps net worth', async () => {
  const db = await version15();
  await db.runAsync("insert into portfolios (name, created_at) values ('Lama', $n)", { $n: NOW });
  await db.runAsync("insert into positions (portfolio_id, symbol, currency, qty_e4, avg_price_e4, created_at, updated_at) values (1, 'BBCA.JK', 'IDR', 10000000, 50000000, $n, $n)", { $n: NOW });
  await runMigrations(db, 15);
  expect(await holding(db)).toMatchObject({ qty_e4: 10_000_000, avg_price_e4: 50_000_000, cost_idr: 5_000_000 });
  expect((await listTrades(db, 1)).map(t => t.kind)).toEqual(['open']);
  expect(await db.getFirstAsync("select value from settings where key = 'portfolio_net_worth'")).toEqual({ value: 'off' });
  expect(await db.getAllAsync('PRAGMA foreign_key_check')).toEqual([]);
});

test('Yahoo answers: pence become pounds, history skips gaps, a broken answer is refused', () => {
  const body = (meta: object) => ({ chart: { result: [{ meta }] } });
  expect(quoteFromChart('VOD.L', body({ regularMarketPrice: 103.95, currency: 'GBp', chartPreviousClose: 103.05, regularMarketTime: 1_700_000_000 }))).toMatchObject({ currency: 'GBP', priceE4: 10_395, prevCloseE4: 10_305 });
  expect(quoteFromChart('X', {})).toBeNull();
  const history = { chart: { result: [{ meta: { currency: 'IDR' }, timestamp: [1_700_000_000, 1_700_600_000], indicators: { quote: [{ close: [9800, null] }] } }] } };
  expect(historyFromChart(history)).toEqual([{ date: '2023-11-14', priceE4: 98_000_000 }]);
  expect(historyFromChart({})).toEqual([]);
});

test('candles: the exchange clock, rows with a gap left out, change and saved prices', () => {
  const body = { chart: { result: [{ meta: { currency: 'IDR', gmtoffset: 25_200, chartPreviousClose: 6000 }, timestamp: [1_700_000_000, 1_700_000_900], indicators: { quote: [{ open: [6000, null], high: [6100, 6200], low: [5950, 6000], close: [6050, 6100] }] } }] } };
  expect(candlesFromChart(body, '1D')).toEqual({ prevClose: 60_000_000, candles: [{ at: '2023-11-15T05:13', open: 60_000_000, high: 61_000_000, low: 59_500_000, close: 60_500_000 }] });
  expect(candlesFromChart(body, '1M').candles[0].at).toBe('2023-11-15');
  expect(candlesFromChart({}, '1Y')).toEqual({ candles: [], prevClose: null });

  expect(priceChange(55_000_000, 60_000_000)).toEqual({ amount: 5_000_000, bp: 909 });
  expect(priceChange(60_000_000, 55_000_000)).toEqual({ amount: -5_000_000, bp: -833 });
  expect(priceChange(0, 10)).toEqual({ amount: 10, bp: null });

  const saved = [{ on_date: '2025-12-01', price_e4: 1 }, { on_date: '2026-10-05', price_e4: 2 }, { on_date: '2026-10-26', price_e4: 3 }];
  expect(savedCandles(saved, '1D', '2026-10-28')).toEqual([]);
  expect(savedCandles(saved, '1W', '2026-10-28').map(c => c.close)).toEqual([3]);
  expect(savedCandles(saved, '1M', '2026-10-28').map(c => c.close)).toEqual([2, 3]);
  expect(savedCandles(saved, '1Y', '2026-10-28').map(c => c.close)).toEqual([1, 2, 3]);
});
