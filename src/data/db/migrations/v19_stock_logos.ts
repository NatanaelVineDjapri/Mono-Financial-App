// Migration 18 -> 19: stock logos fetched on demand (the owner's design): the picture is a file on the phone and this
// table only keeps where it is. A row with no path means the service had none (asked again after a while). A cache, so
// it is not part of a backup.
import type { Db } from '../types';

export async function addStockLogos(db: Db): Promise<void> {
  await db.execAsync(`
CREATE TABLE stock_logos (
  symbol     TEXT PRIMARY KEY,
  exchange   TEXT NOT NULL,
  logo_path  TEXT,
  checked_at TEXT NOT NULL
) WITHOUT ROWID;
`);
}
