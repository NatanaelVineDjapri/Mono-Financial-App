// Migration 22 -> 23: makes sure everything migration 22 adds is there. Migration 22 was changed while it was being
// written, after an early version of it had already run on a test phone (that database counts as version 22 but lacks
// the map's view, so the Map screen waited for ever). Every step here is safe to repeat: a missing column is added, a
// missing table created, the setting inserted only if absent, and the map's view dropped and created again.
import type { Db } from '../types';

import { MAP_TX_VIEW } from './v22_location_sources';

export async function ensureLocationSources(db: Db): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(transaction_locations)');
  if (!columns.some(c => c.name === 'source')) {
    await db.execAsync("ALTER TABLE transaction_locations ADD COLUMN source TEXT CHECK (source IS NULL OR source IN ('current','last_known','picked'));");
  }
  await db.execAsync(`
CREATE TABLE IF NOT EXISTS import_queue_locations (
  queue_id    INTEGER PRIMARY KEY REFERENCES import_queue(id) ON DELETE CASCADE,
  lat_e6      INTEGER NOT NULL CHECK (lat_e6 BETWEEN -90000000 AND 90000000),
  lng_e6      INTEGER NOT NULL CHECK (lng_e6 BETWEEN -180000000 AND 180000000),
  accuracy_m  INTEGER,
  source      TEXT    NOT NULL CHECK (source IN ('current','last_known','picked')),
  captured_at TEXT    NOT NULL
);

INSERT OR IGNORE INTO settings (key, value) VALUES ('location_auto', '0');

DROP VIEW IF EXISTS v_map_tx;
${MAP_TX_VIEW}
`);
}
