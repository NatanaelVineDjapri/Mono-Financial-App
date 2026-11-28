// Every way a record is made carries the sub-category the person means: an AI draft opened in the editor, a scanned
// receipt, "save all" of the import review, and a confirmed fixed expense.
import { createHash } from 'crypto';

import { saveNewTransaction } from '../../core/tx/save';
import { exportBackup } from '../../data/backup/export';
import { restoreBackup } from '../../data/backup/restore';
import { openMigratedTestDb } from '../../data/db/openTestDb';
import type { Db } from '../../data/db/types';
import { moveCategory } from '../../data/repo/categories';
import { getRecurring, listRecurringDue } from '../../data/repo/recurring';
import { draftFormValues } from '../../features/ai_chat/chatActions';
import type { Draft } from '../../features/ai_chat/draft';
import { createSubcategory } from '../../features/categories/subcategories';
import { applyTidy, toDraft, toFormValues } from '../../features/receipt/draft';
import { createAccount } from '../accounts';
import { saveAllComplete } from '../importQueue';
import { confirmRecurring, createRecurring } from '../recurring';
import { getTxFormData } from '../txForm';

const NOW = '2026-10-28T10:00:00+07:00';
const sha = async (text: string) => createHash('sha256').update(text).digest('hex');

async function setup() {
  const db = await openMigratedTestDb();
  const bca = await createAccount(db, { name: 'BCA', type: 'bank', openingBalance: 5_000_000, openingDate: '2026-01-01' }, NOW);
  const food = (await db.getFirstAsync<{ id: number }>("select id from categories where name = 'Food & drink'"))!.id;
  const other = (await db.getFirstAsync<{ id: number }>("select id from categories where name = 'Other'"))!.id;
  const coffee = ((await createSubcategory(db, food, 'Coffee')) as { value: number }).value;
  return { db, bca, food, other, coffee };
}
const lastSub = async (db: Db) => (await db.getFirstAsync<{ s: number | null }>('select subcategory_id as s from transactions order by id desc limit 1'))!.s;

test('the AI draft editor starts with the sub-category the draft has', () => {
  const draft = { type: 'expense', amount: 1000, categoryId: 3, subcategoryId: 9, accountId: 1, toAccountId: null, date: '2026-10-28', description: 'kopi', note: '' } as unknown as Draft;
  expect(draftFormValues(draft).subcategoryId).toBe(9);
});

test('a scanned receipt takes the sub-category the shop was filed under, and drops it with the category', async () => {
  const { db, bca, food, other, coffee } = await setup();
  await saveNewTransaction(db, { type: 'expense', amount: 20_000, categoryId: food, subcategoryId: coffee, accountId: bca, toAccountId: null, date: '2026-10-01', description: 'Kopi Kenangan', note: '' }, NOW);
  const data = await getTxFormData(db);
  const parsed = { merchant: 'Kopi Kenangan', date: '2026-10-28', dateFromReceipt: true, totals: [{ amount: 25_000 }], foreignCurrency: false } as never;
  const draft = toDraft(parsed, { accounts: data.accounts, categories: data.categories, subcategories: data.subcategories, history: data.history, lastAccountId: bca });
  expect(draft).toMatchObject({ categoryId: food, subcategoryId: coffee });
  await saveNewTransaction(db, toFormValues(draft), NOW, 'scan');
  expect(await lastSub(db)).toBe(coffee);

  const otherName = data.categories.find(c => c.id === other)!.name;
  expect(applyTidy(draft, { shop: null, category: otherName, account: null }, data, new Set()).draft).toMatchObject({ categoryId: other, subcategoryId: null });
});

test('"save all" of the import review files the sub-category used for that merchant before', async () => {
  const { db, bca, food, coffee } = await setup();
  await saveNewTransaction(db, { type: 'expense', amount: 20_000, categoryId: food, subcategoryId: coffee, accountId: bca, toAccountId: null, date: '2026-10-01', description: 'Janji Jiwa', note: '' }, NOW);
  await db.runAsync(
    "insert into import_queue (package, app_name, account_id, kind, amount_idr, merchant, category_id, occurred_at, fingerprint, created_at) values ('com.x', 'X', $a, 'expense', 30000, 'Janji Jiwa', $c, '2026-10-27T10:00:00+07:00', 'f1', $n)",
    { $a: bca, $c: food, $n: NOW },
  );
  expect(await saveAllComplete(db)).toEqual({ saved: 1, failed: 0 });
  expect(await lastSub(db)).toBe(coffee);
});

test('a fixed expense keeps a sub-category, records it, survives a backup and follows a category move', async () => {
  const { db, bca, food, other, coffee } = await setup();
  const input = { name: 'Kopi bulanan', amount: 100_000, accountId: bca, categoryId: food, subcategoryId: coffee, dayOfMonth: 1, firstDueOn: '2026-01-01' };
  await expect(createRecurring(db, { ...input, categoryId: other }, NOW)).rejects.toMatchObject({ code: 'subcategory_category_mismatch' });
  const id = await createRecurring(db, input, NOW);

  const [due] = await listRecurringDue(db);
  expect(due).toMatchObject({ subcategory_id: coffee, subcategory_name: 'Coffee' });
  await confirmRecurring(db, { recurringId: id, dueOn: due.due_on, accountId: bca, categoryId: food, subcategoryId: due.subcategory_id, amount: 100_000 }, NOW);
  expect(await lastSub(db)).toBe(coffee);

  const target = await openMigratedTestDb();
  expect((await restoreBackup(target, JSON.stringify(await exportBackup(db, NOW, sha)), NOW, sha)).ok).toBe(true);
  expect((await getRecurring(target, id))!.subcategory_id).toBe(coffee);

  // archived: the template keeps it but new records no longer take it
  await db.runAsync('update subcategories set archived = 1 where id = $id', { $id: coffee });
  expect((await listRecurringDue(db))[0].subcategory_id).toBeNull();

  await db.withExclusiveTransactionAsync(async txn => moveCategory(txn, food, other, NOW));
  expect(await getRecurring(db, id)).toMatchObject({ category_id: other, subcategory_id: null });
});
