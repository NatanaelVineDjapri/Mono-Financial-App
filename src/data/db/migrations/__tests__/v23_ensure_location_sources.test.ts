// Migration 22 -> 23 repairs a database that ran an early migration 22 (no map view, no source column, no queue
// locations) and leaves a complete one as it was.
import { openTestDb } from '../../openTestDb';
import { runMigrations } from '../index';
import { ensureLocationSources } from '../v23_ensure_location_sources';

const has = async (db: ReturnType<typeof openTestDb>, type: string, name: string) =>
  !!(await db.getFirstAsync('select 1 as x from sqlite_master where type = $t and name = $n', { $t: type, $n: name }));

test('an early 22 without the map view gets everything back', async () => {
  const db = openTestDb();
  await runMigrations(db, 1, 22);
  await db.execAsync('DROP VIEW v_map_tx; DROP TABLE import_queue_locations;');
  expect(await has(db, 'view', 'v_map_tx')).toBe(false);
  await ensureLocationSources(db);
  expect(await has(db, 'view', 'v_map_tx')).toBe(true);
  expect(await has(db, 'table', 'import_queue_locations')).toBe(true);
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(transaction_locations)');
  expect(columns.map(c => c.name)).toContain('source');
});

test('a complete 22 is left as it was, and running it twice is harmless', async () => {
  const db = openTestDb();
  await runMigrations(db, 1, 22);
  await ensureLocationSources(db);
  await ensureLocationSources(db);
  expect(await db.getAllAsync("select value from settings where key = 'location_auto'")).toEqual([{ value: '0' }]);
  expect(await db.getAllAsync('select * from v_map_tx')).toEqual([]);
});
