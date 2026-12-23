// Locations for the notification import and their storage (migration v22): a fix waits with the queue item only when
// it was taken close to the notification, Simpan carries it into the transaction (named after the merchant), an item
// without one saves as usual, the coordinates are checked by the schema, and a backup carries them.
import { createHash } from 'crypto';

import { setClockOverride } from '../../core/clock';
import { canonicalDataJson, exportBackup } from '../../data/backup/export';
import { restoreBackup } from '../../data/backup/restore';
import { openMigratedTestDb } from '../../data/db/openTestDb';
import type { Db } from '../../data/db/types';
import { getQueueLocation, listPending, type QueueLocation } from '../../data/repo/importQueue';
import { setSetting } from '../../data/repo/settings';
import { activateImportApp, recordSeenApps } from '../importApps';
import { locationAllowed } from '../../core/tx/save';
import { enqueueNotification, fixFitsNotification, removeQueueItemLocation, saveQueueItem, setQueueItemLocation, wantsLocationNow } from '../importQueue';

const NOW = '2026-11-03T10:00:00+07:00';
const POSTED = new Date('2026-11-03T09:30:00+07:00').getTime();
const FIX: QueueLocation = { latE6: -6200000, lngE6: 106816666, accuracyM: 40, source: 'last_known', capturedAt: new Date(POSTED + 60_000).toISOString() };
const sha256Hex = async (text: string) => createHash('sha256').update(text).digest('hex');

async function fixture({ enabled = true, auto = true } = {}): Promise<Db> {
  const db = await openMigratedTestDb();
  const bca = (await db.runAsync('insert into accounts (name, type, opening_balance, opening_date, created_at) values (?, ?, ?, ?, ?)', ['BCA Tabungan', 'bank', 1_000_000, '2026-01-01', NOW])).lastInsertRowId;
  await recordSeenApps(db, [{ package: 'com.example.bank', appName: 'Example Bank', lastSeenAt: NOW }], () => 'generic');
  await activateImportApp(db, 'com.example.bank', bca);
  await setSetting(db, 'location_enabled', enabled ? '1' : '0');
  await setSetting(db, 'location_auto', auto ? '1' : '0');
  return db;
}

const payment = (postedAt = POSTED) => ({ package: 'com.example.bank', title: 'Pembayaran berhasil', text: 'Kamu membayar Rp25.000 di Kopi Kenangan', bigText: null, postedAt });

async function queuedId(db: Db): Promise<number> {
  const [item] = await listPending(db);
  if (!item) throw new Error('nothing queued');
  // Every check screen needs a kind and a category before Simpan.
  if (item.category_id === null) {
    const category = await db.getFirstAsync<{ id: number }>("select id from categories where kind = 'expense' and archived = 0 order by id limit 1");
    await db.runAsync('update import_queue set category_id = ? where id = ?', [category!.id, item.id]);
  }
  return item.id;
}

const locations = (db: Db) => db.getAllAsync<{ lat_e6: number; lng_e6: number; source: string | null; place_name: string | null }>('select lat_e6, lng_e6, source, place_name from transaction_locations');

beforeEach(() => setClockOverride(NOW));
afterEach(() => setClockOverride(null));

