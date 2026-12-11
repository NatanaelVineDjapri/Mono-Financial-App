// Migration 20 -> 21: a picture the person chose for an account's card (the owner's request). The picture is a file
// on the phone and this table only keeps where it is. Device-local, like the stock logos: not part of a backup, and
// gone with its account.
import type { Db } from '../types';

export async function addAccountCardImages(db: Db): Promise<void> {
  await db.execAsync(`
CREATE TABLE account_card_images (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  image_path TEXT    NOT NULL,
  updated_at TEXT    NOT NULL
);
`);
}
