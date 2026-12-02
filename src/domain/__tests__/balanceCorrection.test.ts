// "Correct balance": the difference becomes one transaction in "Penyesuaian saldo", the balance then matches, and the
// correction stays out of the budget (monthly limit and the budget picker) while it still shows as a transaction.
import { readFileSync } from 'fs';
import { join } from 'path';

import { openMigratedTestDb } from '../../data/db/openTestDb';
import { getBudgetOverview, listCategoriesWithoutBudget } from '../../data/repo/budgets';
import { recordAdjustment } from '../cards';

const NOW = '2026-10-28T10:00:00+07:00';
const balanceOf = async (db: Awaited<ReturnType<typeof openMigratedTestDb>>, name: string) =>
  (await db.getFirstAsync<{ id: number; balance: number }>('select id, balance from v_account_balance where name = $n', { $n: name }))!;

test('a correction sets the balance, is a transaction, and is not budget spending', async () => {
  const db = await openMigratedTestDb();
  await db.execAsync(readFileSync(join(process.cwd(), 'tools/sample_data.sql'), 'utf8'));
  const before = await getBudgetOverview(db, '2026-10');
  const gopay = await balanceOf(db, 'GoPay');
  expect(gopay.balance).toBe(312_500);

  // the wallet app shows 300.000: 12.500 left that MONO did not know of
  const down = await recordAdjustment(db, { accountId: gopay.id, cardBalance: 300_000, expectedDiff: -12_500, now: NOW, source: 'manual', description: 'Koreksi saldo' });
  expect(down).toMatchObject({ ok: true, value: { kind: 'expense', amount: 12_500, balanceAfter: 300_000 } });
  expect((await balanceOf(db, 'GoPay')).balance).toBe(300_000);
  const row = await db.getFirstAsync<{ source: string; description: string; name: string }>(
    'select t.source, t.description, c.name from transactions t join categories c on c.id = t.category_id order by t.id desc limit 1',
  );
  expect(row).toEqual({ source: 'manual', description: 'Koreksi saldo', name: 'Penyesuaian saldo' });

  const after = await getBudgetOverview(db, '2026-10');
  expect(after.totalSpent).toBe(before.totalSpent);
  expect(after.limit?.total_spent).toBe(before.limit?.total_spent);
  expect(after.limit?.remaining).toBe(743_000);
  expect((await listCategoriesWithoutBudget(db, '2026-10')).some(c => c.name === 'Penyesuaian saldo')).toBe(false);

  // a stale difference is refused, nothing is written
  expect(await recordAdjustment(db, { accountId: gopay.id, cardBalance: 310_000, expectedDiff: 999, now: NOW, source: 'manual' })).toMatchObject({ ok: false, reason: 'balance_changed' });
  // more money than MONO knew: an income
  expect(await recordAdjustment(db, { accountId: gopay.id, cardBalance: 310_000, expectedDiff: 10_000, now: NOW, source: 'manual' })).toMatchObject({ ok: true, value: { kind: 'income', balanceAfter: 310_000 } });
});
