// Migration 21 -> 22: locations for every way a record is made (the map, CLAUDE.md rule 8).
//
//   transaction_locations.source   where the fix came from: 'current' (a new reading), 'last_known' (the phone's cached
//                                  reading) or 'picked' (chosen by the person). NULL for the rows saved before.
//   import_queue_locations         the fix taken when a notification entered the review queue, carried into the
//                                  transaction on Simpan. One row per queue item, gone with it (CASCADE). Device-local
//                                  like the queue itself: not in a backup, emptied before a restore and "Erase all data".
//   settings.location_auto         "Include automatic records (AI chat and notifications)", off by default. It only
//                                  counts while location_enabled is on.
//   v_map_tx                       the map's rows: income and expense with their location and place key.
//
// Both coordinates are always set together and in range, as in transaction_locations.
import type { Db } from '../types';

// The map's view, also re-created by migration 22 -> 23 (see there).
export const MAP_TX_VIEW = `
-- The map: every income and expense (never a transfer) with its rupiah value at recording time and, when it has one,
-- its location. place_key groups a "place": the same place name (case and surrounding spaces ignored), otherwise the same
-- cell of about 100 m (0.001 degree), and always one kind, so a place where you both paid and were paid is two places.
-- A row without a location has place_key NULL ("Tanpa lokasi").
CREATE VIEW v_map_tx AS
SELECT
  t.id,
  t.kind,
  t.amount_idr,
  CASE t.kind WHEN 'income' THEN t.amount_idr ELSE -t.amount_idr END AS signed_idr,
  t.occurred_on,
  t.account_id,
  a.name AS account_name,
  t.category_id,
  c.name AS category_name,
  c.icon AS category_icon,
  t.description,
  tl.lat_e6,
  tl.lng_e6,
  NULLIF(trim(tl.place_name), '') AS place_name,
  CASE
    WHEN tl.transaction_id IS NULL THEN NULL
    WHEN NULLIF(trim(tl.place_name), '') IS NOT NULL THEN t.kind || ':n:' || lower(trim(tl.place_name))
    ELSE t.kind || ':c:' || ((tl.lat_e6 + 90000000) / 1000) || ':' || ((tl.lng_e6 + 180000000) / 1000)
  END AS place_key
FROM transactions t
JOIN accounts a ON a.id = t.account_id
LEFT JOIN categories c ON c.id = t.category_id
LEFT JOIN transaction_locations tl ON tl.transaction_id = t.id
WHERE t.kind IN ('income', 'expense');
`;

export async function addLocationSources(db: Db): Promise<void> {
  await db.execAsync(`
ALTER TABLE transaction_locations ADD COLUMN source TEXT CHECK (source IS NULL OR source IN ('current','last_known','picked'));

CREATE TABLE import_queue_locations (
  queue_id    INTEGER PRIMARY KEY REFERENCES import_queue(id) ON DELETE CASCADE,
  lat_e6      INTEGER NOT NULL CHECK (lat_e6 BETWEEN -90000000 AND 90000000),
  lng_e6      INTEGER NOT NULL CHECK (lng_e6 BETWEEN -180000000 AND 180000000),
  accuracy_m  INTEGER,
  source      TEXT    NOT NULL CHECK (source IN ('current','last_known','picked')),
  captured_at TEXT    NOT NULL
);

INSERT OR IGNORE INTO settings (key, value) VALUES ('location_auto', '0');

${MAP_TX_VIEW}
`);
}
