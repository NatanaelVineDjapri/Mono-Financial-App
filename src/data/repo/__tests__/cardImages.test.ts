// A card picture the person chose: one per account, replaced in place, gone with its account, and dropped by a restore.
import { createHash } from 'crypto';

import { exportBackup } from '../../backup/export';
import { restoreBackup } from '../../backup/restore';
import { openMigratedTestDb } from '../../db/openTestDb';
import { createAccount } from '../../../domain/accounts';
import { deleteCardImageRow, getCardImagePath, listCardImageRows, saveCardImageRow } from '../cardImages';

const NOW = '2026-12-11T10:00:00+07:00';
const sha256Hex = async (t: string) => createHash('sha256').update(t).digest('hex');

test('one picture per account, replaced in place, removed on its own or with its account', async () => {
  const db = await openMigratedTestDb();
  const bca = await createAccount(db, { name: 'BCA', type: 'bank', openingBalance: 0, openingDate: '2026-01-01' }, NOW);
  await saveCardImageRow(db, bca, 'cards/1-a.jpg', NOW);
  await saveCardImageRow(db, bca, 'cards/1-b.jpg', NOW);
  expect(await listCardImageRows(db)).toEqual([{ account_id: bca, image_path: 'cards/1-b.jpg' }]);
  await deleteCardImageRow(db, bca);
  expect(await getCardImagePath(db, bca)).toBeNull();

  await saveCardImageRow(db, bca, 'cards/1-c.jpg', NOW);
  await db.runAsync('delete from accounts where id = $id', { $id: bca });
  expect(await listCardImageRows(db)).toEqual([]);
});

test('the picture is not in a backup, and a restore drops this phone\'s pictures', async () => {
  const db = await openMigratedTestDb();
  const bca = await createAccount(db, { name: 'BCA', type: 'bank', openingBalance: 0, openingDate: '2026-01-01' }, NOW);
  await saveCardImageRow(db, bca, 'cards/1-a.jpg', NOW);
  const file = await exportBackup(db, NOW, sha256Hex);
  expect(Object.keys(file.data)).not.toContain('account_card_images');
  const result = await restoreBackup(db, JSON.stringify(file), NOW, sha256Hex);
  expect(result.ok).toBe(true);
  expect(await listCardImageRows(db)).toEqual([]);
});