describe('a queue item and its fix', () => {
  test('a fix taken within 10 minutes of the notification waits with the item; Simpan carries it, named after the merchant', async () => {
    const db = await fixture();
    expect(await enqueueNotification(db, payment(), { location: FIX })).toBe('added');
    const id = await queuedId(db);
    expect(await getQueueLocation(db, id)).toEqual(FIX);
    expect((await listPending(db))[0].has_location).toBe(1);

    const outcome = await saveQueueItem(db, id);
    expect(outcome.ok).toBe(true);
    expect(await locations(db)).toEqual([{ lat_e6: FIX.latE6, lng_e6: FIX.lngE6, source: 'last_known', place_name: 'Kopi Kenangan' }]);
  });

  test('a fix far from the notification time is not kept (the phone has moved on)', async () => {
    const db = await fixture();
    await enqueueNotification(db, payment(), { location: { ...FIX, capturedAt: new Date(POSTED + 11 * 60_000).toISOString() } });
    expect(await getQueueLocation(db, await queuedId(db))).toBeNull();
    expect(fixFitsNotification(new Date(POSTED - 10 * 60_000).toISOString(), POSTED)).toBe(true);
    expect(fixFitsNotification(new Date(POSTED - 10 * 60_000 - 1).toISOString(), POSTED)).toBe(false);
  });

  test('an item without a fix is saved as usual, without a location', async () => {
    const db = await fixture();
    await enqueueNotification(db, payment());
    const outcome = await saveQueueItem(db, await queuedId(db));
    expect(outcome.ok).toBe(true);
    expect(await db.getFirstAsync<{ n: number }>('select count(*) as n from transactions')).toEqual({ n: 1 });
    expect(await locations(db)).toEqual([]);
  });

  test('"Hapus" on the review screen: saved without a location', async () => {
    const db = await fixture();
    await enqueueNotification(db, payment(), { location: FIX });
    const id = await queuedId(db);
    await removeQueueItemLocation(db, id);
    expect((await saveQueueItem(db, id)).ok).toBe(true);
    expect(await locations(db)).toEqual([]);
  });

  test('with "Include automatic records" off the item is saved without its location', async () => {
    const db = await fixture({ auto: false });
    await enqueueNotification(db, payment(), { location: FIX });
    expect((await saveQueueItem(db, await queuedId(db))).ok).toBe(true);
    expect(await locations(db)).toEqual([]);
  });

  test('a position the person added herself ("Tambah lokasi", source picked) needs only "Save transaction location"', async () => {
    const db = await fixture({ auto: false });
    await enqueueNotification(db, payment());
    const id = await queuedId(db);
    await setQueueItemLocation(db, id, { ...FIX, source: 'picked' });
    expect((await saveQueueItem(db, id)).ok).toBe(true);
    expect(await locations(db)).toEqual([{ lat_e6: FIX.latE6, lng_e6: FIX.lngE6, source: 'picked', place_name: 'Kopi Kenangan' }]);
  });

  test('with "Save transaction location" off even a position she added is dropped', async () => {
    const db = await fixture({ enabled: false, auto: true });
    await enqueueNotification(db, payment());
    const id = await queuedId(db);
    await setQueueItemLocation(db, id, { ...FIX, source: 'picked' });
    expect((await saveQueueItem(db, id)).ok).toBe(true);
    expect(await locations(db)).toEqual([]);
  });

  test('the check screen offers "Tambah lokasi" for her own addition (first switch) but automatic ones still need both', async () => {
    const off = await fixture({ auto: false });
    expect(await locationAllowed(off, 'import', true)).toBe(true);
    expect(await locationAllowed(off, 'import')).toBe(false);
    const none = await fixture({ enabled: false });
    expect(await locationAllowed(none, 'import', true)).toBe(false);
  });

  test('the review screen gives the position of now only to pending items of the last 10 minutes without one', () => {
    const at = (minutesAgo: number) => new Date(POSTED - minutesAgo * 60_000).toISOString();
    expect(wantsLocationNow({ status: 'pending', has_location: 0, occurred_at: at(5) }, POSTED)).toBe(true);
    expect(wantsLocationNow({ status: 'pending', has_location: 0, occurred_at: at(11) }, POSTED)).toBe(false);
    expect(wantsLocationNow({ status: 'pending', has_location: 1, occurred_at: at(1) }, POSTED)).toBe(false);
    expect(wantsLocationNow({ status: 'saved', has_location: 0, occurred_at: at(1) }, POSTED)).toBe(false);
  });

  test('a queue item that goes takes its location with it', async () => {
    const db = await fixture();
    await enqueueNotification(db, payment(), { location: FIX });
    await db.runAsync('delete from import_queue');
    expect(await db.getFirstAsync<{ n: number }>('select count(*) as n from import_queue_locations')).toEqual({ n: 0 });
  });
});

