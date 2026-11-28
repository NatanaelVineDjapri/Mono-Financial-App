// Budgets for sub-categories, inside their category's budget.
import { createHash } from 'crypto';

import { exportBackup } from '../../data/backup/export';
import { restoreBackup } from '../../data/backup/restore';
import { openMigratedTestDb } from '../../data/db/openTestDb';
import type { Db } from '../../data/db/types';
import { createSubcategory } from '../../features/categories/subcategories';
import { createAccount } from '../accounts';
import { ensureMonth, getBudgetFormContext, getBudgetOverview, getCategoryBudgetDetail, saveBudget } from '../budget';
import { addExpense } from '../transactions';

const NOW = '2026-10-28T10:00:00+07:00';
const sha = async (text: string) => createHash('sha256').update(text).digest('hex');

async function setup() {
  const db = await openMigratedTestDb();
  const bca = await createAccount(db, { name: 'BCA', type: 'bank', openingBalance: 5_000_000, openingDate: '2026-01-01' }, NOW);
  const id = async (name: string) => (await db.getFirstAsync<{ id: number }>('select id from categories where name = $name', { $name: name }))!.id;
  const food = await id('Food & drink');
  const bills = await id('Bills');
  const sub = async (category: number, name: string) => ((await createSubcategory(db, category, name)) as { value: number }).value;
  return { db, bca, food, bills, coffee: await sub(food, 'Coffee'), lunch: await sub(food, 'Lunch'), power: await sub(bills, 'Power') };
}
type S = Awaited<ReturnType<typeof setup>>;
const spend = (s: S, subcategoryId: number | null, amount: number) =>
  addExpense(s.db, { accountId: s.bca, currency: 'IDR', categoryId: s.food, subcategoryId, amount, occurredOn: '2026-10-20' }, NOW);
const save = (s: S, limitAmount: number, subs?: [number, number][], extra: { monthlyLimit?: number } = { monthlyLimit: 2_000_000 }) =>
  saveBudget(s.db, { month: '2026-10', categoryId: s.food, limitAmount, repeat: true, ...extra, subLimits: subs?.map(([subcategoryId, limit]) => ({ subcategoryId, limitAmount: limit })) });
const subs = async (db: Db, month = '2026-10') => (await getBudgetOverview(db, month, NOW)).subs.map(r => [r.subcategory, r.limit_amount, r.spent, r.over_by]);

test('amounts inside a category budget, with what was spent; the month counts the category only', async () => {
  const s = await setup();
  await spend(s, s.coffee, 350_000);
  await spend(s, s.lunch, 100_000);
  await spend(s, null, 40_000);
  await save(s, 1_800_000, [[s.coffee, 300_000], [s.lunch, 500_000]]);
  expect(await subs(s.db)).toEqual([
    ['Coffee', 300_000, 350_000, 50_000],
    ['Lunch', 500_000, 100_000, 0],
  ]);
  expect((await getBudgetOverview(s.db, '2026-10', NOW)).limit).toMatchObject({ allocated: 1_800_000, total_spent: 490_000 });
  expect((await getCategoryBudgetDetail(s.db, s.food, '2026-10')).subs).toHaveLength(2);
  expect((await getBudgetFormContext(s.db, '2026-10', s.food)).subLimits).toEqual({ [s.coffee]: 300_000, [s.lunch]: 500_000 });
});

test('they may not add up past the category budget, and belong to that category', async () => {
  const s = await setup();
  await expect(save(s, 500_000, [[s.coffee, 300_000], [s.lunch, 300_000]])).rejects.toMatchObject({ code: 'over_category_budget', context: { overBy: 100_000 } });
  await expect(save(s, 500_000, [[s.power, 100_000]])).rejects.toMatchObject({ code: 'subcategory_category_mismatch' });
  expect(await s.db.getAllAsync('select * from budgets')).toEqual([]); // nothing half saved

  await save(s, 500_000, [[s.coffee, 300_000]]);
  // lowering the budget below what is inside it is refused, unless the amounts shrink with it
  await expect(save(s, 200_000, undefined, {})).rejects.toMatchObject({ code: 'over_category_budget' });
  await save(s, 200_000, [[s.coffee, 150_000]], {});
  expect(await subs(s.db)).toEqual([['Coffee', 150_000, 0, 0]]);
  await save(s, 200_000, [[s.coffee, 0]], {}); // 0 takes it away
  expect(await subs(s.db)).toEqual([]);
});

test('a repeating budget takes them into the next month, they go with the budget, and a backup keeps them', async () => {
  const s = await setup();
  await save(s, 1_000_000, [[s.coffee, 300_000], [s.lunch, 200_000]]);
  await s.db.runAsync('update subcategories set archived = 1 where id = $id', { $id: s.lunch });
  expect(await ensureMonth(s.db, '2026-11')).toBe(true);
  expect((await subs(s.db, '2026-11')).map(r => r[0])).toEqual(['Coffee']);
  expect(await subs(s.db)).toHaveLength(2); // October keeps the archived one's

  const file = await exportBackup(s.db, NOW, sha);
  const target = await openMigratedTestDb();
  expect((await restoreBackup(target, JSON.stringify(file), NOW, sha)).ok).toBe(true);
  expect(await subs(target)).toHaveLength(2);

  await s.db.runAsync('delete from budgets');
  expect(await s.db.getAllAsync('select * from subcategory_budgets')).toEqual([]);
});
