// Which account has a card picture the person chose, and where the file is (migration 20 -> 21). SQL in, plain objects out.
import type { Db } from '../db/types';

export interface CardImageRow {
  account_id: number;
  image_path: string; // relative to the app's document folder
}

export async function listCardImageRows(db: Db): Promise<CardImageRow[]> {
  const exists = await db.getFirstAsync("select 1 as x from sqlite_master where type = 'table' and name = 'account_card_images'");
  return exists ? db.getAllAsync<CardImageRow>('select account_id, image_path from account_card_images') : [];
}

export async function getCardImagePath(db: Db, accountId: number): Promise<string | null> {
  const row = await db.getFirstAsync<{ image_path: string }>('select image_path from account_card_images where account_id = $id', { $id: accountId });
  return row?.image_path ?? null;
}

export async function saveCardImageRow(db: Db, accountId: number, path: string, now: string): Promise<void> {
  await db.runAsync(
    `insert into account_card_images (account_id, image_path, updated_at) values ($id, $path, $now)
     on conflict(account_id) do update set image_path = excluded.image_path, updated_at = excluded.updated_at`,
    { $id: accountId, $path: path, $now: now },
  );
}

export async function deleteCardImageRow(db: Db, accountId: number): Promise<void> {
  await db.runAsync('delete from account_card_images where account_id = $id', { $id: accountId });
}