describe('the schema checks the coordinates', () => {
  test('out of range, half a pair or an unknown source is refused', async () => {
    const db = await fixture();
    const tx = (
      await db.runAsync(
        "insert into transactions (kind, account_id, category_id, amount, amount_idr, occurred_on, description, source, created_at, updated_at) select 'expense', 1, id, 1000, 1000, '2026-11-03', 'x', 'manual', ?, ? from categories where kind = 'expense' limit 1",
        [NOW, NOW],
      )
    ).lastInsertRowId;
    const insert = (lat: number | null, lng: number | null, source: string | null = 'current') =>
      db.runAsync('insert into transaction_locations (transaction_id, lat_e6, lng_e6, accuracy_m, captured_at, source) values (?, ?, ?, 10, ?, ?)', [tx, lat, lng, NOW, source]);
    await expect(insert(90_000_001, 0)).rejects.toThrow();
    await expect(insert(0, -180_000_001)).rejects.toThrow();
    await expect(insert(0, null)).rejects.toThrow();
    await expect(insert(null, 0)).rejects.toThrow();
    await expect(insert(0, 0, 'gps')).rejects.toThrow();
    await expect(insert(-90_000_000, 180_000_000, null)).resolves.toBeTruthy(); // a row from before migration 22 has no source
  });
});

describe('backup and restore', () => {
  test('a transaction location and its source survive export and restore; the queue and its fixes stay on the phone', async () => {
    const db = await fixture();
    await enqueueNotification(db, payment(), { location: FIX });
    await saveQueueItem(db, await queuedId(db));
    await enqueueNotification(db, { ...payment(POSTED + 1000), text: 'Kamu membayar Rp30.000 di Toko Buku' }, { location: FIX });

    const file = await exportBackup(db, NOW, sha256Hex);
    expect(file.data.transaction_locations).toEqual([expect.objectContaining({ lat_e6: FIX.latE6, lng_e6: FIX.lngE6, source: 'last_known', place_name: 'Kopi Kenangan' })]);
    expect(Object.keys(file.data)).not.toContain('import_queue_locations');

    const target = await openMigratedTestDb();
    const result = await restoreBackup(target, JSON.stringify(file), NOW, sha256Hex);
    expect(result.ok).toBe(true);
    expect(await locations(target)).toEqual([{ lat_e6: FIX.latE6, lng_e6: FIX.lngE6, source: 'last_known', place_name: 'Kopi Kenangan' }]);

    // restoring over a phone with waiting items empties the queue and its fixes
    const again = await restoreBackup(db, JSON.stringify(file), NOW, sha256Hex);
    expect(again.ok).toBe(true);
    expect(await db.getFirstAsync<{ n: number }>('select count(*) as n from import_queue_locations')).toEqual({ n: 0 });
  });

  test('a backup made before migration 22 (no source on its locations) still restores', async () => {
    const db = await fixture();
    await enqueueNotification(db, payment(), { location: FIX });
    await saveQueueItem(db, await queuedId(db));
    const file = await exportBackup(db, NOW, sha256Hex);
    for (const row of file.data.transaction_locations) delete (row as Record<string, unknown>).source;
    file.checksum = `sha256:${await sha256Hex(canonicalDataJson(file.data))}`;

    const target = await openMigratedTestDb();
    expect((await restoreBackup(target, JSON.stringify(file), NOW, sha256Hex)).ok).toBe(true);
    expect(await locations(target)).toEqual([{ lat_e6: FIX.latE6, lng_e6: FIX.lngE6, source: null, place_name: 'Kopi Kenangan' }]);
  });
});
