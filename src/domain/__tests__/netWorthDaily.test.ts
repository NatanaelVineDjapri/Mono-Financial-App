import { openMigratedTestDb } from '../../data/db/openTestDb';
import { createAccount } from '../accounts';
import { getNetWorthDaily, walkBack } from '../netWorthDaily';
import { addExpense, addIncome } from '../transactions';

const NOW = '2026-12-20T10:00:00+07:00';

describe('walkBack', () => {
  test('ends on today at the current net worth and undoes each day going back', () => {
    const net = new Map([['2026-12-20', -100], ['2026-12-18', 500]]);
    const points = walkBack(1_000, net, '2026-12-20', 3);
    expect(points).toEqual([
      { date: '2026-12-17', value: 600 }, // before the 18th's +500
      { date: '2026-12-18', value: 1_100 },
      { date: '2026-12-19', value: 1_100 },
      { date: '2026-12-20', value: 1_000 },
    ]);
  });
});

describe('getNetWorthDaily', () => {
  test('income raises it from that day on, an expense lowers it, and today is the figure it was given', async () => {
    const db = await openMigratedTestDb();
    const bca = await createAccount(db, { name: 'BCA', type: 'bank', openingBalance: 1_000_000, openingDate: '2026-10-01' }, NOW);
    const expense = (await db.getFirstAsync<{ id: number }>("select id from categories where kind = 'expense' limit 1"))!.id;
    const income = (await db.getFirstAsync<{ id: number }>("select id from categories where kind = 'income' limit 1"))!.id;
    await addIncome(db, { accountId: bca, currency: 'IDR', categoryId: income, amount: 400_000, occurredOn: '2026-12-15', description: 'a' }, NOW);
    await addExpense(db, { accountId: bca, currency: 'IDR', categoryId: expense, amount: 100_000, occurredOn: '2026-12-18', description: 'b' }, NOW);
    const nowValue = 1_300_000;
    const points = await getNetWorthDaily(db, 7, nowValue, NOW);
    expect(points).toHaveLength(8);
    expect(points.at(-1)).toEqual({ date: '2026-12-20', value: nowValue });
    const at = (d: string) => points.find(p => p.date === d)!.value;
    expect(at('2026-12-17')).toBe(1_400_000); // after the income, before the expense
    expect(at('2026-12-18')).toBe(1_300_000);
    expect(at('2026-12-14')).toBe(1_000_000); // before the income
  });
});
