// Liquid and not liquid: the split of today's balances, the month-end history from the view, the tick as a setting.
import { openMigratedTestDb } from '../../data/db/openTestDb';
import type { Db } from '../../data/db/types';
import { createAccount, updateAccount } from '../accounts';
import { getAccountsOverview } from '../balances';
import { getLiquidityByMonth, getLiquidTarget, liquiditySplit, liquidTargetStatus, normalizeLiquidTarget, setLiquidTarget } from '../liquidity';
import { addExpense, addIncome, addTransfer } from '../transactions';

const NOW = '2026-10-28T12:00:00+07:00';

describe('liquiditySplit', () => {
  test('liquid and not liquid, shares in basis points that add up to 10000', () => {
    const split = liquiditySplit([
      { balance: 6_842_500, isLiquid: true },
      { balance: 450_000, isLiquid: true },
      { balance: 312_500, isLiquid: true },
      { balance: 1_275_000, isLiquid: false },
    ]);
    expect(split).toEqual({ liquid: 7_605_000, notLiquid: 1_275_000, total: 8_880_000, liquidBp: 8564, notLiquidBp: 1436 });
    expect(split.liquidBp + split.notLiquidBp).toBe(10000);
  });

  test('nothing above zero: no shares; a balance below zero has none either', () => {
    expect(liquiditySplit([])).toMatchObject({ total: 0, liquidBp: 0, notLiquidBp: 0 });
    expect(liquiditySplit([{ balance: -500, isLiquid: true }, { balance: 0, isLiquid: false }])).toMatchObject({ liquid: 0, notLiquid: 0, liquidBp: 0 });
  });

  test('all liquid is 100 %', () => {
    expect(liquiditySplit([{ balance: 10, isLiquid: true }])).toMatchObject({ liquidBp: 10000, notLiquidBp: 0 });
  });
});

async function fixture(): Promise<{ db: Db; bca: number; jago: number }> {
  const db = await openMigratedTestDb();
  const bca = await createAccount(db, { name: 'BCA Tabungan', type: 'bank', openingBalance: 5_000_000, openingDate: '2026-08-01' }, NOW);
  const jago = await createAccount(db, { name: 'Jago Pocket', type: 'savings', openingBalance: 1_000_000, openingDate: '2026-08-01', isLiquid: false }, NOW);
  return { db, bca, jago };
}

describe('the tick on an account', () => {
  test('liquid by default; "not liquid" is kept, shows in the overview and can be changed', async () => {
    const { db, bca, jago } = await fixture();
    let overview = await getAccountsOverview(db);
    const flags = () => Object.fromEntries((overview.accounts ?? []).map(a => [a.id, a.isLiquid]));
    expect(flags()).toEqual({ [bca]: true, [jago]: false });
    await updateAccount(db, jago, { isLiquid: true });
    await updateAccount(db, bca, { isLiquid: false });
    overview = await getAccountsOverview(db);
    expect(flags()).toEqual({ [bca]: false, [jago]: true });
  });

  test('a database from before the tick gives every account the default: liquid', async () => {
    const db = await openMigratedTestDb();
    await db.runAsync("insert into accounts (name, type, opening_balance, opening_date, created_at) values ('Old', 'bank', 0, '2026-01-01', ?)", [NOW]);
    expect(await db.getFirstAsync<{ is_liquid: number }>("select is_liquid from accounts where name = 'Old'")).toEqual({ is_liquid: 1 });
    await expect(db.runAsync("update accounts set is_liquid = 2 where name = 'Old'")).rejects.toThrow();
  });
});

describe('getLiquidityByMonth', () => {
  test('the month-end split follows the money: a transfer moves it between the two kinds, spending lowers one', async () => {
    const { db, bca, jago } = await fixture();
    const food = (await db.getFirstAsync<{ id: number }>("select id from categories where kind = 'expense' order by id limit 1"))!.id;
    const salary = (await db.getFirstAsync<{ id: number }>("select id from categories where kind = 'income' order by id limit 1"))!.id;
    await addIncome(db, { accountId: bca, currency: 'IDR', categoryId: salary, amount: 2_000_000, occurredOn: '2026-09-10', description: 'Gaji' }, NOW);
    await addTransfer(db, { accountId: bca, currency: 'IDR', toAccountId: jago, amount: 1_000_000, occurredOn: '2026-09-15' }, NOW);
    await addExpense(db, { accountId: bca, currency: 'IDR', categoryId: food, amount: 500_000, occurredOn: '2026-10-05', description: 'Makan' }, NOW);

    const months = await getLiquidityByMonth(db, ['2026-07', '2026-08', '2026-09', '2026-10']);
    // before the accounts existed
    expect(months[0]).toMatchObject({ period: '2026-07', liquid: 0, notLiquid: 0, liquidBp: 0 });
    // August: the openings only, 5.000.000 liquid and 1.000.000 not
    expect(months[1]).toMatchObject({ liquid: 5_000_000, notLiquid: 1_000_000, liquidBp: 8333, notLiquidBp: 1667 });
    // September: +2.000.000 salary, 1.000.000 moved to the not liquid account
    expect(months[2]).toMatchObject({ liquid: 6_000_000, notLiquid: 2_000_000, liquidBp: 7500, notLiquidBp: 2500 });
    // October: 500.000 spent from the liquid one
    expect(months[3]).toMatchObject({ liquid: 5_500_000, notLiquid: 2_000_000, liquidBp: 7333, notLiquidBp: 2667 });
  });

  test('an archived account is not part of it', async () => {
    const { db, jago } = await fixture();
    await db.runAsync('update accounts set archived = 1 where id = ?', [jago]);
    const [aug] = await getLiquidityByMonth(db, ['2026-08']);
    expect(aug).toMatchObject({ liquid: 5_000_000, notLiquid: 0, liquidBp: 10000 });
  });
});

describe('the liquid target', () => {
  test('a whole percent from 1 to 100; nothing else is a target', async () => {
    expect([0, 1, 70, 100, 101, 7.5, -3, NaN].map(normalizeLiquidTarget)).toEqual([null, 1, 70, 100, null, null, null, null]);
    const db = await openMigratedTestDb();
    expect(await getLiquidTarget(db)).toBeNull();
    await setLiquidTarget(db, 70);
    expect(await getLiquidTarget(db)).toBe(70);
    await setLiquidTarget(db, 80);
    expect(await getLiquidTarget(db)).toBe(80);
    await expect(setLiquidTarget(db, 0)).rejects.toThrow();
    await expect(setLiquidTarget(db, 101)).rejects.toThrow();
    await setLiquidTarget(db, null);
    expect(await getLiquidTarget(db)).toBeNull();
  });

  test('under, on and over the target; no verdict without a target or without money', () => {
    const split = { total: 8_880_000, liquidBp: 8564 };
    expect(liquidTargetStatus(split, 90)).toEqual({ targetBp: 9000, gapBp: -436, met: false });
    expect(liquidTargetStatus(split, 70)).toEqual({ targetBp: 7000, gapBp: 1564, met: true });
    expect(liquidTargetStatus({ total: 100, liquidBp: 7000 }, 70)).toMatchObject({ gapBp: 0, met: true });
    expect(liquidTargetStatus(split, null)).toBeNull();
    expect(liquidTargetStatus({ total: 0, liquidBp: 0 }, 70)).toBeNull();
  });

  test('the target is a setting, so a backup carries it', async () => {
    const db = await openMigratedTestDb();
    await setLiquidTarget(db, 65);
    expect(await db.getFirstAsync("select value from settings where key = 'liquid_target_pct'")).toEqual({ value: '65' });
  });
});
