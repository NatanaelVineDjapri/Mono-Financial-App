// __DEV__-only: clears every entered-data table so the app starts empty again, without
// touching the schema's own reference/default rows (currencies, settings, categories).
// Order matches src/data/backup/restore.ts's DELETE_ORDER (children before parents, so
// every delete is FK-safe), minus the three tables a reset deliberately keeps.
import type { Db } from '@/data/db/types';

const DELETE_ORDER = [
  'import_queue_locations',
  'import_queue',
  'import_merchant_memory',
  'recurring_events',
  'stock_trades',
  'stock_quotes',
  'stock_prices',
  'positions',
  'portfolios',
  'transactions',
  'recurring',
  'account_currencies',
  'subcategory_budgets',
  'budgets',
  'goals',
  'fx_rates',
  'monthly_limits',
  'accounts',
] as const;

// The clearing itself, for a caller that already holds the transaction (an import that must roll back whole).
export async function clearEnteredData(txn: Db): Promise<void> {
  await txn.runAsync("update meta set value = '1' where key = 'guards_off'");
  for (const table of DELETE_ORDER) {
    // a database that has not reached the migration that made a table has nothing to clear
    if (await txn.getFirstAsync("select 1 as x from sqlite_master where type = 'table' and name = $name", { $name: table })) await txn.execAsync(`delete from ${table}`);
  }
  await txn.runAsync("update meta set value = '0' where key = 'guards_off'");
}

export async function resetDatabase(db: Db): Promise<void> {
  await db.withExclusiveTransactionAsync(clearEnteredData);
}
