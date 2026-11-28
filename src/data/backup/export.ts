// DATABASE.md section 7. Twenty-one tables: sub-category budgets, portfolios, their positions, stock trades and prices, debts, the earlier thirteen plus subcategories (optional labels inside a category), after card_links (an e-money card paired with an
// e-wallet account, last 4 digits and fingerprint only). Also account_currencies, fx_rates and transaction_locations. Not included: currencies (static seed), meta
// (recreated), backup_log (device-local), and the Gemini key (secure storage).
import type { Db } from '../db/types';

export const BACKUP_TABLES = [
  'accounts',
  'account_currencies',
  'categories',
  'subcategories',
  'transactions',
  'budgets',
  'monthly_limits',
  'goals',
  'recurring',
  'recurring_events',
  'fx_rates',
  'settings',
  'transaction_locations',
  'card_links',
  'debts',
  'portfolios',
  'positions',
  'stock_trades',
  'stock_quotes',
  'stock_prices',
  'subcategory_budgets',
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];

export type BackupData = Record<BackupTable, Record<string, unknown>[]>;

export interface BackupFile {
  app: 'mono-finance';
  schema_version: number;
  exported_at: string;
  currency: 'IDR';
  counts: Record<BackupTable, number>;
  data: BackupData;
  checksum: string; // "sha256:<hex>"
}

export type Sha256Hex = (text: string) => Promise<string>;

// Table order is fixed and keys are written in BACKUP_TABLES order (not insertion
// order), so two exports of the same data always hash to the same checksum.
export function canonicalDataJson(data: BackupData): string {
  const ordered: Partial<BackupData> = {};
  for (const table of BACKUP_TABLES) ordered[table] = data[table];
  return JSON.stringify(ordered);
}

export async function exportBackup(db: Db, now: string, sha256Hex: Sha256Hex): Promise<BackupFile> {
  const data = {} as BackupData;
  const counts = {} as Record<BackupTable, number>;
  for (const table of BACKUP_TABLES) {
    // `table` only ever comes from the fixed BACKUP_TABLES list above, never user
    // input — SQL identifiers can't be bound as parameters, so this is the one place
    // string interpolation into SQL is both necessary and safe.
    const exists = await db.getFirstAsync<{ x: number }>('select 1 as x from sqlite_master where type = ? and name = ?', ['table', table]);
    const rows = exists ? await db.getAllAsync<Record<string, unknown>>(`select * from ${table}`) : [];
    data[table] = rows;
    counts[table] = rows.length;
  }

  const versionRow = await db.getFirstAsync<{ value: string }>("select value from meta where key = 'schema_version'");
  const schemaVersion = Number(versionRow?.value ?? 1);

  const checksum = `sha256:${await sha256Hex(canonicalDataJson(data))}`;

  return { app: 'mono-finance', schema_version: schemaVersion, exported_at: now, currency: 'IDR', counts, data, checksum };
}
